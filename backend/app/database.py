import sqlite3
import time
import json
from collections.abc import Iterator
from contextlib import closing
from hashlib import sha256
from pathlib import Path
from typing import Optional

from .content_structure import DEFAULT_SITE_FIELDS, INTERFACE
from .slugs import unique_slug

from .settings import (
    DATABASE_PATH,
    DEMO_DATA,
    MEDIA_DIR,
)

SCHEMA: str = '''
CREATE TABLE IF NOT EXISTS users(
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS course_categories (
    code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    hint TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_custom INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    category_code TEXT NOT NULL REFERENCES course_categories(code),
    short TEXT NOT NULL DEFAULT '',
    intro TEXT NOT NULL DEFAULT '',
    duration TEXT NOT NULL DEFAULT '',
    format TEXT NOT NULL DEFAULT '',
    price INTEGER,
    price_company INTEGER,
    practice INTEGER,
    photo TEXT NOT NULL DEFAULT '',
    popular INTEGER NOT NULL DEFAULT 0,
    lists_json TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category_code TEXT NOT NULL,
    published_at TEXT NOT NULL DEFAULT '',
    text_content TEXT NOT NULL DEFAULT '',
    file_path TEXT,
    pages INTEGER,
    size_bytes INTEGER,
    signed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS document_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    file_path TEXT NOT NULL UNIQUE,
    uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE TABLE IF NOT EXISTS course_documents (
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (course_id, document_id)
);
CREATE TABLE IF NOT EXISTS sveden_sections (
    code TEXT PRIMARY KEY,
    blocks_json TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS page_sections (
    page_key TEXT NOT NULL,
    section_key TEXT NOT NULL,
    content_json TEXT NOT NULL DEFAULT '{}',
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (page_key, section_key)
);
CREATE TABLE IF NOT EXISTS faq_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    consent INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE TABLE IF NOT EXISTS altcha_challenges (
    nonce TEXT PRIMARY KEY,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS lead_rate_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_hash TEXT NOT NULL,
    kind TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_courses_category ON courses(category_code, sort_order);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category_code, published_at);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at);
CREATE INDEX IF NOT EXISTS idx_lead_rate_events ON lead_rate_events(ip_hash, kind, created_at);
'''

_SEED_PATH: Path = Path(__file__).with_name('seed_data.json')
_TEST_FILE: Path = MEDIA_DIR / 'documents' / 'test-document.pdf'
_TEST_DOCUMENT_TEXT = (
    'ОСВОД 24\nТестовый документ\n\n'
    'Этот файл используется только для проверки загрузки и просмотра PDF. '
    'Он не содержит действующих сведений об организации.\n\n'
    'Демонстрационный материал (тест)'
)
_OLD_BUDGET_PLACEHOLDER = 'План финансово-хозяйственной деятельности будет загружен администратором.'

# Отпечатки исходных значений для переноса баз, созданных до поля is_custom.
_LEGACY_DIRECTION_DEFAULTS = {
    'gims': 'c64af902c68f86dae18e4b02f0fa9ebff4cf123b114f01b0a8df9e5533739c68',
    'river': '6910b15776c07f75e85f57aabb1feca606852e92002d024362ebf59ab2abfb3b',
    'special': '022dd26aaabe3ca445aedf6cb535f6faa3e4d1b4b8867a682fdd9873709a9029',
}


def _sync_course_categories(connection: sqlite3.Connection) -> None:
    columns = {row['name'] for row in connection.execute('PRAGMA table_info(course_categories)')}
    if 'is_custom' not in columns:
        connection.execute('ALTER TABLE course_categories ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0')
        for row in connection.execute('SELECT code, title, hint, sort_order FROM course_categories').fetchall():
            fingerprint = sha256('\0'.join((row['title'], row['hint'], str(row['sort_order']))).encode()).hexdigest()
            if fingerprint != _LEGACY_DIRECTION_DEFAULTS.get(row['code']):
                connection.execute('UPDATE course_categories SET is_custom = 1 WHERE code = ?', (row['code'],))
    connection.executemany(
        '''INSERT INTO course_categories (code, title, hint, sort_order) VALUES (?, ?, ?, ?)
           ON CONFLICT(code) DO UPDATE SET title=excluded.title, hint=excluded.hint, sort_order=excluded.sort_order
           WHERE course_categories.is_custom = 0''',
        ((item['code'], item['title'], item['hint'], index) for index, item in enumerate(INTERFACE['directions'])),
    )


def _seed_page_sections(connection: sqlite3.Connection, seed: dict) -> None:
    for page_key, sections in seed.get('pageSections', {}).items():
        for section in sections:
            connection.execute(
                '''INSERT OR IGNORE INTO page_sections
                   (page_key, section_key, content_json, sort_order)
                   VALUES (?, ?, ?, ?)''',
                (
                    page_key, section['key'],
                    json.dumps(section['content'], ensure_ascii=False),
                    section['sort_order'],
                ),
            )


def _fill_initial_sveden_gaps(connection: sqlite3.Connection, seed: dict) -> None:
    for code in ('vacant', 'inter', 'budget'):
        row = connection.execute(
            'SELECT blocks_json FROM sveden_sections WHERE code = ?', (code,),
        ).fetchone()
        if row is None:
            continue
        existing = json.loads(row['blocks_json'])
        if existing != [] and not (
            code == 'budget'
            and existing == [{'type': 'text', 'text': _OLD_BUDGET_PLACEHOLDER}]
        ):
            continue
        connection.execute(
            'UPDATE sveden_sections SET blocks_json = ? WHERE code = ?',
            (json.dumps(seed['sveden'][code], ensure_ascii=False), code),
        )


def _expand_home_sections(connection: sqlite3.Connection, seed: dict) -> None:
    original_order = {
        'hero': 0, 'facts': 1, 'directions': 2,
        'tagline': 3, 'steps': 4, 'cta': 5,
    }
    existing_order = {
        row['section_key']: row['sort_order']
        for row in connection.execute(
            "SELECT section_key, sort_order FROM page_sections WHERE page_key = 'home'"
        )
    }
    use_default_order = existing_order == original_order

    _seed_page_sections(connection, seed)
    for section in seed['pageSections']['home']:
        row = connection.execute(
            "SELECT content_json FROM page_sections WHERE page_key = 'home' AND section_key = ?",
            (section['key'],),
        ).fetchone()
        if row is None:
            continue
        current = json.loads(row['content_json'])
        content = {**section['content'], **current}
        if content != current:
            connection.execute(
                "UPDATE page_sections SET content_json = ? WHERE page_key = 'home' AND section_key = ?",
                (json.dumps(content, ensure_ascii=False), section['key']),
            )
        if use_default_order:
            connection.execute(
                "UPDATE page_sections SET sort_order = ? WHERE page_key = 'home' AND section_key = ?",
                (section['sort_order'], section['key']),
            )


def _seed_database(connection: sqlite3.Connection) -> None:
    if not DEMO_DATA:
        connection.executemany(
            'INSERT OR IGNORE INTO site_settings (key, value_json) VALUES (?, ?)',
            ((key, json.dumps(value, ensure_ascii=False)) for key, value in DEFAULT_SITE_FIELDS.items()),
        )
        return

    version_row: Optional[sqlite3.Row] = connection.execute(
        "SELECT value FROM app_meta WHERE key = 'seed_version'"
    ).fetchone()
    if version_row and int(version_row['value']) >= 9:
        return

    seed: dict = json.loads(_SEED_PATH.read_text(encoding='utf-8'))

    if version_row:
        connection.execute(
            'INSERT OR IGNORE INTO site_settings (key, value_json) VALUES (?, ?)',
            ('max', json.dumps(seed['org']['max'], ensure_ascii=False)),
        )
        if int(version_row['value']) < 2:
            _seed_page_sections(connection, seed)
        if not _TEST_FILE.is_file():
            raise FileNotFoundError(f'Тестовый PDF не найден: {_TEST_FILE}')
        for index, document in enumerate(seed['documents'], start=1):
            connection.execute(
                '''UPDATE documents SET file_path = ?, pages = 1,
                   size_bytes = ?, signed = 0
                   WHERE id = ? AND title = ? AND file_path IS NULL''',
                ('documents/test-document.pdf', _TEST_FILE.stat().st_size,
                 index, document['title']),
            )
        connection.execute(
            "UPDATE documents SET signed = 0 WHERE file_path = 'documents/test-document.pdf'"
        )
        connection.execute(
            "UPDATE documents SET text_content = ? WHERE file_path = 'documents/test-document.pdf' AND text_content = ''",
            (_TEST_DOCUMENT_TEXT,),
        )
        _fill_initial_sveden_gaps(connection, seed)
        _expand_home_sections(connection, seed)
        _seed_page_sections(connection, seed)
        connection.execute("UPDATE app_meta SET value = '9' WHERE key = 'seed_version'")
        return

    for key, value in seed['org'].items():
        connection.execute(
            '''INSERT INTO site_settings (key, value_json) VALUES (?, ?)
               ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json''',
            (key, json.dumps(value, ensure_ascii=False)),
        )

    for index, category in enumerate(seed['categories']):
        connection.execute(
            'INSERT OR IGNORE INTO course_categories (code, title, hint, sort_order) VALUES (?, ?, ?, ?)',
            (category['id'], category['title'], category['hint'], index),
        )

    if not _TEST_FILE.is_file():
        raise FileNotFoundError(f'Тестовый PDF не найден: {_TEST_FILE}')

    document_ids: dict[int, int] = {}
    for document in seed['documents']:
        cursor: sqlite3.Cursor = connection.execute(
            '''INSERT INTO documents
               (slug, title, category_code, published_at, text_content, file_path, pages, size_bytes, signed)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (
                unique_slug(connection, 'documents', document['title']),
                document['title'], document['category'], document['date'], _TEST_DOCUMENT_TEXT,
                'documents/test-document.pdf', 1, _TEST_FILE.stat().st_size,
                0,
            ),
        )
        document_ids[document['id']] = cursor.lastrowid

    for index, course in enumerate(seed['courses']):
        cursor = connection.execute(
            '''INSERT INTO courses
               (slug, title, subtitle, category_code, short, intro, duration,
                format, price, price_company, practice, photo, popular, lists_json, sort_order)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (
                unique_slug(connection, 'courses', course['title']),
                course['title'], course.get('subtitle', ''), course['category'],
                course.get('short', ''), course.get('intro', ''),
                course.get('duration', ''), course.get('format', ''),
                course.get('price'), course.get('priceCompany'),
                course.get('practice'), course.get('photo', ''),
                int(course.get('popular', False)),
                json.dumps(course.get('lists', []), ensure_ascii=False), index,
            ),
        )
        for order, old_id in enumerate(course.get('docIds', [])):
            if old_id in document_ids:
                connection.execute(
                    'INSERT INTO course_documents (course_id, document_id, sort_order) VALUES (?, ?, ?)',
                    (cursor.lastrowid, document_ids[old_id], order),
                )

    for section_code, blocks in seed['sveden'].items():
        for block in blocks:
            if block['type'] == 'documents':
                block['ids'] = [document_ids[doc_id] for doc_id in block['ids'] if doc_id in document_ids]
        connection.execute(
            'INSERT INTO sveden_sections (code, blocks_json) VALUES (?, ?)',
            (section_code, json.dumps(blocks, ensure_ascii=False)),
        )

    for index, item in enumerate(seed['faq']):
        connection.execute(
            'INSERT INTO faq_items (question, answer, sort_order) VALUES (?, ?, ?)',
            (item['q'], item['a'], index),
        )

    _seed_page_sections(connection, seed)

    connection.execute(
        "INSERT INTO app_meta (key, value) VALUES ('seed_version', '9')"
    )


def connect() -> sqlite3.Connection:
    connection: sqlite3.Connection = sqlite3.connect(
        database=DATABASE_PATH,
        check_same_thread=False,
        timeout=10,
    )

    connection.row_factory = sqlite3.Row
    connection.execute('PRAGMA foreign_keys = ON')

    return connection


def init_database(
        attempts: int = 50,
        delay: float = 0.1,
) -> None:
    DATABASE_PATH.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    for attempt in range(attempts):
        try:
            with closing(connect()) as connection:
                if connection.execute('PRAGMA journal_mode').fetchone()[0].lower() != 'wal':
                    connection.execute('PRAGMA journal_mode = WAL')

                connection.executescript(SCHEMA)
                _sync_course_categories(connection)
                document_columns = {row['name'] for row in connection.execute('PRAGMA table_info(documents)')}
                if 'text_content' not in document_columns:
                    connection.execute("ALTER TABLE documents ADD COLUMN text_content TEXT NOT NULL DEFAULT ''")
                _seed_database(connection)
                connection.commit()

            return
        except sqlite3.OperationalError as exception:
            if (
                    'locked' not in str(exception)
                    or attempt == attempts - 1
            ):
                raise

            time.sleep(delay)


def get_database() -> Iterator[sqlite3.Connection]:
    connection: sqlite3.Connection = connect()

    try:
        yield connection
    finally:
        connection.close()
