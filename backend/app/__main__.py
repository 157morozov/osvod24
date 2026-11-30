import os

import uvicorn

from .database import init_database


def main() -> None:
    init_database()

    uvicorn.run(
        'app.main:app',
        host=os.getenv(
            key='HOST',
            default='0.0.0.0',
        ),
        port=int(os.getenv(
            key='PORT',
            default='8080',
        )),
        workers=int(os.getenv(
            key='WORKERS',
            default='2',
        )),
        proxy_headers=True,
    )


if __name__ == '__main__':
    main()
