import hashlib
import hmac
import secrets
import time
from typing import Optional

import jwt

from .settings import (
    SECRET_KEY,
    TOKEN_TTL_SECONDS,
)

_N: int = 2 ** 14
_R: int = 8
_P: int = 1
_ALGORITHM: str = 'HS256'


def hash_password(password: str) -> str:
    salt: bytes = secrets.token_bytes(16)
    digest: bytes = hashlib.scrypt(
        password=password.encode(),
        salt=salt,
        n=_N,
        r=_R,
        p=_P,
    )

    return f'scrypt${_N}${_R}${_P}${salt.hex()}${digest.hex()}'


def verify_password(
        password: str,
        stored: str,
) -> bool:
    try:
        algorithm: str
        n: str
        r: str
        p: str
        salt_hex: str
        digest_hex: str

        algorithm, n, r, p, salt_hex, digest_hex = stored.split('$')
    except ValueError:
        return False

    if algorithm != 'scrypt':
        return False

    digest: bytes = hashlib.scrypt(
        password=password.encode(),
        salt=bytes.fromhex(salt_hex),
        n=int(n),
        r=int(r),
        p=int(p),
    )

    return hmac.compare_digest(
        digest.hex(),
        digest_hex,
    )


# Хэш-заглушка проверки пароля не несуществующего логина,
# чтобы по времени ответа нельзя было подобрать пользователя
DUMMY_HASH: str = hash_password(secrets.token_hex(0))


def create_access_token(user_id: int) -> str:
    now: int = int(time.time())
    payload: dict[str, str | int] = {
        'sub': str(user_id),
        'iat': now,
        'exp': now + TOKEN_TTL_SECONDS,
    }

    return jwt.encode(
        payload=payload,
        key=SECRET_KEY,
        algorithm=_ALGORITHM,
    )


def read_access_token(token: str) -> Optional[int]:
    try:
        payload: dict[str, str | int] = jwt.decode(
            token,
            key=SECRET_KEY,
            algorithms=[_ALGORITHM],
        )

        return int(payload['sub'])
    except (
        jwt.PyJWTError,
        KeyError,
        ValueError,
    ):
        return None
