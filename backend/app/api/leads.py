import base64
import binascii
import datetime
import hashlib
import hmac
import io
import json
import sqlite3
from typing import Any, Literal, Optional

from altcha import create_challenge, verify_solution
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from pydantic import BaseModel, Field

from ..database import get_database
from ..dependencies import get_current_user
from ..settings import SECRET_KEY

public_router: APIRouter = APIRouter()
admin_router: APIRouter = APIRouter(dependencies=[Depends(get_current_user)])


class LeadPayload(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=32)
    course_slug: Optional[str] = None
    consent: bool
    altcha: str = Field(min_length=20, max_length=8192)


class LeadStatusPayload(BaseModel):
    status: Literal['new', 'in_progress', 'processed', 'spam']


def _client_hash(request: Request) -> str:
    address: str = request.client.host if request.client else 'unknown'
    return hmac.new(SECRET_KEY.encode(), address.encode(), hashlib.sha256).hexdigest()


def _rate_limit(database: sqlite3.Connection, ip_hash: str, kind: str, maximum: int) -> None:
    with database:
        database.execute("DELETE FROM lead_rate_events WHERE datetime(created_at) < datetime('now', '-1 day')")
        count: int = database.execute(
            """SELECT count(*) FROM lead_rate_events
               WHERE ip_hash = ? AND kind = ? AND datetime(created_at) >= datetime('now', '-1 hour')""",
            (ip_hash, kind),
        ).fetchone()[0]
        if count >= maximum:
            raise HTTPException(status_code=429, detail='Слишком много запросов. Повторите позже.')
        database.execute(
            'INSERT INTO lead_rate_events (ip_hash, kind) VALUES (?, ?)',
            (ip_hash, kind),
        )


@public_router.get('/lead-challenge')
def lead_challenge(
        request: Request,
        response: Response,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    ip_hash: str = _client_hash(request)
    _rate_limit(database, ip_hash, 'challenge', 30)
    challenge = create_challenge(
        algorithm='PBKDF2/SHA-256',
        cost=1000,
        expires_at=datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=10),
        hmac_secret=SECRET_KEY,
    )
    with database:
        database.execute(
            'INSERT INTO altcha_challenges (nonce, ip_hash) VALUES (?, ?)',
            (challenge.parameters.nonce, ip_hash),
        )
    response.headers['Cache-Control'] = 'no-store'
    return challenge.to_dict()


@public_router.post('/leads', status_code=status.HTTP_201_CREATED)
def create_lead(
        payload: LeadPayload,
        request: Request,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    if not payload.consent:
        raise HTTPException(status_code=422, detail='Необходимо согласие на обработку данных')
    digits = ''.join(character for character in payload.phone if character.isdigit())
    if not 10 <= len(digits) <= 12:
        raise HTTPException(status_code=422, detail='Проверьте номер телефона')
    ip_hash: str = _client_hash(request)
    _rate_limit(database, ip_hash, 'submit', 8)

    try:
        decoded = json.loads(base64.b64decode(payload.altcha, validate=True))
        nonce: str = decoded['challenge']['parameters']['nonce']
        if not isinstance(nonce, str) or len(nonce) > 100:
            raise ValueError('invalid nonce')
        result = verify_solution(payload.altcha, SECRET_KEY)
    except (ValueError, KeyError, TypeError, binascii.Error):
        raise HTTPException(status_code=422, detail='Проверка защиты от спама не пройдена') from None

    if not result.verified or result.expired:
        raise HTTPException(status_code=422, detail='Проверка защиты от спама не пройдена')

    course_id: Optional[int] = None
    if payload.course_slug:
        row = database.execute('SELECT id FROM courses WHERE slug = ?', (payload.course_slug,)).fetchone()
        if row is None:
            raise HTTPException(status_code=422, detail='Программа не найдена')
        course_id = row['id']

    with database:
        cursor = database.execute(
            'UPDATE altcha_challenges SET used = 1 WHERE nonce = ? AND ip_hash = ? AND used = 0',
            (nonce, ip_hash),
        )
        if cursor.rowcount != 1:
            raise HTTPException(status_code=422, detail='Проверка уже использована или не найдена')
        lead_cursor = database.execute(
            'INSERT INTO leads (name, phone, course_id, consent) VALUES (?, ?, ?, 1)',
            (payload.name.strip(), payload.phone.strip(), course_id),
        )
    return {'id': lead_cursor.lastrowid, 'status': 'new'}


@admin_router.get('/leads')
def list_leads(
        status_filter: Optional[Literal['new', 'in_progress', 'processed', 'spam']] = Query(default=None, alias='status'),
        date_from: Optional[datetime.date] = None,
        date_to: Optional[datetime.date] = None,
        database: sqlite3.Connection = Depends(get_database),
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    values: list[Any] = []
    if status_filter:
        clauses.append('l.status = ?')
        values.append(status_filter)
    if date_from:
        clauses.append('date(l.created_at) >= ?')
        values.append(date_from.isoformat())
    if date_to:
        clauses.append('date(l.created_at) <= ?')
        values.append(date_to.isoformat())
    where: str = 'WHERE ' + ' AND '.join(clauses) if clauses else ''
    return [dict(row) for row in database.execute(
        f'''SELECT l.id, l.name, l.phone, l.consent, l.status, l.created_at,
                   c.title AS course_title, c.slug AS course_slug
            FROM leads l LEFT JOIN courses c ON c.id = l.course_id
            {where} ORDER BY l.created_at DESC, l.id DESC''',
        values,
    )]


@admin_router.patch('/leads/{lead_id}')
def update_lead_status(
        lead_id: int,
        payload: LeadStatusPayload,
        database: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    with database:
        cursor = database.execute('UPDATE leads SET status = ? WHERE id = ?', (payload.status, lead_id))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail='Заявка не найдена')
    return dict(database.execute('SELECT * FROM leads WHERE id = ?', (lead_id,)).fetchone())


@admin_router.delete('/leads/{lead_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_lead(lead_id: int, database: sqlite3.Connection = Depends(get_database)) -> None:
    with database:
        cursor = database.execute('DELETE FROM leads WHERE id = ?', (lead_id,))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail='Заявка не найдена')


@admin_router.get('/leads.xlsx')
def export_leads(
        date_from: datetime.date,
        date_to: datetime.date,
        database: sqlite3.Connection = Depends(get_database),
) -> StreamingResponse:
    if date_from > date_to:
        raise HTTPException(status_code=422, detail='Начало диапазона позже конца')
    rows = list_leads(status_filter=None, date_from=date_from, date_to=date_to, database=database)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = 'Заявки'
    sheet.append(['ID', 'Дата', 'Имя', 'Телефон', 'Программа', 'Статус'])
    for item in rows:
        sheet.append([item['id'], item['created_at'], item['name'], item['phone'], item['course_title'] or '', item['status']])
    for column, width in {'A': 10, 'B': 22, 'C': 30, 'D': 22, 'E': 55, 'F': 20}.items():
        sheet.column_dimensions[column].width = width
    stream = io.BytesIO()
    workbook.save(stream)
    stream.seek(0)
    return StreamingResponse(
        stream,
        media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers={'Content-Disposition': f'attachment; filename="osvod24-leads-{date_from}-{date_to}.xlsx"'},
    )
