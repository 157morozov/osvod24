PY ?= python3

.PHONY: install build dev-api dev-web prod start test-api

install:
	cd backend && $(PY) -m venv .venv && .venv/bin/pip install -r requirements.txt
	cd frontend && npm ci

build:
	cd frontend && npm run build

test-api: build
	cd backend && .venv/bin/python -m unittest tests.test_content_api -v

dev-api: build
	cd backend && API_DELAY_MS=600 .venv/bin/uvicorn app.main:app --reload --port 8080

dev-web:
	cd frontend && npm run dev

prod: build
	$(MAKE) start

start:
	cd backend && .venv/bin/python -m app
