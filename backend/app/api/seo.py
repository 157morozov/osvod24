import sqlite3
import xml.etree.ElementTree as ET

from fastapi import APIRouter
from fastapi.responses import PlainTextResponse, Response

from ..database import connect
from ..routes_config import SVEDEN_SECTIONS
from ..settings import PUBLIC_BASE_URL

router = APIRouter()


@router.get('/robots.txt', include_in_schema=False)
def robots() -> PlainTextResponse:
    return PlainTextResponse(
        'User-agent: *\nAllow: /\nDisallow: /api/\n'
        f'Sitemap: {PUBLIC_BASE_URL}/sitemap.xml\n'
    )


@router.get('/sitemap.xml', include_in_schema=False)
def sitemap() -> Response:
    paths = ['/', '/courses', '/documents', '/sveden', '/contacts', '/privacy-policy']
    paths += [f'/sveden/{code}' for code, _ in SVEDEN_SECTIONS]
    with connect() as database:
        paths += [f'/courses/{row[0]}' for row in database.execute('SELECT slug FROM courses')]
        paths += [f'/documents/{row[0]}' for row in database.execute('SELECT slug FROM documents')]
    root = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in paths:
        url = ET.SubElement(root, 'url')
        ET.SubElement(url, 'loc').text = PUBLIC_BASE_URL + path
    return Response(ET.tostring(root, encoding='utf-8', xml_declaration=True), media_type='application/xml')
