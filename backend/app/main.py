import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.responses import Response

from .database import init_database
from .spa import setup_spa
from .routes_config import SITE_NAME
from .api import (
    auth,
    content,
    leads,
    routes,
    seo,
)
from .settings import (
    MEDIA_DIR,
    STATIC_DIR,
    USING_DEV_SECRET,
)

logger: logging.Logger = logging.getLogger('uvicorn.error')


class MediaFiles(StaticFiles):
    def file_response(self, *args: Any, **kwargs: Any) -> Response:
        response = super().file_response(*args, **kwargs)
        file_path = args[0] if args else kwargs.get('full_path', '')
        if Path(file_path).suffix.lower() == '.pdf':
            response.headers['X-Robots-Tag'] = 'noindex, nofollow'
        return response


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_database()

    if USING_DEV_SECRET:
        logger.warning('SECRET_KEY не задан, используется небезопасный dev-ключ.')
    if not (STATIC_DIR / 'index.html').exists():
        logger.warning(
            'Сборка фронтенда не найдена в %s. Выполните `make build`.',
            STATIC_DIR,
        )

    yield


app: FastAPI = FastAPI(
    title=f'{SITE_NAME} API',
    lifespan=lifespan,
)

app.include_router(
    router=routes.router,
    prefix='/api/routes',
    tags=['routes'],
)
app.include_router(
    router=auth.router,
    prefix='/api/auth',
    tags=['auth'],
)
app.include_router(
    router=content.public_router,
    prefix='/api/public',
    tags=['public'],
)
app.include_router(
    router=content.admin_router,
    prefix='/api/admin',
    tags=['admin'],
)
app.include_router(leads.public_router, prefix='/api/public', tags=['public'])
app.include_router(leads.admin_router, prefix='/api/admin', tags=['admin'])
app.include_router(seo.router)

MEDIA_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

app.mount(
    path='/media',
    app=MediaFiles(
        directory=MEDIA_DIR,
    ),
    name='media',
)

setup_spa(app)
