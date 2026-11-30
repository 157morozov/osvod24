import getpass
import re
import sys
from contextlib import closing

from .security import hash_password
from .database import (
    connect,
    init_database,
)

USERNAME_RE: re.Pattern[str] = re.compile(r'^[A-Za-z0-9_.-]{3,32}$')
MIN_PASSWORD: int = 8


def main() -> None:
    if (
            len(sys.argv) != 2
            or not USERNAME_RE.fullmatch(sys.argv[1])
    ):
        print(__doc__)
        print('Логин: 3-32 символа, латиница, цифры, «_», «.» или «-».')

        sys.exit(1)

    username: str = sys.argv[1]
    password: str = getpass.getpass('Пароль: ')

    if len(password) < MIN_PASSWORD:
        sys.exit(f'Пароль должен быть не короче {MIN_PASSWORD} символов.')

    if getpass.getpass('Повторите пароль: ') != password:
        sys.exit('Пароли не совпадают.')

    init_database()

    with closing(connect()) as connection, connection:
        connection.execute(
            'INSERT INTO users (username, password_hash) VALUES (?, ?) '
            'ON CONFLICT (username) DO UPDATE SET password_hash = excluded.password_hash',
            (
                username,
                hash_password(password),
            ),
        )

    print(f'Администратор «{username}» сохранён.')


if __name__ == '__main__':
    main()
