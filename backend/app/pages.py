import re
from re import Pattern
from typing import (
    Optional,
    Any,
)

from starlette.routing import compile_path

from .routes_config import (
    HOME_PATH,
    LOGIN_PATH,
    PAGES,
    SITE_NAME,
    Page,
)

_PARAM_RE: re.Pattern[str] = re.compile(r'\{(\w+)(?::\w+)?\}')
_RESERVED_PREFIXES: tuple[str, ...] = (
    '/api',
    '/assets',
    '/media',
    '/docs',
    '/redoc',
    '/openapi.json',
)


def _validate(pages: tuple[Page, ...]) -> None:
    seen: set[str] = set()

    for page in pages:
        if not page.path.startswith('/'):
            raise ValueError(f'Путь страницы должен начинаться с "/": {page.path!r}')

        if page.path in seen:
            raise ValueError(f'Страница объявлена дважды: {page.path!r}')

        if page.auth and page.guest_only:
            raise ValueError(f'auth и guest_only взаимоисключающие: {page.path!r}')

        if any(page.path == p or page.path.startswith(p + '/') for p in _RESERVED_PREFIXES):
            raise ValueError(f'Путь {page.path!r} пересекается с зарезервированным префиксом')

        seen.add(page.path)


_validate(PAGES)
_COMPILED: list[tuple[Page, Pattern[str]]] = [(page, compile_path(page.path)[0]) for page in PAGES]


def to_client_path(path: str) -> str:
    return _PARAM_RE.sub(r':\1', path)


def match_page(path: str) -> Optional[Page]:
    normalized = path.rstrip('/') or '/'

    page: Page
    regex: Pattern[str]
    for page, regex in _COMPILED:
        if regex.match(normalized):
            return page

    return None


def safe_next(value: Optional[str]) -> str:
    if (
            value
            and value.startswith('/')
            and not value.startswith('//')
            and '\\' not in value
    ):
        return value
    return HOME_PATH


CLIENT_CONFIG: dict[str, Any] = {
    'site_name': SITE_NAME,
    'home_path': HOME_PATH,
    'login_path': LOGIN_PATH,
    'routes': [
        {
            'path': to_client_path(p.path),
            'component': p.component,
            'title': p.title,
            'nav_title': p.nav_title or p.title,
            'nav': p.nav,
            'auth': p.auth,
            'guest_only': p.guest_only,
        }
        for p in PAGES
    ],
}
