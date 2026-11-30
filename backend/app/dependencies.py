import asyncio
import sqlite3
from typing import (
    Any,
    Optional,
)

from fastapi import (
    Depends,
    HTTPException,
    Request,
    status,
)

from .database import get_database
from .security import read_access_token
from .settings import (
    API_DELAY_MS,
    COOKIE_NAME,
)


def user_public(row: sqlite3.Row) -> dict[str, Any]:
    return {
        'id': row['id'],
        'username': row['username'],
        'created_at': row['created_at'],
    }


def load_user(
        connection: sqlite3.Connection,
        request: Request,
) -> Optional[dict[str, Any]]:
    token: Optional[str] = request.cookies.get(COOKIE_NAME)

    if not token:
        return None

    user_id: Optional[int] = read_access_token(token)

    if user_id is None:
        return None

    row: sqlite3.Row = connection.execute(
        'SELECT id, username, created_at FROM users WHERE id = ?',
        (user_id,),
    ).fetchone()

    return user_public(row) if row else None


def get_optional_user(
        request: Request,
        database: sqlite3.Connection = Depends(get_database),
) -> Optional[dict[str, Any]]:
    return load_user(
        connection=database,
        request=request,
    )


def get_current_user(user: Optional[dict[str, Any]] = Depends(get_optional_user)) -> dict[str, Any]:
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Требуется авторизация',
        )

    return user


async def simulated_latency() -> None:
    if API_DELAY_MS > 0:
        await asyncio.sleep(API_DELAY_MS / 1000)
