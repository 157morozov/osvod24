import {
    EnvelopeSimple,
    Eye,
    Phone,
} from "@phosphor-icons/react"
import {
    useEffect,
    useRef,
    useState,
} from "react"
import {
    Link,
    NavLink,
    useLocation,
} from "react-router"

import {
    useRoutesConfig,
} from "../../context/RoutesContext.jsx"
import {
    useLead,
} from "../ui/LeadDialog.jsx"
import {
    useDesign,
} from "../../context/DesignContext.jsx"
import {
    LinkedLogo,
} from "../ui/Logo.jsx"
import {usePublicData} from "../../scripts/usePublicData.js"

import "./style.css"

function A11yToggle({className = "utility-bar__link"}) {
    const {a11y, toggleA11y} = useDesign()

    return (
        <button
            type="button"
            className={`a11y-toggle ${className} font-bold`}
            onClick={toggleA11y}
            aria-pressed={a11y}
        >
            <Eye
                size={16}
                className="utility-bar__wide-screen-el"
                aria-hidden="true"
            />
            {a11y ? "Обычная версия" : "Версия для слабовидящих"}
        </button>
    )
}

function UtilityBar() {
    const {data: site} = usePublicData("/site")
    const phone = site?.phone
    const phoneHref = site?.phoneHref
    const email = site?.email

    return (
        <div
            className="utility-bar"
            id="utility-bar"
        >
            <div className="container utility-bar__inner">
                <Link
                    to="/sveden"
                    className="utility-bar__link font-bold"
                >
                    Сведения об образовательной организации
                </Link>
                <div className="utility-bar__inner-actions">
                    {phoneHref && <a
                        href={phoneHref}
                        className="utility-bar__link utility-bar__wide-screen-el"
                    >
                        <Phone size={16} aria-hidden="true"/>
                        {phone}
                    </a>}
                    {email && <a
                        href={`mailto:${email}`}
                        className="utility-bar__link utility-bar__wide-screen-el"
                    >
                        <EnvelopeSimple size={16} aria-hidden="true"/>
                        {email}
                    </a>}
                    <A11yToggle/>
                </div>
            </div>
        </div>
    )
}

function HeaderNav({items, label, onClick}) {
    return (
        <nav className="header-nav" aria-label={label}>
            {items.some(route => route.path === "/") && <NavLink to="/" end className="header-nav__link" style={{"--i": 0}} onClick={onClick} data-copy="navigation./">Главная</NavLink>}
            {items.some(route => route.path === "/courses") && <NavLink to="/courses" className="header-nav__link" style={{"--i": 1}} onClick={onClick} data-copy="navigation./courses">Обучение</NavLink>}
            {items.some(route => route.path === "/documents") && <NavLink to="/documents" className="header-nav__link" style={{"--i": 2}} onClick={onClick} data-copy="navigation./documents">Документы</NavLink>}
            {items.some(route => route.path === "/sveden") && <NavLink to="/sveden" className="header-nav__link" style={{"--i": 3}} onClick={onClick} data-copy="navigation./sveden">Сведения об ОО</NavLink>}
            {items.some(route => route.path === "/contacts") && <NavLink to="/contacts" className="header-nav__link" style={{"--i": 4}} onClick={onClick} data-copy="navigation./contacts">Контакты</NavLink>}
        </nav>
    )
}

export default function Header() {
    const {routes} = useRoutesConfig()
    const {data: site} = usePublicData("/site")
    const phone = site?.phone
    const phoneHref = site?.phoneHref
    const lead = useLead()
    const location = useLocation()
    const [menuLocation, setMenuLocation] = useState(null)
    const menuToggle = useRef(null)

    const open = menuLocation === location
    const items = routes.filter(r => r.nav)

    useEffect(() => {
        if (!open) return

        const body = document.body
        const previousOverflow = body.style.overflow
        const mobile = window.matchMedia("(max-width: 1120px)")

        function handleKeyDown(event) {
            if (event.key !== "Escape") return

            setMenuLocation(null)
            menuToggle.current?.focus()
        }

        function handleResize(event) {
            if (!event.matches) setMenuLocation(null)
        }

        body.style.overflow = "hidden"
        window.addEventListener("keydown", handleKeyDown)
        mobile.addEventListener("change", handleResize)

        return () => {
            body.style.overflow = previousOverflow
            window.removeEventListener("keydown", handleKeyDown)
            mobile.removeEventListener("change", handleResize)
        }
    }, [open])

    function closeMenu() {
        setMenuLocation(null)
        menuToggle.current?.focus()
    }

    function openLead() {
        if (open) closeMenu()

        lead.open()
    }

    return (
        <>
            <UtilityBar/>
            <header
                className="header"
                id="header"
            >
                <div className="container header__inner">
                    <LinkedLogo/>
                    <HeaderNav
                        items={items}
                        label="Главное меню"
                    />
                    <div className="header__actions">
                        <button
                            type="button"
                            className="header__cta font-bold"
                            onClick={openLead}
                        >
                            Записаться
                        </button>
                        <button
                            ref={menuToggle}
                            type="button"
                            className="header__menu-toggle"
                            aria-controls="header-menu"
                            aria-expanded={open}
                            aria-label={open ? "Закрыть меню" : "Открыть меню"}
                            onClick={() => setMenuLocation(open ? null : location)}
                        >
                            <span className="header__menu-line"
                                  aria-hidden="true"/>
                            <span className="header__menu-line"
                                  aria-hidden="true"/>
                        </button>
                    </div>
                </div>
            </header>
            <div
                id="header-menu"
                className={`header-menu${open ? " header-menu--opened" : ""}`}
                aria-hidden={!open}
                inert={!open}
            >
                <div className="container header-menu__inner">
                    <HeaderNav
                        items={items}
                        label="Мобильное меню"
                        onClick={closeMenu}
                    />
                    <div
                        className="header-menu__actions"
                        style={{"--i": items.length}}
                    >
                        <button
                            type="button"
                            className="header__cta font-bold"
                            onClick={openLead}
                        >
                            Записаться на обучение
                        </button>
                        {phoneHref && <a href={phoneHref}>{phone}</a>}
                        <A11yToggle className="header-menu__a11y"/>
                    </div>
                </div>
            </div>
        </>
    )
}
