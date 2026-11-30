import html
import json
import sqlite3
from typing import Any, Optional

from starlette.responses import HTMLResponse

from .content_structure import clean_text_fields, course_lists, read_page_sections, read_site as _site, read_sveden
from .routes_config import Page, SVEDEN_SECTIONS
from .settings import PUBLIC_BASE_URL


def _text(value: Any) -> str:
    return html.escape(str(value or ''), quote=True)


def _tag(name: str, value: Any) -> str:
    return f'<{name}>{_text(value)}</{name}>'


def _sections(database: sqlite3.Connection, page_key: str) -> list[dict[str, Any]]:
    return [
        {'key': section['section_key'], 'content': section['content']}
        for section in read_page_sections(database, page_key)
    ]


def _courses(database: sqlite3.Connection) -> list[sqlite3.Row]:
    return database.execute('SELECT * FROM courses ORDER BY sort_order, id').fetchall()


def _documents(database: sqlite3.Connection) -> list[sqlite3.Row]:
    return database.execute('SELECT * FROM documents ORDER BY published_at DESC, id DESC').fetchall()


def _a(path: str, label: Any, explicit: bool = False) -> str:
    target: str = f'/html{path}' if explicit else path
    return f'<a href="{_text(target)}">{_text(label)}</a>'


def _document_list(documents: list[sqlite3.Row], explicit: bool) -> str:
    return '<ul>' + ''.join(f'<li>{_a(f"/documents/{doc["slug"]}", doc["title"], explicit)}</li>' for doc in documents) + '</ul>'


def _price(value: Any) -> str:
    return f'{int(value):,} ₽'.replace(',', ' ') if value else 'По запросу'


def _section_title(content: dict[str, Any]) -> str:
    return ': '.join(str(part) for part in (content.get('eyebrow'), content.get('title')) if part)


def _unique_record_title(database: sqlite3.Connection, table: str, row: sqlite3.Row) -> str:
    rank = database.execute(
        f'SELECT COUNT(*) FROM {table} WHERE title = ? AND id <= ?',
        (row['title'], row['id']),
    ).fetchone()[0]
    return row['title'] if rank == 1 else f'{row["title"]} ({rank})'


def _course_list(courses: list[sqlite3.Row], explicit: bool) -> str:
    return '<ul>' + ''.join(
        '<li>' + _a(f'/courses/{course["slug"]}', course['title'], explicit) +
        (f' - {_text(course["short"])}' if course['short'] else '') +
        f' - {_text(_price(course["price"]))}</li>'
        for course in courses
    ) + '</ul>'


def _render_home(database: sqlite3.Connection, site: dict[str, Any], explicit: bool) -> str:
    ordered = _sections(database, 'home')
    sections: dict[str, Any] = {item['key']: item['content'] for item in ordered}
    hero: dict[str, Any] = sections.get('hero', {})
    title: str = ' '.join(hero.get('title', []))
    body: list[str] = [
        _tag('h1', title), _tag('p', hero.get('lead')),
        _a('/courses', hero.get('cta', 'Программы обучения'), explicit),
    ]
    license_slug = site['licenseDocumentSlug']
    if license_slug:
        body.append(_a(f'/documents/{license_slug}',
                       f'Лицензия № {site.get("license", {}).get("number", "")}', explicit))

    for section in ordered:
        key = section['key']
        content: dict[str, Any] = section['content']
        if key == 'facts':
            if content.get('items'):
                body.append('<section><h2>Преимущества обучения</h2><ul>' + ''.join(
                    f'<li><strong>{_text(item.get("title"))}</strong> - {_text(item.get("text"))}</li>'
                    for item in content['items']) + '</ul></section>')
        elif key == 'directions':
            categories = database.execute('SELECT * FROM course_categories ORDER BY sort_order, code').fetchall()
            if categories:
                body.append('<section>' + _tag('h2', _section_title(content)) + _tag('p', content.get('text')))
                body.append('<ul>' + ''.join(
                    f'<li>{_a("/courses?cat=" + category["code"], category["title"], explicit)}'
                    f' - {_text(category["hint"])}</li>' for category in categories) + '</ul></section>')
        elif key == 'popular':
            courses = [row for row in _courses(database) if row['popular']][:5]
            body.append('<section>' + _tag('h2', _section_title(content)) +
                        (_course_list(courses, explicit) if courses else '<p>Пока нет популярных программ.</p>') +
                        '</section>')
        elif key == 'tagline':
            if content.get('lines'):
                body.append('<blockquote>' + _text(' '.join(content['lines'])) + '</blockquote>')
        elif key == 'steps':
            if content.get('items'):
                body.append('<section>' + _tag('h2', content.get('title')) + '<ol>' + ''.join(
                    f'<li><strong>{_text(item.get("title"))}</strong> - {_text(item.get("text"))}</li>'
                    for item in content['items']) + '</ol></section>')
        elif key == 'links':
            body.append('<section>' + _tag('h2', content.get('title')) + '<ul>' +
                        '<li>' + _a('/sveden', content.get('organizationTitle'), explicit) +
                        ' - ' + _text(content.get('organizationText')) + '</li><li>' +
                        _a('/documents', content.get('documentsTitle'), explicit) +
                        ' - ' + _text(content.get('documentsText')) + '</li>')
            if license_slug:
                body.append('<li>' + _a(f'/documents/{license_slug}',
                                    content.get('licenseTitle'), explicit) + '</li>')
            body.append('</ul></section>')
        elif key == 'faq':
            faqs = database.execute('SELECT * FROM faq_items ORDER BY sort_order, id').fetchall()
            if faqs:
                body.append('<section>' + _tag('h2', content.get('title')) + ''.join(
                    _tag('h3', item['question']) + _tag('p', item['answer']) for item in faqs) + '</section>')

    cta = sections.get('cta', {})
    body.append('<section>' + _tag('h2', cta.get('title')) + _tag('p', cta.get('text')) +
                _a('/contacts', site.get('phone'), explicit) + '</section>')
    return ''.join(body)


def _render_courses(database: sqlite3.Connection, explicit: bool, category_filter: str = '') -> str:
    categories = database.execute('SELECT * FROM course_categories ORDER BY sort_order, code').fetchall()
    visible = [course for course in _courses(database)
               if not category_filter or course['category_code'] == category_filter]
    nav = '<nav><ul><li>' + _a('/courses', 'Все программы', explicit) + '</li>' + ''.join(
        '<li>' + _a('/courses?cat=' + category['code'], category['title'], explicit) + '</li>'
        for category in categories) + '</ul></nav>'
    body = '<h1>Каталог обучения</h1>' + nav
    if visible:
        body += _course_list(visible, explicit)
    else:
        body += '<h2>В этом направлении пока нет программ</h2>'
    return body


def _render_course(database: sqlite3.Connection, slug: str, explicit: bool) -> Optional[tuple[str, str]]:
    course: Optional[sqlite3.Row] = database.execute('SELECT * FROM courses WHERE slug = ?', (slug,)).fetchone()
    if course is None:
        return None
    category = database.execute('SELECT title FROM course_categories WHERE code = ?', (course['category_code'],)).fetchone()
    body: list[str] = [_tag('h1', course['title'])]
    if category:
        body.append(_tag('p', category['title']))
    for key in ('subtitle', 'short', 'intro'):
        if course[key]:
            body.append(_tag('p', course[key]))
    facts = [('Срок обучения', course['duration']), ('Форма обучения', course['format'])]
    if course['practice'] is not None:
        facts.append(('Практика на воде', f'{_price(course["practice"])} за занятие' if course['practice'] else 'Не проводится'))
    facts.append(('Стоимость для физических лиц', _price(course['price'])))
    if course['price_company'] is not None:
        facts.append(('Стоимость для организаций', _price(course['price_company'])))
    body.append('<dl>' + ''.join(f'<dt>{_text(label)}</dt><dd>{_text(value)}</dd>' for label, value in facts if value is not None and value != '') + '</dl>')
    for item in clean_text_fields(course_lists(json.loads(course['lists_json']))):
        if not item['items']:
            continue
        body.append(_tag('h2', item.get('title')) + '<ul>' + ''.join(_tag('li', entry) for entry in item.get('items', [])) + '</ul>')
    documents = database.execute('''SELECT d.* FROM documents d JOIN course_documents cd ON cd.document_id=d.id WHERE cd.course_id=? ORDER BY cd.sort_order''', (course['id'],)).fetchall()
    if documents:
        body.append('<section><h2>Документы по программе</h2>' + _document_list(documents, explicit) + '</section>')
    faqs = database.execute('SELECT * FROM faq_items ORDER BY sort_order, id').fetchall()
    if faqs:
        body.append('<section><h2>Частые вопросы</h2>' + ''.join(_tag('h3', item['question']) + _tag('p', item['answer']) for item in faqs[:4]) + '</section>')
    related = database.execute('SELECT * FROM courses WHERE category_code = ? AND id != ? ORDER BY sort_order LIMIT 3', (course['category_code'], course['id'])).fetchall()
    if related:
        body.append('<section><h2>Другие программы направления</h2>' + _course_list(related, explicit) + '</section>')
    body.append(_a('/contacts', 'Запись на обучение', explicit))
    return course['title'], ''.join(body)


def _render_documents(database: sqlite3.Connection, explicit: bool) -> str:
    from .api.content import DOCUMENT_CATEGORIES
    documents = _documents(database)
    return '<h1>Документы</h1><p>Официальные документы учебного центра.</p>' + ''.join(
        '<section>' + _tag('h2', title) + _document_list([document for document in documents if document['category_code'] == code], explicit) + '</section>'
        for code, title in DOCUMENT_CATEGORIES if any(document['category_code'] == code for document in documents)
    )


def _render_document(database: sqlite3.Connection, slug: str, explicit: bool) -> Optional[tuple[str, str]]:
    document = database.execute('SELECT * FROM documents WHERE slug = ?', (slug,)).fetchone()
    if document is None:
        return None
    body = _tag('h1', document['title']) + _tag('p', f'Дата публикации: {document["published_at"]}')
    if document['file_path']:
        body += _a('/media/' + document['file_path'], 'Скачать PDF', False)
    else:
        body += '<p>Файл документа пока не загружен.</p>'
    if document['text_content'].strip():
        body += '<section><h2>Текст документа</h2>' + ''.join(
            _tag('p', line) for line in document['text_content'].splitlines() if line.strip()
        ) + '</section>'
    related = [item for item in _documents(database) if item['id'] != document['id'] and item['category_code'] == document['category_code']][:5]
    others = related or [item for item in _documents(database) if item['id'] != document['id']][:4]
    if others:
        body += '<section><h2>Другие документы раздела</h2>' + _document_list(others, explicit) + '</section>'
    body += _a('/documents', 'Все документы', explicit)
    return document['title'], body


def _render_sveden(database: sqlite3.Connection, code: Optional[str], site: dict[str, Any], explicit: bool) -> tuple[str, str]:
    title = 'Сведения об образовательной организации'
    nav = '<nav><ul>' + ''.join(f'<li>{_a("/sveden/" + slug, label, explicit)}</li>' for slug, label in SVEDEN_SECTIONS) + '</ul></nav>'
    if code is None:
        return title, _tag('h1', title) + nav
    label = next((item[1] for item in SVEDEN_SECTIONS if item[0] == code), title)
    blocks = read_sveden(database, code, site)
    body: list[str] = [_tag('h1', label), nav]
    visible_count = 0
    vk_added = False
    for block in blocks:
        kind = block.get('type')
        documents = []
        if kind == 'documents':
            documents = [database.execute('SELECT * FROM documents WHERE id = ?', (item,)).fetchone()
                         for item in block.get('ids', [])]
            documents = [item for item in documents if item]
            if not documents:
                continue
        elif kind == 'text':
            if not str(block.get('text') or '').strip():
                continue
        elif not block.get('items') and not (kind == 'fields' and code == 'common' and site.get('vk')):
            continue
        content: list[str] = []
        if block.get('title'):
            content.append(_tag('h2', block['title']))
        if kind == 'text':
            content.append(_tag('p', block.get('text')))
        elif kind == 'fields':
            fields = ''.join(f'<dt>{_text(item.get("label"))}</dt><dd itemprop="{_text(item.get("prop"))}">{_text(item.get("value"))}</dd>' for item in block.get('items', []))
            if code == 'common' and site.get('vk') and not vk_added:
                fields += '<dt>Группа ВКонтакте</dt><dd>' + _a(site['vk'], site['vk'].removeprefix('https://').removeprefix('http://')) + '</dd>'
                vk_added = True
            content.append('<dl>' + fields + '</dl>')
        elif kind == 'list':
            content.append('<ul>' + ''.join(_tag('li', item) for item in block.get('items', [])) + '</ul>')
        elif kind == 'people':
            content.append('<ul>' + ''.join(f'<li><strong>{_text(item.get("name"))}</strong> {_text(item.get("post"))} ' + ' '.join(_text(detail) for detail in item.get('details', [])) + '</li>' for item in block.get('items', [])) + '</ul>')
        elif kind == 'documents':
            content.append(_document_list(documents, explicit))
        body.append('<section>' + ''.join(content) + '</section>')
        visible_count += 1
    if not visible_count:
        body.append('<p>В этом разделе пока нет сведений.</p>')
    return label, ''.join(body)


def _render_contacts(database: sqlite3.Connection, site: dict[str, Any]) -> str:
    content = next((item['content'] for item in _sections(database, 'contacts') if item['key'] == 'intro'), {})
    fields = [
        ('Телефон и Max', site.get('phone'), f'Max: {site["max"]}' if site.get('max') else ''),
        ('Группа ВКонтакте', site.get('vk'), ''),
        ('Электронная почта', site.get('email'), ', '.join(email for email in site.get('emails', []) if email != site.get('email'))),
        ('Режим работы', site.get('hours'), content.get('hoursNote')),
        ('Офис', site.get('address'), content.get('officeNote')),
        ('Учебный класс', site.get('classAddress'), content.get('classNote')),
    ]
    body = ['<h1>Контакты</h1><dl>']
    for label, value, note in fields:
        if value:
            displayed_value = _a(value, value.removeprefix('https://').removeprefix('http://')) if label == 'Группа ВКонтакте' else _text(value)
            body.append(f'<dt>{_text(label)}</dt><dd>{displayed_value}' +
                        (f' - {_text(note)}' if note else '') + '</dd>')
    body.append('</dl>')
    body.append(_a(f'https://yandex.ru/maps/?ll={site["mapPoint"]}&z=15',
                   'Открыть в Яндекс Картах', False))
    body.append('<section>' + _tag('h2', content.get('title')) + '<p>' +
                _text(content.get('beforePhone')) + ' ' + _text(site.get('phone')) + ' ' +
                _text(content.get('beforeEmail')) + ' ' + _text(site.get('email')) + '. ' +
                _text(content.get('afterEmail')) + '</p></section>')
    return ''.join(body)


def _render_privacy(database: sqlite3.Connection, explicit: bool) -> str:
    body = '<h1>Политика обработки персональных данных</h1>' + ''.join('<section>' + _tag('h2', f'{index + 1}. {item["content"].get("title", "")}') + _tag('p', item['content'].get('text')) + '</section>' for index, item in enumerate(_sections(database, 'privacy-policy')))
    document = database.execute('SELECT slug FROM documents WHERE title = ?', ('Политика обработки персональных данных',)).fetchone()
    if document:
        body += _a('/documents/' + document['slug'], 'Политика в PDF', explicit)
    return body


def public_metadata(
        database: sqlite3.Connection,
        page: Optional[Page],
        path: str,
        site: Optional[dict[str, Any]] = None,
) -> tuple[str, str]:
    site = site or _site(database)
    if page is None:
        return 'Страница не найдена', 'Материал удалён или адрес введён неверно.'
    title = page.title
    description = site.get('tagline', '')
    slug = path.rstrip('/').rsplit('/', 1)[-1]
    if page.component == 'Home':
        hero = next((item['content'] for item in _sections(database, 'home') if item['key'] == 'hero'), {})
        description = hero.get('lead') or description
    elif page.component == 'Course':
        course = database.execute('SELECT id, title, short, intro FROM courses WHERE slug = ?', (slug,)).fetchone()
        if course:
            title = _unique_record_title(database, 'courses', course)
            description = f'{title}. {course["short"] or course["intro"] or "Обучение в центре ОСВОД 24 в Красноярске."}'
    elif page.component == 'Document':
        document = database.execute('SELECT id, title FROM documents WHERE slug = ?', (slug,)).fetchone()
        if document:
            title = _unique_record_title(database, 'documents', document)
            description = f'{title}. Документы учебного центра ОСВОД 24.'
    elif page.component == 'Sveden':
        description = f'{title}. Официальные сведения об образовательной организации ОСВОД 24.'
    elif page.component == 'Contacts':
        content = next((item['content'] for item in _sections(database, 'contacts') if item['key'] == 'intro'), {})
        description = f'{content.get("title", "Контакты")}. {site.get("phone", "")}. {site.get("address", "")}'
    elif page.component == 'PrivacyPolicy':
        description = 'Порядок обработки персональных данных посетителей сайта ОСВОД 24.'
    elif page.component == 'Courses':
        description = 'Программы обучения судоводителей и специалистов речного флота в Красноярске.'
    elif page.component == 'Documents':
        description = 'Официальные документы учебного центра ОСВОД 24.'
    return title, ' '.join(str(description).split())[:160]


def render_public_html(
        database: sqlite3.Connection,
        page: Optional[Page],
        path: str,
        explicit: bool = False,
        query: Optional[dict[str, str]] = None,
) -> HTMLResponse:
    site = _site(database)
    title, description = public_metadata(database, page, path, site)
    status_code = 200
    body = ''
    component = page.component if page else None
    slug = path.rstrip('/').rsplit('/', 1)[-1]
    if component == 'Home':
        body = _render_home(database, site, explicit)
    elif component == 'Courses':
        query = query or {}
        body = _render_courses(database, explicit, query.get('cat', ''))
    elif component == 'Course':
        result = _render_course(database, slug, explicit)
        if result:
            _, body = result
    elif component == 'Documents':
        body = _render_documents(database, explicit)
    elif component == 'Document':
        result = _render_document(database, slug, explicit)
        if result:
            _, body = result
    elif component == 'Sveden':
        title, body = _render_sveden(database, slug if path != '/sveden' else None, site, explicit)
    elif component == 'Contacts':
        body = _render_contacts(database, site)
    elif component == 'PrivacyPolicy':
        body = _render_privacy(database, explicit)
    if not body:
        title, description = public_metadata(database, None, path, site)
        body, status_code = '<h1>Страница не найдена</h1><p>Материал удалён или адрес введён неверно.</p>', 404
    brand = site.get('brand', 'ОСВОД 24')
    navigation = ' / '.join(_a(target, label, explicit) for target, label in [('/', 'Главная'), ('/courses', 'Обучение'), ('/documents', 'Документы'), ('/sveden', 'Сведения об ОО'), ('/contacts', 'Контакты')])
    canonical = PUBLIC_BASE_URL + path
    robots = '<meta name="robots" content="noindex,follow">' if explicit else ''
    organization_scope = ' itemscope itemtype="https://schema.org/EducationalOrganization"' if component == 'Sveden' else ''
    document = (
        '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<title>' + _text(title + ' / ' + brand) + '</title>'
        + '<meta name="description" content="' + _text(description) + '">'
        + '<link rel="canonical" href="' + _text(canonical) + '">' + robots
        + '</head><body><header><p>' + _text(brand) + '</p><nav>' + navigation + '</nav></header>'
        + '<main' + organization_scope + '>' + body + '</main>'
        + '<footer><p>' + _text(site.get('fullName')) + '</p><p>' + _text(site.get('phone')) + ' / ' + _text(site.get('email')) + '</p></footer>'
        + '</body></html>'
    )
    return HTMLResponse(document, status_code=status_code, headers={'Cache-Control': 'no-cache'})
