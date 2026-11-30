import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv

BACKEND_DIR: Path = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR.parent / '.env')


def _env_bool(
        name: str,
        default: bool = False,
) -> bool:
    value: Optional[str] = os.getenv(name)

    if value is None:
        return default

    return value.strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


STATIC_DIR: Path = Path(os.getenv(
    key='STATIC_DIR',
    default=BACKEND_DIR / 'static',
)).resolve()
MEDIA_DIR: Path = Path(os.getenv(
    key='MEDIA_DIR',
    default=BACKEND_DIR / 'media',
)).resolve()
DATABASE_PATH: Path = Path(os.getenv(
    key='DATABASE_PATH',
    default=BACKEND_DIR / 'storages' / 'database.db',
))

_DEV_SECRET: str = 'dev-insecure-secret-change-me'
SECRET_KEY: str = os.getenv('SECRET_KEY') or _DEV_SECRET
USING_DEV_SECRET: bool = SECRET_KEY == _DEV_SECRET

TOKEN_TTL_SECONDS: int = int(os.getenv(
    key='TOKEN_TTL_SECONDS',
    default=str(60 * 60 * 24 * 7),
))
COOKIE_SECURE: bool = _env_bool(  # NOTE: На проде за HTTPS включи COOKIE_SECURE=1
    name='COOKIE_SECURE',
    default=False,
)
COOKIE_NAME: str = 'access_token'
DEMO_DATA: bool = _env_bool('OSVOD_DEMO')
PUBLIC_BASE_URL: str = (os.getenv('PUBLIC_BASE_URL') or 'https://osvod24.ru').rstrip('/')

API_DELAY_MS: int = int(os.getenv(  # NOTE: Искусственная задержка API в мс для dev режима ловли скелетонов
    key='API_DELAY_MS',
    default='0',
))
