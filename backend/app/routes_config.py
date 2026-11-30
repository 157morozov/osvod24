from dataclasses import dataclass
from typing import Optional

SITE_NAME: str = 'ОСВОД 24'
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


SVEDEN_SECTIONS: tuple[tuple[str, str], ...] = (
    ('common', 'Основные сведения'),
    ('struct', 'Структура и органы управления образовательной организацией'),
    ('document', 'Документы'),
    ('education', 'Образование'),
    ('eduStandarts', 'Образовательные стандарты и требования'),
    ('managers', 'Руководство'),
    ('employees', 'Педагогический состав'),
    ('objects', 'Материально-техническое обеспечение и оснащенность образовательного процесса. Доступная среда'),
    ('paid_edu', 'Платные образовательные услуги'),
    ('budget', 'Финансово-хозяйственная деятельность'),
    ('vacant', 'Вакантные места для приема (перевода) обучающихся'),
    ('grants', 'Стипендии и меры поддержки обучающихся'),
    ('inter', 'Международное сотрудничество'),
    ('catering', 'Организация питания в образовательной организации'),
)

PAGES: tuple[Page, ...] = (
    Page(
        path='/',
        component='Home',
        title='Учебный центр на водном транспорте',
        nav=True,
        nav_title='Главная',
    ),
    Page(
        path='/courses',
        component='Courses',
        title='Каталог курсов',
        nav=True,
        nav_title='Обучение',
    ),
    Page(
        path='/courses/{slug}',
        component='Course',
        title='Программа обучения',
    ),
    Page(
        path='/documents',
        component='Documents',
        title='Документы',
        nav=True,
    ),
    Page(
        path='/documents/{slug}',
        component='Document',
        title='Просмотр документа',
    ),
    Page(
        path='/sveden',
        component='Sveden',
        title='Сведения об образовательной организации',
        nav=True,
        nav_title='Сведения об ОО',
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
        title='Контакты',
        nav=True,
    ),
    Page(
        path='/privacy-policy',
        component='PrivacyPolicy',
        title='Политика обработки персональных данных',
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
