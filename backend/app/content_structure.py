import json
import re
import sqlite3
from copy import deepcopy
from datetime import date
from pathlib import Path
from typing import Any

from .settings import STATIC_DIR


def _read_interface() -> dict[str, Any]:
    path: Path = STATIC_DIR / 'page-content.json'
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except FileNotFoundError as error:
        raise RuntimeError(f'Нет сборки текстов страниц: {path}. Выполните make build.') from error


INTERFACE = _read_interface()
PAGE_SECTIONS = {
    'home': [
        {'key': key, 'content': content, 'sort_order': index * 10}
        for index, (key, content) in enumerate(INTERFACE['home'].items())
    ],
    'contacts': [{'key': 'intro', 'content': INTERFACE['contacts'], 'sort_order': 0}],
    'privacy-policy': [
        {'key': section['key'], 'content': {'title': section['title'], 'text': section['text']}, 'sort_order': index}
        for index, section in enumerate(INTERFACE['privacy']['sections'])
    ],
}
SVEDEN_TEMPLATES = {code: section['blocks'] for code, section in INTERFACE['sveden']['sections'].items()}
DOCUMENT_CATEGORIES = tuple((item['code'], item['title']) for item in INTERFACE['documents']['categories'])
SITE_FIELDS = frozenset({
    'fullName', 'shortName', 'regDate', 'ogrn', 'founders', 'city', 'address',
    'classAddress', 'phone', 'max', 'email', 'emails', 'vk', 'hours', 'license',
})
DEFAULT_SITE_FIELDS = dict.fromkeys(sorted(SITE_FIELDS), '') | {
    'founders': [],
    'emails': [],
    'license': {'number': '', 'issuer': '', 'docId': None},
}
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


def read_home_image(database: sqlite3.Connection) -> str | None:
    row = database.execute(
        "SELECT content_json FROM page_sections WHERE page_key = 'home' AND section_key = 'hero'"
    ).fetchone()
    image = json.loads(row['content_json']).get('image') if row else None
    return image if isinstance(image, str) and image.startswith('/media/images/') else None


def read_privacy_texts(database: sqlite3.Connection) -> dict[str, str]:
    texts = {}
    for row in database.execute("SELECT section_key, content_json FROM page_sections WHERE page_key = 'privacy-policy'"):
        text = json.loads(row['content_json']).get('text')
        if isinstance(text, str):
            texts[row['section_key']] = clean_punctuation(text)
    return texts


def read_page_sections(database: sqlite3.Connection, page_key: str) -> list[dict[str, Any]]:
    image = read_home_image(database) if page_key == 'home' else None
    privacy_texts = read_privacy_texts(database) if page_key == 'privacy-policy' else {}
    sections = []
    for template in PAGE_SECTIONS.get(page_key, []):
        key = template['key']
        content = dict(template['content'])
        if key == 'hero' and image:
            content['image'] = image
        elif key in privacy_texts:
            content['text'] = privacy_texts[key]
        sections.append({'section_key': key, 'content': content, 'sort_order': template['sort_order']})
    return sections


def read_site(database: sqlite3.Connection) -> dict[str, Any]:
    site = {
        row['key']: json.loads(row['value_json'])
        for row in database.execute('SELECT key, value_json FROM site_settings')
    }
    site.update(INTERFACE['logo'])
    phone = re.sub(r'[^\d+]', '', site.get('phone', ''))
    if len(phone) == 11 and phone.startswith('8'):
        phone = '+7' + phone[1:]
    site['phoneHref'] = f'tel:{phone}' if phone else ''
    site['mapPoint'] = INTERFACE['contacts']['mapPoint']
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
            fields = fields if isinstance(fields, list) else []
            values = {
                field.get('prop') or field.get('label'): field.get('value')
                for field in fields
                if isinstance(field, dict) and isinstance(field.get('prop') or field.get('label'), str)
            }
            unnamed = [field for field in fields if isinstance(field, dict) and not field.get('prop')]
            for field in block['items']:
                value = values.get(field.get('prop') or field['label'])
                if value is None and not field.get('prop') and len(unnamed) == 1:
                    value = unnamed[0].get('value')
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
