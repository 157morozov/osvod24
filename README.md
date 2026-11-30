# ОСВОД 24

На сервере нужны Python 3.14, Node.js 24, Make и OpenSSL. В корне проекта при первой установке выполните

```sh
make install && make build
umask 077
printf 'SECRET_KEY=%s\nHOST=127.0.0.1\nCOOKIE_SECURE=1\nPUBLIC_BASE_URL=https://osvod24.ru\n' "$(openssl rand -hex 32)" > .env
(cd backend && .venv/bin/python -m app.create_admin admin)
make start
```

Команда создания администратора дважды запросит пароль. Направьте HTTPS на `127.0.0.1:8080` и откройте `/admin/login`. Если домен другой, поправьте `PUBLIC_BASE_URL` в `.env`.

База и загрузки появятся в `backend/storages` и `backend/media`. Сохраняйте их и `.env` при обновлении проекта.
