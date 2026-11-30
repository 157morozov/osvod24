import sqlite3

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    status
)
from pydantic import (
    BaseModel,
    Field,
)

from ..database import get_database
from ..dependencies import (
    get_optional_user,
    simulated_latency,
    user_public,
    get_current_user,
)
from ..security import (
    DUMMY_HASH,
    create_access_token,
    hash_password,
    verify_password,
)
from typing import Optional, Any
from ..settings import (
    COOKIE_NAME,
    COOKIE_SECURE,
    TOKEN_TTL_SECONDS,
)

router: APIRouter = APIRouter(dependencies=[Depends(simulated_latency)])


class Credentials(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


def _set_auth_cookie(
        response: Response,
        user_id: int,
) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_access_token(user_id),
        max_age=TOKEN_TTL_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite='lax',
        path='/',
    )


@router.post('/login')
def login(
        data: Credentials,
        response: Response,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    row: Optional[sqlite3.Row] = database.execute(
        'SELECT id, username, created_at, password_hash FROM users WHERE username = ?',
        (data.username.strip(),),
    ).fetchone()
    valid: bool = verify_password(
        data.password,
        row['password_hash'] if row else DUMMY_HASH,
    )

    if not row or not valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Неверный логин или пароль',
        )

    _set_auth_cookie(response, row['id'])
    return user_public(row)


@router.post('/logout', status_code=status.HTTP_204_NO_CONTENT)
def logout() -> Response:
    response: Response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(
        COOKIE_NAME,
        path='/',
        httponly=True,
        samesite='lax',
        secure=COOKIE_SECURE,
    )
    return response


@router.get('/me')
def me(user: Optional[dict[str, Any]] = Depends(get_optional_user)) -> dict[str, Any]:
    return {'user': user}


@router.post('/password', status_code=status.HTTP_204_NO_CONTENT)
def change_password(
        payload: PasswordChange,
        user: dict[str, Any] = Depends(get_current_user),
        database: sqlite3.Connection = Depends(get_database),
) -> None:
    row = database.execute(
        'SELECT password_hash FROM users WHERE id = ?', (user['id'],),
    ).fetchone()
    if row is None or not verify_password(payload.current_password, row['password_hash']):
        raise HTTPException(status_code=400, detail='Текущий пароль неверен')
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail='Новый пароль должен отличаться от текущего')
    with database:
        database.execute(
            'UPDATE users SET password_hash = ? WHERE id = ?',
            (hash_password(payload.new_password), user['id']),
        )
