import re
import sqlite3

_TRANSLIT: dict[str, str] = dict(zip(
    'абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
    ('a', 'b', 'v', 'g', 'd', 'e', 'yo', 'zh', 'z', 'i', 'y', 'k', 'l', 'm',
     'n', 'o', 'p', 'r', 's', 't', 'u', 'f', 'kh', 'ts', 'ch', 'sh', 'shch',
     '', 'y', '', 'e', 'yu', 'ya'),
))


def slugify(title: str) -> str:
    latin: str = ''.join(_TRANSLIT.get(char, char) for char in title.lower())
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', latin)).strip('-') or 'item'


def unique_slug(
        connection: sqlite3.Connection,
        table: str,
        title: str,
) -> str:
    if table not in {'courses', 'documents'}:
        raise ValueError('Недопустимая таблица для URL')

    base: str = slugify(title)
    slug: str = base
    suffix: int = 2

    while connection.execute(
            f'SELECT 1 FROM {table} WHERE slug = ?',
            (slug,),
    ).fetchone():
        slug = f'{base}-{suffix}'
        suffix += 1

    return slug
