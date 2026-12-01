"""Сквозная проверка SQLite и content API без внешних тестовых библиотек."""

import asyncio
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from html import escape
from io import BytesIO
from pathlib import Path
from urllib.parse import quote, urlsplit

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]


class AsgiClient:
    def __init__(self, app):
        self.app = app
        self.cookie = ''
        self.response_headers = {}

    def request(self, method, url, payload=None, body=None, content_type=None, user_agent=None):
        target = urlsplit(url)
        if payload is not None:
            body = json.dumps(payload, ensure_ascii=False).encode()
            content_type = 'application/json'
        body = body or b''
        headers = [(b'host', b'testserver')]
        if content_type:
            headers.append((b'content-type', content_type.encode()))
        if user_agent:
            headers.append((b'user-agent', user_agent.encode()))
        if self.cookie:
            headers.append((b'cookie', self.cookie.encode()))
        scope = {
            'type': 'http', 'asgi': {'version': '3.0'}, 'http_version': '1.1',
            'method': method, 'scheme': 'http', 'path': target.path,
            'raw_path': target.path.encode(), 'query_string': target.query.encode(),
            'root_path': '', 'headers': headers,
            'client': ('127.0.0.1', 12345), 'server': ('testserver', 80),
        }
        messages = []
        received = False

        async def receive():
            nonlocal received
            if not received:
                received = True
                return {'type': 'http.request', 'body': body, 'more_body': False}
            await asyncio.Future()

        async def send(message):
            messages.append(message)

        asyncio.run(self.app(scope, receive, send))
        response = messages[0]
        raw = b''.join(item.get('body', b'') for item in messages[1:])
        response_headers = [(key.decode(), value.decode()) for key, value in response['headers']]
        self.response_headers = dict(response_headers)
        for key, value in response_headers:
            if key == 'set-cookie' and value.startswith('access_token='):
                self.cookie = value.split(';', 1)[0]
        if raw and 'application/json' in dict(response_headers).get('content-type', ''):
            result = json.loads(raw)
        else:
            result = raw
        return response['status'], result

    def expect(self, status, method, url, payload=None, body=None, content_type=None, user_agent=None):
        actual, result = self.request(method, url, payload, body, content_type, user_agent)
        if actual != status:
            raise AssertionError(f'{method} {url}: ожидался {status}, получен {actual}: {result}')
        return result


class ContentApiIntegrationTest(unittest.TestCase):
    @unittest.skipUnless(
        (ROOT / 'app/seed_data.json').is_file() and (ROOT / 'media/documents/test-document.pdf').is_file(),
        'Для этого теста нужны локальные демонстрационные файлы.',
    )
    def test_crud_files_and_restart(self):
        with tempfile.TemporaryDirectory(prefix='osvod-api-') as directory:
            sandbox = Path(directory)
            media = sandbox / 'media'
            (media / 'documents').mkdir(parents=True)
            shutil.copy2(ROOT / 'media/documents/test-document.pdf', media / 'documents/test-document.pdf')
            os.environ.update({
                'DATABASE_PATH': str(sandbox / 'site.db'),
                'MEDIA_DIR': str(media),
                'STATIC_DIR': str(ROOT / 'static'),
                'SECRET_KEY': 'isolated-content-api-test-secret',
                'API_DELAY_MS': '0',
                'OSVOD_DEMO': '1',
            })
            from app.content_structure import INTERFACE
            from app.database import connect, init_database
            from app.main import app
            from app.security import hash_password

            init_database()
            client = AsgiClient(app)
            client.expect(401, 'POST', '/api/admin/documents', {'title': 'Нет доступа', 'category_code': 'local'})
            with connect() as database:
                database.execute('INSERT INTO users (username, password_hash) VALUES (?, ?)',
                                 ('test_admin', hash_password('isolated-test-password')))
                database.commit()
            client.expect(200, 'POST', '/api/auth/login',
                          {'username': 'test_admin', 'password': 'isolated-test-password'})
            self.assertTrue(client.cookie.startswith('access_token='))
            client.expect(400, 'POST', '/api/auth/password',
                          {'current_password': 'wrong-password', 'new_password': 'new-isolated-test-password'})
            client.expect(204, 'POST', '/api/auth/password',
                          {'current_password': 'isolated-test-password', 'new_password': 'new-isolated-test-password'})
            client.expect(401, 'POST', '/api/auth/login',
                          {'username': 'test_admin', 'password': 'isolated-test-password'})
            client.expect(200, 'POST', '/api/auth/login',
                          {'username': 'test_admin', 'password': 'new-isolated-test-password'})

            from altcha import Challenge, solve_challenge
            challenge_data = client.expect(200, 'GET', '/api/public/lead-challenge')
            solution = solve_challenge(Challenge.from_dict(challenge_data), timeout=30)
            self.assertIsNotNone(solution)
            proof = base64.b64encode(json.dumps({
                'challenge': challenge_data, 'solution': solution.to_dict(),
            }).encode()).decode()
            lead_payload = {
                'name': 'Заявка через API (тест)', 'phone': '+7 900 222-22-22',
                'course_slug': None, 'consent': True, 'altcha': proof,
            }
            submitted_lead = client.expect(201, 'POST', '/api/public/leads', lead_payload)
            self.assertEqual(submitted_lead['status'], 'new')
            client.expect(422, 'POST', '/api/public/leads', lead_payload)
            client.expect(422, 'POST', '/api/public/leads', {**lead_payload, 'consent': False})
            client.expect(422, 'POST', '/api/public/leads', {**lead_payload, 'phone': '123'})
            self.assertTrue(any(item['id'] == submitted_lead['id']
                                for item in client.expect(200, 'GET', '/api/admin/leads')))
            for _ in range(29):
                client.expect(200, 'GET', '/api/public/lead-challenge')
            client.expect(429, 'GET', '/api/public/lead-challenge')

            with connect() as database:
                first_lead = database.execute(
                    "INSERT INTO leads (name, phone, consent, created_at) VALUES (?, ?, 1, ?)",
                    ('Заявка ноября (тест)', '+7 900 000-00-00', '2026-11-30T12:00:00Z'),
                ).lastrowid
                database.execute(
                    "INSERT INTO leads (name, phone, consent, created_at) VALUES (?, ?, 1, ?)",
                    ('Заявка октября (тест)', '+7 900 111-11-11', '2026-10-30T12:00:00Z'),
                )
                database.commit()
            client.expect(200, 'PATCH', f'/api/admin/leads/{first_lead}', {'status': 'processed'})
            filtered_leads = client.expect(
                200, 'GET', '/api/admin/leads?status=processed&date_from=2026-11-01&date_to=2026-11-30',
            )
            self.assertEqual([item['name'] for item in filtered_leads], ['Заявка ноября (тест)'])
            workbook_bytes = client.expect(
                200, 'GET', '/api/admin/leads.xlsx?date_from=2026-10-30&date_to=2026-10-30',
            )
            exported_rows = list(load_workbook(BytesIO(workbook_bytes), read_only=True).active.values)
            self.assertEqual([row[2] for row in exported_rows[1:]], ['Заявка октября (тест)'])
            client.expect(422, 'GET', '/api/admin/leads.xlsx?date_from=2026-12-01&date_to=2026-11-30')

            original_site = client.expect(200, 'GET', '/api/public/site')
            contact_html = client.expect(200, 'GET', '/contacts', user_agent='Googlebot').decode()
            sveden_html = client.expect(200, 'GET', '/sveden/common', user_agent='Googlebot').decode()
            self.assertIn(f'href="{original_site["vk"]}"', contact_html)
            self.assertIn(f'href="{original_site["vk"]}"', sveden_html)
            self.assertIn(f'<dt>{escape(INTERFACE["contacts"]["vkLabel"])}</dt>', contact_html)
            self.assertNotIn('<dt>ОГРН</dt>', contact_html)
            home_html = client.expect(200, 'GET', '/', user_agent='Googlebot').decode()
            for key in ('directions', 'popular'):
                self.assertIn(f'<h2>{escape(INTERFACE["home"][key]["title"])}</h2>', home_html)
            self.assertEqual(client.expect(200, 'GET', '/api/public/home-image'), {'image': None})
            self.assertIn('Тестовый документ', client.expect(200, 'GET', '/api/public/documents')[0]['text_content'])
            from app.routes_config import SVEDEN_SECTIONS
            for code, _ in SVEDEN_SECTIONS:
                self.assertTrue(client.expect(200, 'GET', f'/api/public/sveden/{code}')['blocks'],
                                f'Начальное наполнение отсутствует в разделе {code}')
            changed_site = client.expect(200, 'PUT', '/api/admin/site', {
                'phone': '8 (391) 000-00-00 (тест)',
                'fullName': 'Полное наименование (тест)',
                'classAddress': 'Адрес класса (тест)',
            })
            self.assertEqual(changed_site['phoneHref'], 'tel:+73910000000')
            self.assertEqual(changed_site['mapPoint'], original_site['mapPoint'])
            client.expect(404, 'PUT', '/api/admin/site', {'mapPoint': '0,0'})
            self.assertIn('8 (391) 000-00-00 (тест)',
                          client.expect(200, 'GET', '/contacts', user_agent='Googlebot').decode())
            self.assertIn('Полное наименование (тест)',
                          client.expect(200, 'GET', '/sveden/common', user_agent='Googlebot').decode())
            client.expect(405, 'PUT', '/api/admin/pages/contacts/intro', {
                'content': {'afterEmail': 'Ответим сегодня (тест).'}, 'sort_order': 0,
            })
            policy = client.expect(200, 'GET', '/api/public/pages/privacy-policy')
            texts = {section['section_key']: section['content']['text'] for section in policy}
            texts[policy[0]['section_key']] = 'Обновлённый текст политики (тест).'
            saved_policy = client.expect(200, 'PUT', '/api/admin/pages/privacy-policy', texts)
            self.assertEqual(client.expect(200, 'GET', '/api/public/privacy-texts'), texts)
            self.assertEqual([section['content']['title'] for section in saved_policy],
                             [section['content']['title'] for section in policy])
            self.assertIn('Обновлённый текст политики (тест).',
                          client.expect(200, 'GET', '/privacy-policy', user_agent='Googlebot').decode())
            client.expect(422, 'PUT', '/api/admin/pages/privacy-policy', {**texts, 'new-section': 'Нет'})
            original_category = client.expect(200, 'GET', '/api/public/categories')[0]
            self.assertEqual(client.expect(200, 'GET', '/api/public/category-overrides'), [])
            changed_direction = client.expect(200, 'PUT', f"/api/admin/categories/{original_category['code']}",
                                              {'title': 'Направление (тест)', 'hint': 'Проверка', 'sort_order': 0})
            self.assertEqual(client.expect(200, 'GET', '/api/public/category-overrides'), [changed_direction])

            document = client.expect(201, 'POST', '/api/admin/documents',
                                     {'title': 'Правила проверки', 'category_code': 'rules'})
            duplicate = client.expect(201, 'POST', '/api/admin/documents',
                                      {'title': 'Правила проверки', 'category_code': 'rules'})
            self.assertEqual(document['slug'], 'pravila-proverki')
            self.assertEqual(duplicate['slug'], 'pravila-proverki-2')
            self.assertIn('<title>Правила проверки (2) / ОСВОД 24</title>',
                          client.expect(200, 'GET', '/documents/pravila-proverki-2', user_agent='Googlebot').decode())
            slug = document['slug']
            self.assertIsNone(client.expect(200, 'GET', f'/api/public/documents/{slug}')['url'])
            no_file_html = client.expect(200, 'GET', f'/documents/{slug}', user_agent='Googlebot').decode()
            self.assertIn('Файл документа пока не загружен.', no_file_html)
            updated = client.expect(200, 'PUT', f'/api/admin/documents/{slug}',
                                    {'title': 'Новые правила проверки', 'category_code': 'rules',
                                     'published_at': '2026-11-29',
                                     'text_content': 'Новые правила проверки\nПункт 1: <сведения (тест)>'})
            self.assertEqual(updated['slug'], slug)
            self.assertIn('Пункт 1:', updated['text_content'])
            text_html = client.expect(200, 'GET', f'/documents/{slug}', user_agent='Googlebot').decode()
            self.assertIn('<h2>Текст документа</h2>', text_html)
            self.assertIn('Пункт 1: &lt;сведения (тест)&gt;', text_html)
            pdf = (ROOT / 'media/documents/test-document.pdf').read_bytes()
            first = client.expect(200, 'PUT', f'/api/admin/documents/{slug}/file',
                                  body=pdf, content_type='application/pdf')
            old_path = media / first['file_path']
            self.assertTrue(old_path.is_file())
            second = client.expect(200, 'PUT', f'/api/admin/documents/{slug}/file',
                                   body=pdf, content_type='application/pdf')
            self.assertNotEqual(first['file_path'], second['file_path'])
            self.assertTrue(old_path.is_file())
            self.assertTrue((media / second['file_path']).is_file())
            client.expect(200, 'GET', '/media/' + second['file_path'])
            self.assertEqual(client.response_headers.get('x-robots-tag'), 'noindex, nofollow')
            client.expect(415, 'PUT', f'/api/admin/documents/{slug}/file',
                          body=pdf, content_type='text/plain')
            client.expect(422, 'PUT', f'/api/admin/documents/{slug}/file',
                          body=b'not a pdf', content_type='application/pdf')

            # Минимальный PNG: тест загрузки изображения и проверки сигнатуры.
            png = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082')
            image = client.expect(201, 'POST', '/api/admin/images', body=png, content_type='image/png')
            self.assertTrue((media / image['url'].removeprefix('/media/')).is_file())
            client.expect(422, 'POST', '/api/admin/images', body=b'fake', content_type='image/png')
            client.expect(415, 'POST', '/api/admin/images', body=png, content_type='image/gif')

            course_payload = {'title': 'Обучение проверке', 'category_code': original_category['code'],
                              'subtitle': 'Тест', 'price': 1200, 'photo': image['url'],
                              'document_ids': [document['id']]}
            client.expect(422, 'POST', '/api/admin/courses', {
                **course_payload, 'lists': [{'title': 'Произвольная секция', 'items': ['Текст']}],
            })
            course_payload['lists'] = [{'title': 'Требования к слушателям', 'items': ['Возраст (тест)']}]
            course = client.expect(201, 'POST', '/api/admin/courses', course_payload)
            course_copy = client.expect(201, 'POST', '/api/admin/courses', course_payload)
            self.assertEqual(course['slug'], 'obuchenie-proverke')
            self.assertEqual(course_copy['slug'], 'obuchenie-proverke-2')
            self.assertIn('<title>Обучение проверке (2) / ОСВОД 24</title>',
                          client.expect(200, 'GET', '/courses/obuchenie-proverke-2', user_agent='Googlebot').decode())
            course_slug = course['slug']
            self.assertEqual([item['id'] for item in course['documents']], [document['id']])
            course_payload['title'] = 'Переименованная программа'
            course_payload['price'] = 2400
            changed_course = client.expect(200, 'PUT', f'/api/admin/courses/{course_slug}', course_payload)
            self.assertEqual(changed_course['slug'], course_slug)
            self.assertEqual(client.expect(200, 'GET', f'/api/public/courses/{course_slug}')['price'], 2400)
            human_html = client.expect(200, 'GET', f'/courses/{course_slug}', user_agent='Mozilla/5.0').decode()
            bot_html = client.expect(200, 'GET', f'/courses/{course_slug}', user_agent='Googlebot').decode()
            self.assertIn('<script', human_html)
            self.assertIn('<title>Переименованная программа / ОСВОД 24</title>', human_html)
            self.assertIn('content="Переименованная программа.', human_html)
            self.assertIn('<link rel="canonical"', human_html)
            self.assertIn('<h1>Переименованная программа</h1>', bot_html)
            self.assertIn('2 400 ₽', bot_html)
            self.assertIn('Возраст (тест)', bot_html)
            self.assertNotIn('<script', bot_html)
            self.assertNotIn('<style', bot_html)
            self.assertIn('noindex,follow', client.expect(200, 'GET', f'/html/courses/{course_slug}').decode())
            self.assertIn('<h1>Переименованная программа</h1>',
                          client.expect(200, 'GET', f'/courses/{course_slug}', user_agent='GPTBot').decode())
            self.assertIn('<script', client.expect(200, 'GET', f'/courses/{course_slug}', user_agent='unknown-agent').decode())
            filtered_html = client.expect(
                200, 'GET', f'/courses?cat={original_category["code"]}',
                user_agent='Googlebot',
            ).decode()
            self.assertIn('<h1>Каталог обучения</h1>', filtered_html)
            self.assertIn('Переименованная программа', filtered_html)
            self.assertEqual(filtered_html, client.expect(
                200, 'GET', f'/courses?cat={original_category["code"]}&q={quote("несуществующее")}',
                user_agent='Googlebot',
            ).decode())
            client.expect(422, 'POST', '/api/admin/courses',
                          {'title': 'Плохая программа', 'category_code': 'unknown'})

            code = 'document'
            blocks = client.expect(200, 'GET', f'/api/public/sveden/{code}')['blocks']
            blocks[0]['ids'] = [document['id']]
            client.expect(200, 'PUT', f'/api/admin/sveden/{code}', {'blocks': blocks})
            self.assertEqual(client.expect(200, 'GET', f'/api/public/sveden/{code}')['blocks'], blocks)
            client.expect(404, 'PUT', '/api/admin/sveden/unknown', {'blocks': []})
            client.expect(422, 'PUT', f'/api/admin/sveden/{code}', {'blocks': list(reversed(blocks))})
            client.expect(422, 'PUT', f'/api/admin/sveden/{code}', {'blocks': [{'type': []}]})
            client.expect(422, 'PUT', f'/api/admin/sveden/{code}',
                          {'blocks': [{**blocks[0], 'ids': [999999]}, *blocks[1:]]})
            self.assertEqual(client.expect(200, 'GET', f'/api/public/sveden/{code}')['blocks'], blocks)
            client.expect(422, 'PUT', '/api/admin/sveden/common', {'blocks': []})
            client.expect(422, 'PUT', '/api/admin/home/image', {'image': image['url'], 'title': 'Чужой заголовок'})
            client.expect(422, 'PUT', '/api/admin/home/image', {'image': '/media/images/unknown.png'})
            client.expect(200, 'PUT', '/api/admin/home/image', {'image': image['url']})
            self.assertEqual(client.expect(200, 'GET', '/api/public/home-image'), {'image': image['url']})
            client.expect(405, 'PUT', '/api/admin/pages/home/faq',
                          {'content': {'title': 'Другой заголовок'}, 'sort_order': 15})
            home_html = client.expect(200, 'GET', '/', user_agent='YandexBot').decode()
            hero_title = INTERFACE['home']['hero']['title'][0]
            self.assertIn(escape(hero_title), home_html)
            self.assertLess(home_html.index(escape(INTERFACE['home']['directions']['title'])),
                            home_html.index(escape(INTERFACE['home']['faq']['title'])))
            self.assertIn(escape(hero_title), client.expect(200, 'GET', '/html').decode())
            chosen_license = client.expect(201, 'POST', '/api/admin/documents',
                                            {'title': 'Разрешение на обучение (тест)', 'category_code': 'license'})
            client.expect(200, 'PUT', '/api/admin/site', {
                'license': {'number': '77 (тест)', 'issuer': 'Организация (тест)', 'docId': chosen_license['id']},
            })
            home_html = client.expect(200, 'GET', '/', user_agent='YandexBot').decode()
            self.assertIn(f'href="/documents/{chosen_license["slug"]}">Лицензия № 77 (тест)</a>', home_html)
            client.expect(204, 'DELETE', f'/api/admin/documents/{chosen_license["slug"]}')
            self.assertIsNone(client.expect(200, 'GET', '/api/public/site')['licenseDocumentSlug'])
            sitemap = client.expect(200, 'GET', '/sitemap.xml').decode()
            self.assertIn(f'/courses/{course_slug}', sitemap)
            self.assertIn(f'/documents/{slug}', sitemap)
            self.assertNotIn('/admin', sitemap)
            robots = client.expect(200, 'GET', '/robots.txt').decode()
            self.assertNotIn('Disallow: /admin', robots)
            self.assertNotIn('Disallow: /html', robots)
            self.assertIn('Disallow: /api/', robots)
            sitemap_root = ET.fromstring(sitemap)
            indexed_paths = [url.findtext('{*}loc').removeprefix('https://osvod24.ru')
                             for url in sitemap_root.findall('{*}url')]
            self.assertEqual(len(indexed_paths), len(set(indexed_paths)))
            for indexed_path in indexed_paths:
                with self.subTest(path=indexed_path):
                    html_page = client.expect(200, 'GET', indexed_path, user_agent='YandexBot').decode()
                    self.assertIn('<h1>', html_page)
                    self.assertIn('<html lang="ru">', html_page)
                    self.assertIn('<meta name="description" content="', html_page)
                    self.assertIn('<link rel="canonical" href="https://osvod24.ru' + indexed_path + '">', html_page)
                    self.assertNotIn('<script', html_page)
                    self.assertNotIn('<style', html_page)
                    self.assertNotIn(' style=', html_page)
                    if indexed_path.startswith('/sveden'):
                        self.assertIn('itemtype="https://schema.org/EducationalOrganization"', html_page)
                    else:
                        self.assertNotIn('itemtype="https://schema.org/EducationalOrganization"', html_page)
            guest = AsgiClient(app)
            self.assertIn('noindex,nofollow', guest.expect(200, 'GET', '/admin/login').decode())
            faq = client.expect(201, 'POST', '/api/admin/faq',
                                {'question': 'Вопрос (тест)', 'answer': 'Ответ (тест)'})
            client.expect(200, 'PUT', f"/api/admin/faq/{faq['id']}",
                          {'question': 'Изменённый вопрос (тест)', 'answer': 'Изменённый ответ (тест)'})
            self.assertTrue(any(item['question'] == 'Изменённый вопрос (тест)'
                                for item in client.expect(200, 'GET', '/api/public/faq')))
            client.expect(204, 'DELETE', f"/api/admin/faq/{faq['id']}")
            self.assertFalse(any(item['id'] == faq['id'] for item in client.expect(200, 'GET', '/api/public/faq')))
            client.expect(204, 'DELETE', f"/api/admin/courses/{course_copy['slug']}")
            client.expect(404, 'GET', f"/api/public/courses/{course_copy['slug']}")

            # Новый процесс заново поднимает приложение и читает тот же файл БД.
            probe = '''import asyncio, json, os, sys
from app.database import init_database
from app.main import app
init_database()
from tests.test_content_api import AsgiClient
c = AsgiClient(app)
phone = c.expect(200, 'GET', '/api/public/site')['phone']
course = c.expect(200, 'GET', '/api/public/courses/obuchenie-proverke')
document = c.expect(200, 'GET', '/api/public/documents/pravila-proverki')
hero = c.expect(200, 'GET', '/api/public/pages/home')[0]['content']
print(json.dumps({'phone': phone, 'price': course['price'], 'document_id': document['id'], 'document_text': document['text_content'], 'hero': hero}))'''
            result = subprocess.run([sys.executable, '-c', probe], cwd=ROOT,
                                    env=os.environ.copy(), check=True, text=True, capture_output=True)
            persisted = json.loads(result.stdout.strip())
            self.assertEqual(persisted['phone'], '8 (391) 000-00-00 (тест)')
            self.assertEqual(persisted['price'], 2400)
            self.assertEqual(persisted['document_id'], document['id'])
            self.assertIn('Пункт 1:', persisted['document_text'])
            self.assertEqual(persisted['hero']['title'][0], hero_title)
            self.assertEqual(persisted['hero']['image'], image['url'])
            self.assertNotEqual(original_site['phone'], persisted['phone'])

            client.expect(204, 'DELETE', f'/api/admin/documents/{slug}')
            client.expect(404, 'GET', f'/api/public/documents/{slug}')
            self.assertEqual(client.request('GET', f'/documents/{slug}', user_agent='Googlebot')[0], 404)
            self.assertEqual(client.request('GET', f'/documents/{slug}', user_agent='Mozilla/5.0')[0], 404)
            self.assertNotIn(f'/documents/{slug}</loc>', client.expect(200, 'GET', '/sitemap.xml').decode())
            self.assertEqual(client.expect(200, 'GET', f'/api/public/courses/{course_slug}')['documents'], [])
            self.assertEqual(client.expect(200, 'GET', f'/api/public/sveden/{code}')['blocks'][0]['ids'], [])
            self.assertNotIn(f'/documents/{slug}',
                             client.expect(200, 'GET', f'/sveden/{code}', user_agent='Googlebot').decode())
            self.assertTrue((media / second['file_path']).is_file())
            client.expect(204, 'DELETE', f'/api/admin/courses/{course_slug}')
            client.expect(404, 'GET', f'/api/public/courses/{course_slug}')

            # Переход с прежней версии заполняет только известные пробелы.
            custom_inter = [{'type': 'text', 'text': 'Правка администратора (тест)'}]
            seeded_slug = client.expect(200, 'GET', '/api/public/documents')[0]['slug']
            with connect() as database:
                database.execute("UPDATE app_meta SET value = '4' WHERE key = 'seed_version'")
                database.execute('UPDATE documents SET text_content = ? WHERE slug = ?',
                                 ('Полный текст, введённый администратором (тест)', seeded_slug))
                database.execute("DELETE FROM page_sections WHERE page_key = 'contacts'")
                database.execute("DELETE FROM page_sections WHERE page_key = 'home' AND section_key IN ('popular', 'links', 'faq')")
                for order, key in enumerate(('hero', 'facts', 'directions', 'tagline', 'steps', 'cta')):
                    database.execute("UPDATE page_sections SET sort_order = ? WHERE page_key = 'home' AND section_key = ?", (order, key))
                hero_row = database.execute("SELECT content_json FROM page_sections WHERE page_key = 'home' AND section_key = 'hero'").fetchone()
                old_hero = json.loads(hero_row['content_json'])
                old_hero['title'] = ['Старый заголовок (тест)']
                for key in ('since', 'imageAlt', 'imageCaption'):
                    old_hero.pop(key, None)
                database.execute("UPDATE page_sections SET content_json = ? WHERE page_key = 'home' AND section_key = 'hero'", (json.dumps(old_hero, ensure_ascii=False),))
                database.execute("UPDATE sveden_sections SET blocks_json = '[]' WHERE code = 'vacant'")
                database.execute('UPDATE sveden_sections SET blocks_json = ? WHERE code = ?',
                                 (json.dumps(custom_inter, ensure_ascii=False), 'inter'))
                database.execute('UPDATE sveden_sections SET blocks_json = ? WHERE code = ?',
                                 (json.dumps([{'type': 'text', 'text':
                                              'План финансово-хозяйственной деятельности будет загружен администратором.'}],
                                             ensure_ascii=False), 'budget'))
                database.commit()
            init_database()
            self.assertTrue(client.expect(200, 'GET', '/api/public/sveden/vacant')['blocks'])
            self.assertEqual(client.expect(200, 'GET', '/api/public/sveden/inter')['blocks'], custom_inter)
            self.assertIn('(тест)', client.expect(200, 'GET', '/api/public/sveden/budget')['blocks'][0]['text'])
            self.assertEqual(client.expect(200, 'GET', '/api/public/site')['phone'],
                             '8 (391) 000-00-00 (тест)')
            home = client.expect(200, 'GET', '/api/public/pages/home')
            self.assertEqual([section['section_key'] for section in home],
                             ['hero', 'facts', 'directions', 'popular', 'tagline', 'steps', 'links', 'faq', 'cta'])
            self.assertEqual(home[0]['content']['title'][0], hero_title)
            self.assertEqual(home[0]['content']['image'], image['url'])
            self.assertEqual(client.expect(200, 'GET', '/api/public/pages/contacts')[0]['content']['title'],
                             INTERFACE['contacts']['title'])
            self.assertEqual(client.expect(200, 'GET', '/api/public/category-overrides'), [changed_direction])
            self.assertEqual(client.expect(200, 'GET', f'/api/public/documents/{seeded_slug}')['text_content'],
                             'Полный текст, введённый администратором (тест)')
            with connect() as database:
                database.execute('ALTER TABLE documents DROP COLUMN text_content')
                database.execute("UPDATE app_meta SET value = '8' WHERE key = 'seed_version'")
                database.commit()
            init_database()
            self.assertIn('Тестовый документ',
                          client.expect(200, 'GET', f'/api/public/documents/{seeded_slug}')['text_content'])


if __name__ == '__main__':
    unittest.main()
