import json
import sqlite3
import secrets
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..content_structure import (
    DOCUMENT_CATEGORIES, PAGE_SECTIONS, SITE_FIELDS, SVEDEN_TEMPLATES, clean_punctuation, clean_text_fields, course_lists,
    project_sveden, read_home_image, read_page_sections, read_privacy_texts, read_site, read_sveden,
)
from ..database import get_database
from ..dependencies import get_current_user, simulated_latency
from ..slugs import unique_slug
from ..settings import MEDIA_DIR

public_router: APIRouter = APIRouter(dependencies=[Depends(simulated_latency)])
admin_router: APIRouter = APIRouter(dependencies=[Depends(get_current_user)])

IMAGE_TYPES: dict[str, tuple[bytes, str]] = {
    'image/png': (b'\x89PNG\r\n\x1a\n', '.png'),
    'image/jpeg': (b'\xff\xd8\xff', '.jpg'),
    'image/webp': (b'RIFF', '.webp'),
}


class CoursePayload(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    subtitle: str = ''
    category_code: str
    short: str = ''
    intro: str = ''
    duration: str = ''
    format: str = ''
    price: Optional[int] = Field(default=None, ge=0)
    price_company: Optional[int] = Field(default=None, ge=0)
    practice: Optional[int] = Field(default=None, ge=0)
    photo: str = ''
    popular: bool = False
    lists: list[dict[str, Any]] = Field(default_factory=list)
    document_ids: list[int] = Field(default_factory=list)
    sort_order: int = 0

    @field_validator('lists')
    @classmethod
    def fixed_lists(cls, value: list[dict[str, Any]]) -> list[dict[str, Any]]:
        normalized = course_lists(value)
        if len(value) != len(normalized) or any(item not in normalized for item in value):
            raise ValueError('Используйте только предусмотренные списки программы')
        return clean_text_fields(normalized)


class DocumentPayload(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    category_code: str
    published_at: str = ''
    text_content: str = ''
    signed: bool = False


class SettingPayload(BaseModel):
    value: Any


class BlocksPayload(BaseModel):
    blocks: list[dict[str, Any]]


class CategoryPayload(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    hint: str = ''
    sort_order: int = 0


class FaqPayload(BaseModel):
    question: str = Field(min_length=1)
    answer: str = Field(min_length=1)
    sort_order: int = 0


class HomeImagePayload(BaseModel):
    model_config = ConfigDict(extra='forbid')
    image: str


def _not_found(label: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f'{label} не найден')


def _document(row: sqlite3.Row) -> dict[str, Any]:
    data: dict[str, Any] = dict(row)
    data['url'] = f"/media/{row['file_path']}" if row['file_path'] else None
    data['signed'] = bool(row['signed'])
    return data


def _course(connection: sqlite3.Connection, row: sqlite3.Row) -> dict[str, Any]:
    data: dict[str, Any] = dict(row)
    data['popular'] = bool(row['popular'])
    data['lists'] = clean_text_fields(course_lists(json.loads(row['lists_json'])))
    del data['lists_json']
    data['documents'] = [
        _document(document)
        for document in connection.execute(
            '''SELECT d.* FROM documents d
               JOIN course_documents cd ON cd.document_id = d.id
               WHERE cd.course_id = ? ORDER BY cd.sort_order''',
            (row['id'],),
        )
    ]
    return data


@public_router.get('/site')
def site(database: sqlite3.Connection = Depends(get_database)) -> dict[str, Any]:
    return read_site(database)


@public_router.get('/categories')
def categories(database: sqlite3.Connection = Depends(get_database)) -> list[dict[str, Any]]:
    return [dict(row) for row in database.execute(
        'SELECT code, title, hint, sort_order FROM course_categories ORDER BY sort_order, code'
    )]


@public_router.get('/category-overrides')
def category_overrides(database: sqlite3.Connection = Depends(get_database)) -> list[dict[str, Any]]:
    return [dict(row) for row in database.execute(
        'SELECT code, title, hint, sort_order FROM course_categories WHERE is_custom = 1 ORDER BY sort_order, code'
    )]


@public_router.get('/home-image')
def home_image(database: sqlite3.Connection = Depends(get_database)) -> dict[str, str | None]:
    return {'image': read_home_image(database)}


@public_router.get('/privacy-texts')
def privacy_texts(database: sqlite3.Connection = Depends(get_database)) -> dict[str, str]:
    return read_privacy_texts(database)


@public_router.get('/courses')
def courses(database: sqlite3.Connection = Depends(get_database)) -> list[dict[str, Any]]:
    return [_course(database, row) for row in database.execute(
        'SELECT * FROM courses ORDER BY sort_order, id'
    ).fetchall()]


@public_router.get('/courses/{slug}')
def course(slug: str, database: sqlite3.Connection = Depends(get_database)) -> dict[str, Any]:
    row: Optional[sqlite3.Row] = database.execute(
        'SELECT * FROM courses WHERE slug = ?', (slug,),
    ).fetchone()
    if row is None:
        raise _not_found('Программа')
    return _course(database, row)


@public_router.get('/document-categories')
def document_categories() -> list[dict[str, str]]:
    return [{'code': code, 'title': title} for code, title in DOCUMENT_CATEGORIES]


@public_router.get('/documents')
def documents(database: sqlite3.Connection = Depends(get_database)) -> list[dict[str, Any]]:
    return [_document(row) for row in database.execute(
        'SELECT * FROM documents ORDER BY published_at DESC, id DESC'
    )]


@public_router.get('/documents/{slug}')
def document(slug: str, database: sqlite3.Connection = Depends(get_database)) -> dict[str, Any]:
    row: Optional[sqlite3.Row] = database.execute(
        'SELECT * FROM documents WHERE slug = ?', (slug,),
    ).fetchone()
    if row is None:
        raise _not_found('Документ')
    return _document(row)


@public_router.get('/sveden/{code}')
def sveden(code: str, database: sqlite3.Connection = Depends(get_database)) -> dict[str, Any]:
    if code not in SVEDEN_TEMPLATES:
        raise _not_found('Раздел')
    return {'code': code, 'blocks': read_sveden(database, code)}


@public_router.get('/faq')
def faq(database: sqlite3.Connection = Depends(get_database)) -> list[dict[str, Any]]:
    return [dict(row) for row in database.execute(
        'SELECT * FROM faq_items ORDER BY sort_order, id'
    )]


@public_router.get('/pages/{page_key}')
def page_sections(
        page_key: str,
        database: sqlite3.Connection = Depends(get_database),
) -> list[dict[str, Any]]:
    return read_page_sections(database, page_key)


def _validate_course_refs(database: sqlite3.Connection, payload: CoursePayload) -> None:
    if not database.execute(
            'SELECT 1 FROM course_categories WHERE code = ?',
            (payload.category_code,),
    ).fetchone():
        raise HTTPException(status_code=422, detail='Неизвестная категория программы')

    for document_id in set(payload.document_ids):
        if not database.execute(
                'SELECT 1 FROM documents WHERE id = ?', (document_id,),
        ).fetchone():
            raise HTTPException(status_code=422, detail=f'Документ {document_id} не найден')


def _save_course_documents(
        database: sqlite3.Connection,
        course_id: int,
        document_ids: list[int],
) -> None:
    database.execute('DELETE FROM course_documents WHERE course_id = ?', (course_id,))
    for index, document_id in enumerate(dict.fromkeys(document_ids)):
        database.execute(
            'INSERT INTO course_documents (course_id, document_id, sort_order) VALUES (?, ?, ?)',
            (course_id, document_id, index),
        )


@admin_router.post('/courses', status_code=status.HTTP_201_CREATED)
def create_course(
        payload: CoursePayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    _validate_course_refs(database, payload)
    with database:
        cursor: sqlite3.Cursor = database.execute(
            '''INSERT INTO courses
               (slug, title, subtitle, category_code, short, intro, duration, format,
                price, price_company, practice, photo, popular, lists_json, sort_order)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (
                unique_slug(database, 'courses', payload.title),
                payload.title, payload.subtitle, payload.category_code,
                payload.short, payload.intro, payload.duration, payload.format,
                payload.price, payload.price_company, payload.practice, payload.photo,
                int(payload.popular), json.dumps(payload.lists, ensure_ascii=False),
                payload.sort_order,
            ),
        )
        _save_course_documents(database, cursor.lastrowid, payload.document_ids)
    return course(database.execute('SELECT slug FROM courses WHERE id = ?', (cursor.lastrowid,)).fetchone()[0], database)


@admin_router.put('/courses/{slug}')
def update_course(
        slug: str,
        payload: CoursePayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    row = database.execute('SELECT id FROM courses WHERE slug = ?', (slug,)).fetchone()
    if row is None:
        raise _not_found('Программа')
    _validate_course_refs(database, payload)
    with database:
        database.execute(
            '''UPDATE courses SET title=?, subtitle=?, category_code=?, short=?, intro=?,
               duration=?, format=?, price=?, price_company=?, practice=?, photo=?,
               popular=?, lists_json=?, sort_order=? WHERE id=?''',
            (
                payload.title, payload.subtitle, payload.category_code, payload.short,
                payload.intro, payload.duration, payload.format, payload.price,
                payload.price_company, payload.practice, payload.photo,
                int(payload.popular), json.dumps(payload.lists, ensure_ascii=False),
                payload.sort_order, row['id'],
            ),
        )
        _save_course_documents(database, row['id'], payload.document_ids)
    return course(slug, database)


@admin_router.delete('/courses/{slug}', status_code=status.HTTP_204_NO_CONTENT)
def delete_course(slug: str, database: sqlite3.Connection = Depends(get_database)) -> None:
    with database:
        cursor = database.execute('DELETE FROM courses WHERE slug = ?', (slug,))
    if cursor.rowcount == 0:
        raise _not_found('Программа')


def _validate_document_category(code: str) -> None:
    if code not in {item[0] for item in DOCUMENT_CATEGORIES}:
        raise HTTPException(status_code=422, detail='Неизвестная категория документа')


@admin_router.post('/documents', status_code=status.HTTP_201_CREATED)
def create_document(
        payload: DocumentPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    _validate_document_category(payload.category_code)
    with database:
        cursor = database.execute(
            '''INSERT INTO documents (slug, title, category_code, published_at, text_content, signed)
               VALUES (?, ?, ?, ?, ?, ?)''',
            (
                unique_slug(database, 'documents', payload.title), payload.title,
                payload.category_code, payload.published_at, payload.text_content, int(payload.signed),
            ),
        )
    return _document(database.execute('SELECT * FROM documents WHERE id = ?', (cursor.lastrowid,)).fetchone())


@admin_router.put('/documents/{slug}')
def update_document(
        slug: str,
        payload: DocumentPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    _validate_document_category(payload.category_code)
    with database:
        cursor = database.execute(
            '''UPDATE documents SET title=?, category_code=?, published_at=?, text_content=?, signed=?
               WHERE slug=?''',
            (payload.title, payload.category_code, payload.published_at, payload.text_content, int(payload.signed), slug),
        )
    if cursor.rowcount == 0:
        raise _not_found('Документ')
    return document(slug, database)


@admin_router.delete('/documents/{slug}', status_code=status.HTTP_204_NO_CONTENT)
def delete_document(slug: str, database: sqlite3.Connection = Depends(get_database)) -> None:
    row = database.execute('SELECT id FROM documents WHERE slug = ?', (slug,)).fetchone()
    if row is None:
        raise _not_found('Документ')

    with database:
        for section in database.execute('SELECT code, blocks_json FROM sveden_sections').fetchall():
            blocks = json.loads(section['blocks_json'])
            for block in blocks:
                if block.get('type') == 'documents':
                    block['ids'] = [item for item in block.get('ids', []) if item != row['id']]
            database.execute(
                'UPDATE sveden_sections SET blocks_json = ? WHERE code = ?',
                (json.dumps(blocks, ensure_ascii=False), section['code']),
            )
        database.execute(
            "UPDATE site_settings SET value_json = json_set(value_json, '$.docId', NULL) "
            "WHERE key = 'license' AND json_extract(value_json, '$.docId') = ?",
            (row['id'],),
        )
        database.execute('DELETE FROM documents WHERE id = ?', (row['id'],))


@admin_router.put('/documents/{slug}/file')
async def upload_document_file(
        slug: str,
        request: Request,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    row = database.execute('SELECT id FROM documents WHERE slug = ?', (slug,)).fetchone()
    if row is None:
        raise _not_found('Документ')
    if request.headers.get('content-type', '').split(';')[0] != 'application/pdf':
        raise HTTPException(status_code=415, detail='Нужен файл PDF')

    limit: int = 20 * 1024 * 1024
    data: bytearray = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > limit:
            raise HTTPException(status_code=413, detail='PDF больше 20 МБ')
    if not data.startswith(b'%PDF-'):
        raise HTTPException(status_code=422, detail='Файл не похож на PDF')

    relative: str = f'documents/{secrets.token_hex(16)}.pdf'
    target: Path = MEDIA_DIR / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    try:
        with database:
            database.execute(
                'UPDATE documents SET file_path = ?, pages = NULL, size_bytes = ? WHERE id = ?',
                (relative, len(data), row['id']),
            )
            database.execute(
                'INSERT INTO document_files (document_id, file_path) VALUES (?, ?)',
                (row['id'], relative),
            )
    except Exception:
        target.unlink(missing_ok=True)
        raise
    return document(slug, database)


@admin_router.post('/images', status_code=status.HTTP_201_CREATED)
async def upload_image(request: Request) -> dict[str, str]:
    content_type: str = request.headers.get('content-type', '').split(';')[0]
    if content_type not in IMAGE_TYPES:
        raise HTTPException(status_code=415, detail='Допустимы PNG, JPEG и WebP')

    data: bytearray = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail='Изображение больше 10 МБ')

    signature, extension = IMAGE_TYPES[content_type]
    valid: bool = data.startswith(signature)
    if content_type == 'image/webp':
        valid = valid and len(data) >= 12 and data[8:12] == b'WEBP'
    if not valid:
        raise HTTPException(status_code=422, detail='Файл не соответствует типу изображения')

    relative: str = f'images/{secrets.token_hex(16)}{extension}'
    target: Path = MEDIA_DIR / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return {'url': f'/media/{relative}'}


@admin_router.put('/site/{key}')
def update_setting(
        key: str,
        payload: SettingPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    update_site({key: payload.value}, database)
    return {'key': key, 'value': read_site(database)[key]}


@admin_router.put('/site')
def update_site(values: dict[str, Any], database: sqlite3.Connection = Depends(get_database)) -> dict[str, Any]:
    clean_values = {}
    for key, value in values.items():
        if key not in SITE_FIELDS:
            raise _not_found('Поле организации')
        if key in {'emails', 'founders'} and isinstance(value, list) and all(isinstance(item, str) for item in value):
            clean_values[key] = [clean_punctuation(item.strip()) for item in value if item.strip()]
        elif key == 'license' and isinstance(value, dict) and set(value) == {'number', 'issuer', 'docId'}:
            doc_id = value['docId']
            if not all(isinstance(value[field], str) for field in ('number', 'issuer')):
                raise HTTPException(status_code=422, detail='Укажите номер лицензии и кем она выдана')
            if doc_id is not None and (type(doc_id) is not int or not database.execute(
                    "SELECT 1 FROM documents WHERE id = ? AND category_code = 'license'", (doc_id,),
            ).fetchone()):
                raise HTTPException(status_code=422, detail='Выберите документ из раздела «Лицензия»')
            clean_values[key] = {**value, 'number': clean_punctuation(value['number']), 'issuer': clean_punctuation(value['issuer'])}
        elif key not in {'emails', 'founders', 'license'} and isinstance(value, str):
            if key == 'vk' and value:
                try:
                    url = urlsplit(value)
                    if url.scheme not in {'https', 'http'} or not url.netloc:
                        raise ValueError
                except ValueError:
                    raise HTTPException(status_code=422, detail='Укажите полный адрес группы ВКонтакте')
            clean_values[key] = clean_punctuation(value.strip())
        else:
            raise HTTPException(status_code=422, detail='Проверьте формат данных организации')
    with database:
        database.executemany(
            '''INSERT INTO site_settings (key, value_json) VALUES (?, ?)
               ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json''',
            ((key, json.dumps(value, ensure_ascii=False)) for key, value in clean_values.items()),
        )
    return read_site(database)


@admin_router.put('/categories/{code}')
def update_category(
        code: str,
        payload: CategoryPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    with database:
        cursor = database.execute(
            'UPDATE course_categories SET title=?, hint=?, sort_order=?, is_custom=1 WHERE code=?',
            (payload.title, payload.hint, payload.sort_order, code),
        )
    if cursor.rowcount == 0:
        raise _not_found('Категория')
    return dict(database.execute(
        'SELECT code, title, hint, sort_order FROM course_categories WHERE code = ?', (code,),
    ).fetchone())


@admin_router.post('/faq', status_code=status.HTTP_201_CREATED)
def create_faq(
        payload: FaqPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    with database:
        cursor = database.execute(
            'INSERT INTO faq_items (question, answer, sort_order) VALUES (?, ?, ?)',
            (payload.question, payload.answer, payload.sort_order),
        )
    return dict(database.execute('SELECT * FROM faq_items WHERE id = ?', (cursor.lastrowid,)).fetchone())


@admin_router.put('/faq/{item_id}')
def update_faq(
        item_id: int,
        payload: FaqPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    with database:
        cursor = database.execute(
            'UPDATE faq_items SET question=?, answer=?, sort_order=? WHERE id=?',
            (payload.question, payload.answer, payload.sort_order, item_id),
        )
    if cursor.rowcount == 0:
        raise _not_found('Вопрос')
    return dict(database.execute('SELECT * FROM faq_items WHERE id = ?', (item_id,)).fetchone())


@admin_router.delete('/faq/{item_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_faq(item_id: int, database: sqlite3.Connection = Depends(get_database)) -> None:
    with database:
        cursor = database.execute('DELETE FROM faq_items WHERE id = ?', (item_id,))
    if cursor.rowcount == 0:
        raise _not_found('Вопрос')


@admin_router.put('/home/image')
def update_home_image(
        payload: HomeImagePayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    image = payload.image
    if image and not (
        image.startswith('/media/images/')
        and Path(image).parent.as_posix() == '/media/images'
        and (MEDIA_DIR / 'images' / Path(image).name).is_file()
    ):
        raise HTTPException(status_code=422, detail='Сначала загрузите изображение')
    with database:
        database.execute(
            '''INSERT INTO page_sections (page_key, section_key, content_json, sort_order)
               VALUES ('home', 'hero', ?, 0)
               ON CONFLICT(page_key, section_key) DO UPDATE SET
               content_json=json_set(content_json, '$.image', ?)''',
            (json.dumps({'image': image}, ensure_ascii=False), image),
        )
    return {'image': image}


@admin_router.put('/pages/privacy-policy')
def update_privacy_policy(
        texts: dict[str, str],
        database: sqlite3.Connection = Depends(get_database),
) -> list[dict[str, Any]]:
    sections = PAGE_SECTIONS['privacy-policy']
    if set(texts) != {section['key'] for section in sections} or any(not text.strip() for text in texts.values()):
        raise HTTPException(status_code=422, detail='Заполните текст каждого раздела политики')
    with database:
        database.executemany(
            '''INSERT INTO page_sections (page_key, section_key, content_json, sort_order)
               VALUES ('privacy-policy', ?, ?, ?)
               ON CONFLICT(page_key, section_key) DO UPDATE SET content_json=excluded.content_json''',
            ((section['key'], json.dumps({'text': clean_punctuation(texts[section['key']])}, ensure_ascii=False),
              section['sort_order']) for section in sections),
        )
    return read_page_sections(database, 'privacy-policy')


@admin_router.put('/sveden/{code}')
def update_sveden(
        code: str,
        payload: BlocksPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    if code not in SVEDEN_TEMPLATES:
        raise _not_found('Раздел')
    if code == 'common':
        raise HTTPException(status_code=422, detail='Основные сведения меняются в разделе «Контакты и организация»')
    if payload.blocks != project_sveden(code, payload.blocks):
        raise HTTPException(status_code=422, detail='Структура подраздела фиксирована')
    payload.blocks = clean_text_fields(payload.blocks)
    if code == 'struct':
        next(block for block in payload.blocks if block['type'] == 'list')['items'] = read_site(database).get('founders', [])
    for block in payload.blocks:
        if block.get('type') != 'documents':
            continue
        identifiers = block.get('ids', [])
        if not isinstance(identifiers, list) or any(
            not isinstance(identifier, int) or isinstance(identifier, bool)
            for identifier in identifiers
        ):
            raise HTTPException(status_code=422, detail='Неверные ссылки на документы')
        for identifier in set(identifiers):
            if database.execute(
                'SELECT 1 FROM documents WHERE id = ?', (identifier,),
            ).fetchone() is None:
                raise HTTPException(status_code=422, detail=f'Документ {identifier} не найден')
    with database:
        database.execute(
            '''INSERT INTO sveden_sections (code, blocks_json) VALUES (?, ?)
               ON CONFLICT(code) DO UPDATE SET blocks_json=excluded.blocks_json''',
            (code, json.dumps(payload.blocks, ensure_ascii=False)),
        )
    return {'code': code, 'blocks': payload.blocks}
