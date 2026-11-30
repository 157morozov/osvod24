import json
import re
import sqlite3
from copy import deepcopy
from datetime import date
from pathlib import Path
from typing import Any


CONTENT_DEFAULTS = json.loads(Path(__file__).with_name('content_defaults.json').read_text(encoding='utf-8'))
PAGE_SECTIONS = CONTENT_DEFAULTS['pageSections']
SVEDEN_TEMPLATES = CONTENT_DEFAULTS['sveden']
MAP_POINT = '92.881372,55.980641'
SITE_FIELDS = frozenset({
    'fullName', 'shortName', 'regDate', 'ogrn', 'founders', 'city', 'address',
    'classAddress', 'phone', 'max', 'email', 'emails', 'vk', 'hours', 'license',
})
COURSE_LIST_TITLES = (
    'Требования к слушателям',
    'Документы для зачисления',
    'Документы для экзамена в ГИМС',
)


def clean_punctuation(value: str) -> str:
    return value.translate({0xB7: '/', 0x2012: '-', 0x2013: '-', 0x2014: '-', 0x2015: '-'})


def clean_text_fields(value: Any) -> Any:
    if isinstance(value, str):
        return clean_punctuation(value)
    if isinstance(value, list):
        return [clean_text_fields(item) for item in value]
    if isinstance(value, dict):
        return {key: clean_text_fields(item) for key, item in value.items()}
    return value


def read_page_sections(database: sqlite3.Connection, page_key: str) -> list[dict[str, Any]]:
    stored = {}
    if page_key in {'home', 'privacy-policy'}:
        stored = {
            row['section_key']: json.loads(row['content_json'])
            for row in database.execute(
                'SELECT section_key, content_json FROM page_sections WHERE page_key = ?',
                (page_key,),
            )
        }
    sections = []
    for template in PAGE_SECTIONS.get(page_key, []):
        key = template['key']
        content = dict(template['content'])
        if page_key == 'home' and key == 'hero':
            image = stored.get(key, {}).get('image')
            if isinstance(image, str) and image.startswith('/media/images/'):
                content['image'] = image
        elif page_key == 'privacy-policy':
            saved_text = stored.get(key, {}).get('text')
            if isinstance(saved_text, str):
                content['text'] = clean_punctuation(saved_text)
        sections.append({'section_key': key, 'content': content, 'sort_order': template['sort_order']})
    return sections


def read_site(database: sqlite3.Connection) -> dict[str, Any]:
    site = {
        row['key']: json.loads(row['value_json'])
        for row in database.execute('SELECT key, value_json FROM site_settings')
    }
    site['brand'] = CONTENT_DEFAULTS['org']['brand']
    site['tagline'] = CONTENT_DEFAULTS['org']['tagline']
    phone = re.sub(r'[^\d+]', '', site.get('phone', ''))
    if len(phone) == 11 and phone.startswith('8'):
        phone = '+7' + phone[1:]
    site['phoneHref'] = f'tel:{phone}' if phone else ''
    site['mapPoint'] = MAP_POINT
    license_data = site.get('license') or {}
    document = database.execute(
        "SELECT slug FROM documents WHERE id = ? AND category_code = 'license'",
        (license_data.get('docId'),),
    ).fetchone()
    site['licenseDocumentSlug'] = document['slug'] if document else None
    return clean_text_fields(site)


def course_lists(lists: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_title = {
        item['title']: item['items']
        for item in lists
        if isinstance(item.get('title'), str) and isinstance(item.get('items'), list)
    }
    return [
        {'title': title, 'items': [value for value in by_title[title] if isinstance(value, str) and value.strip()]}
        for title in COURSE_LIST_TITLES if title in by_title
    ]


def project_sveden(code: str, stored: list[dict[str, Any]]) -> list[dict[str, Any]]:
    saved = {
        block['type']: block for block in stored
        if isinstance(block, dict) and isinstance(block.get('type'), str)
    }
    blocks = deepcopy(SVEDEN_TEMPLATES[code])
    for block in blocks:
        kind = block['type']
        source = saved.get(kind, block)
        if kind == 'fields':
            fields = source.get('items')
            values = {
                field.get('prop') or field.get('label'): field.get('value')
                for field in (fields if isinstance(fields, list) else [])
                if isinstance(field, dict) and isinstance(field.get('prop') or field.get('label'), str)
            }
            for field in block['items']:
                value = values.get(field.get('prop') or field['label'])
                if isinstance(value, str):
                    field['value'] = value
        elif kind == 'text' and isinstance(source.get('text'), str):
            block['text'] = source['text']
        elif kind == 'documents' and isinstance(source.get('ids'), list):
            block['ids'] = [value for value in source['ids'] if type(value) is int]
        elif kind == 'list' and isinstance(source.get('items'), list):
            block['items'] = [value for value in source['items'] if isinstance(value, str)]
        elif kind == 'people' and isinstance(source.get('items'), list):
            block['items'] = [
                {
                    'name': person.get('name', ''),
                    'post': person.get('post', ''),
                    'details': [line for line in person.get('details', []) if isinstance(line, str)],
                    **({'prop': 'rucovodstvo'} if code == 'managers' else {}),
                }
                for person in source['items']
                if isinstance(person, dict)
                and isinstance(person.get('name'), str)
                and isinstance(person.get('post', ''), str)
                and isinstance(person.get('details', []), list)
            ]
    return blocks


def read_sveden(database: sqlite3.Connection, code: str, site: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    row = database.execute('SELECT blocks_json FROM sveden_sections WHERE code = ?', (code,)).fetchone()
    blocks = clean_text_fields(project_sveden(code, json.loads(row['blocks_json']) if row else []))
    if code not in {'common', 'struct'}:
        return blocks
    site = site if site is not None else read_site(database)
    if code == 'struct':
        next(block for block in blocks if block['type'] == 'list')['items'] = site.get('founders', [])
        return blocks
    registration_date = site.get('regDate', '')
    try:
        created = date.fromisoformat(registration_date)
        months = ('января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
                  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря')
        registration_date = f'{created.day} {months[created.month - 1]} {created.year} года'
    except ValueError:
        pass
    values = {
        'fullName': site.get('fullName', ''),
        'shortName': site.get('shortName', ''),
        'regDate': ', '.join(part for part in (registration_date, f'ОГРН {site["ogrn"]}' if site.get('ogrn') else '') if part),
        'uchredLaw': ', '.join(site.get('founders', [])),
        'address': site.get('address', ''),
        'addressPlace': site.get('classAddress', ''),
        'workTime': site.get('hours', ''),
        'telephone': site.get('phone', ''),
        'email': ', '.join(dict.fromkeys(filter(None, [site.get('email'), *site.get('emails', [])]))),
    }
    for field in blocks[0]['items']:
        field['value'] = values[field['prop']]
    doc_id = (site.get('license') or {}).get('docId')
    blocks[1]['ids'] = [doc_id] if site['licenseDocumentSlug'] else []
    return blocks
