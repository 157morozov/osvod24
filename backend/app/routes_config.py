from dataclasses import dataclass
from typing import Optional

from .content_structure import INTERFACE

SITE_NAME: str = INTERFACE['logo']['brand']
HOME_PATH: str = '/'
LOGIN_PATH: str = '/admin/login'


@dataclass(
    frozen=True,
    slots=True,
)
class Page:
    path: str
    component: str
    title: str
    nav: bool = False
    nav_title: Optional[str] = None
    auth: bool = False
    guest_only: bool = False


SVEDEN_SECTIONS: tuple[tuple[str, str], ...] = tuple(
    (code, section['title']) for code, section in INTERFACE['sveden']['sections'].items()
)
NAVIGATION_LABELS = INTERFACE['navigation']

PAGES: tuple[Page, ...] = (
    Page(
        path='/',
        component='Home',
        title='Учебный центр на водном транспорте',
        nav=True,
        nav_title=NAVIGATION_LABELS['/'],
    ),
    Page(
        path='/courses',
        component='Courses',
        title=INTERFACE['catalog']['title'],
        nav=True,
        nav_title=NAVIGATION_LABELS['/courses'],
    ),
    Page(
        path='/courses/{slug}',
        component='Course',
        title='Программа обучения',
    ),
    Page(
        path='/documents',
        component='Documents',
        title=INTERFACE['documents']['title'],
        nav=True,
        nav_title=NAVIGATION_LABELS['/documents'],
    ),
    Page(
        path='/documents/{slug}',
        component='Document',
        title='Просмотр документа',
    ),
    Page(
        path='/sveden',
        component='Sveden',
        title=INTERFACE['sveden']['title'],
        nav=True,
        nav_title=NAVIGATION_LABELS['/sveden'],
    ),
    *(
        Page(
            path=f'/sveden/{slug}',
            component='Sveden',
            title=title,
        )
        for slug, title in SVEDEN_SECTIONS
    ),
    Page(
        path='/contacts',
        component='Contacts',
        title=INTERFACE['contacts']['pageTitle'],
        nav=True,
        nav_title=NAVIGATION_LABELS['/contacts'],
    ),
    Page(
        path='/privacy-policy',
        component='PrivacyPolicy',
        title=INTERFACE['privacy']['title'],
    ),
    Page(
        path='/admin/login',
        component='AdminLogin',
        title='Вход в админку',
        guest_only=True,
    ),
    Page(
        path='/admin',
        component='Admin',
        title='Админка',
        auth=True,
    ),
)
