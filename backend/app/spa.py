import html
import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from urllib.parse import quote
from typing import (
    Optional,
    Any,
)

from fastapi.staticfiles import StaticFiles
from starlette.responses import Response
from fastapi import (
    FastAPI,
    Request,
)
from fastapi.responses import (
    FileResponse,
    HTMLResponse,
    JSONResponse,
    RedirectResponse,
)

from .database import connect
from .bot_html import public_metadata, render_public_html
from .dependencies import load_user
from .settings import PUBLIC_BASE_URL, STATIC_DIR
from .pages import (
    CLIENT_CONFIG,
    match_page,
    safe_next,
)
from .routes_config import (
    LOGIN_PATH,
    SITE_NAME,
    Page,
)

INDEX_FILE: Path = STATIC_DIR / 'index.html'
_TITLE_RE: re.Pattern[str] = re.compile(
    pattern=r'<title>.*?</title>',
    flags=re.S | re.I,
)
_DESCRIPTION_RE: re.Pattern[str] = re.compile(
    r'<meta\s+name="description"\s+content="[^"]*"\s*/?>',
    re.S | re.I,
)
_BOT_RE: re.Pattern[str] = re.compile(
    r'googlebot|bingbot|yandexbot|duckduckbot|baiduspider|sogou|petalbot|'
    r'applebot|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|'
    r'perplexitybot|bytespider|ccbot|amazonbot|meta-externalagent|'
    r'facebookbot|semrushbot|ahrefsbot',
    re.I,
)

NOT_BUILT_HTML = '''
<!doctype html><meta charset="utf-8"><title>Фронтенд не собран</title>
<body style="font-family:system-ui;max-width:640px;margin:4rem auto;line-height:1.5">
<h1>Фронтенд ещё не собран</h1>
<p>Выполните <code>make build</code> (или <code>cd frontend &amp;&amp; npm ci &amp;&amp; npm run build</code>)
и обновите страницу. API уже работает: <a href="/docs">/docs</a>.</p></body>
'''


class ImmutableStaticFiles(StaticFiles):
    def file_response(
            self,
            *args: Any,
            **kwargs: Any,
    ) -> Response:
        response: Response = super().file_response(
            *args,
            **kwargs,
        )

        response.headers['Cache-Control'] = 'public, max-age=31536000, immutable'

        return response


_index_cache: Optional[tuple[float, str]] = None


def _load_index() -> Optional[str]:
    global _index_cache

    try:
        mtime: float = INDEX_FILE.stat().st_mtime
    except FileNotFoundError:
        return None

    if (
            _index_cache is None
            or _index_cache[0] != mtime
    ):
        _index_cache = (
            mtime,
            INDEX_FILE.read_text(encoding='utf-8'),
        )

    return _index_cache[1]


def _render_index(
        page: Optional[Page],
        user: Optional[dict[str, Any]],
        path: str,
        database: sqlite3.Connection,
        status_code: int = 200,
) -> HTMLResponse:
    template: Optional[str] = _load_index()

    if template is None:
        return HTMLResponse(
            NOT_BUILT_HTML,
            status_code=503,
        )

    bootstrap: dict[str, Any] = {
        'config': CLIENT_CONFIG,
        'user': user,
    }
    payload: str = json.dumps(
        obj=bootstrap,
        ensure_ascii=False,
    ).replace(
        '<',
        '\\u003c',
    )
    script: str = f'<script>window.__BOOTSTRAP__={payload};</script>'
    title, description = public_metadata(database, page, path)
    document: str | bytes = _TITLE_RE.sub(
        f'<title>{html.escape(title)} / {html.escape(SITE_NAME)}</title>',
        template,
        count=1,
    )
    document = _DESCRIPTION_RE.sub(
        '<meta name="description" content="' + html.escape(description, quote=True) + '">',
        document,
        count=1,
    )
    document = document.replace(
        '</head>',
        f'{script}</head>',
        1,
    )
    if page is None or page.auth or page.guest_only:
        document = document.replace(
            '</head>',
            '<meta name="robots" content="noindex,nofollow"></head>',
            1,
        )
    if page and not page.auth and not page.guest_only:
        document = document.replace(
            '</head>',
            '<link rel="canonical" href="' + html.escape(PUBLIC_BASE_URL + path, quote=True) + '"></head>',
            1,
        )
        no_js_url: str = '/html' + (path if path != '/' else '')
        document = document.replace(
            '</body>',
            f'<noscript><p>Для просмотра без JavaScript откройте '
            f'<a href="{html.escape(no_js_url, quote=True)}">HTML-версию страницы</a>.</p></noscript></body>',
            1,
        )

    return HTMLResponse(
        document,
        status_code=status_code,
        headers={'Cache-Control': 'no-cache'},
    )


def _root_file(relative: str) -> Optional[Path]:
    if (
            not relative
            or relative.endswith('/')
    ):
        return None

    candidate: Path = (STATIC_DIR / relative).resolve()

    if (
            not candidate.is_relative_to(STATIC_DIR)
            or candidate == INDEX_FILE
    ):
        return None

    if not candidate.is_file():
        return None

    return candidate


def setup_spa(app: FastAPI) -> None:
    app.mount(
        '/assets',
        ImmutableStaticFiles(
            directory=STATIC_DIR / 'assets',
            check_dir=False,
        ),
        name='assets',
    )

    @app.get(
        '/{full_path:path}',
        include_in_schema=False,
    )
    def spa(
            full_path: str,
            request: Request,
    ):
        if (
                full_path == 'api'
                or full_path.startswith('api/')
        ):
            return JSONResponse(
                content={'detail': 'Not Found'},
                status_code=404,
            )

        if file := _root_file(full_path):
            return FileResponse(file)

        explicit_html: bool = full_path == 'html' or full_path.startswith('html/')
        path: str = (full_path[len('html'):] or '/') if explicit_html else '/' + full_path
        page: Optional[Page] = match_page(path)

        with closing(connect()) as connection:
            user: Optional[dict[str, Any]] = load_user(
                connection=connection,
                request=request,
            )

            if page is None:
                if explicit_html or _BOT_RE.search(request.headers.get('user-agent', '')):
                    return render_public_html(connection, None, path, explicit_html, dict(request.query_params))
                return _render_index(
                    page=None,
                    user=user,
                    path=path,
                    database=connection,
                    status_code=404,
                )

            if explicit_html and (page.auth or page.guest_only):
                return render_public_html(connection, None, path, True, dict(request.query_params))

            if page.auth and user is None:
                target: str = path + (f'?{request.url.query}' if request.url.query else '')

                return RedirectResponse(
                    url=f'{LOGIN_PATH}?next={quote(
                        string=target,
                        safe='',
                    )}',
                    status_code=302,
                )

            if page.guest_only and user is not None:
                return RedirectResponse(
                    safe_next(request.query_params.get('next')),
                    status_code=302,
                )

            if page.component in {'Course', 'Document'}:
                table: str = 'courses' if page.component == 'Course' else 'documents'
                slug: str = path.rstrip('/').rsplit('/', 1)[-1]
                exists: bool = connection.execute(
                    f'SELECT 1 FROM {table} WHERE slug = ?',
                    (slug,),
                ).fetchone() is not None
                if not exists:
                    if explicit_html or _BOT_RE.search(request.headers.get('user-agent', '')):
                        return render_public_html(connection, None, path, explicit_html, dict(request.query_params))
                    return _render_index(
                        page=None,
                        user=user,
                        path=path,
                        database=connection,
                        status_code=404,
                    )

            if explicit_html or (not page.auth and not page.guest_only and _BOT_RE.search(request.headers.get('user-agent', ''))):
                return render_public_html(connection, page, path, explicit_html, dict(request.query_params))

            return _render_index(
                page=page,
                user=user,
                path=path,
                database=connection,
            )
