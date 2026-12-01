import {Link} from "react-router"

import {usePublicData} from "../../scripts/usePublicData.js"
import {LinkedLogo} from "../ui/Logo.jsx"

import {resolveDirections} from "../../pages/courses/directions.jsx"

import "./style.css"

export default function Footer() {
    const {data: site} = usePublicData("/site")
    const {data: categoryOverrides} = usePublicData("/category-overrides")
    const directions = resolveDirections(categoryOverrides ?? undefined)
    const year = new Date().getFullYear()

    return <footer className="footer" id="footer">
        <div className="container">
            <div className="footer__grid">
                <div className="footer__about"><LinkedLogo/>{site?.fullName && <p>{site.fullName}</p>}{site?.license?.number && <p className="footer__muted">Лицензия № {site.license.number}, выдана: {site.license.issuer}</p>}</div>
                <nav className="footer__col" aria-label="Обучение"><h2>Обучение</h2>{directions.map(direction => <Link key={direction.code} to={`/courses?cat=${direction.code}`}>{direction.title}</Link>)}</nav>
                <nav className="footer__col" aria-label="Информация"><h2>Информация</h2><Link to="/sveden">Сведения об образовательной организации</Link><Link to="/documents">Документы</Link><Link to="/sveden/paid_edu">Платные образовательные услуги</Link><Link to="/privacy-policy">Политика обработки персональных данных</Link></nav>
                <div className="footer__col"><h2>Контакты</h2>{site?.address && <span>{site.address}</span>}{site?.phoneHref && <a href={site.phoneHref}>{site.phone}</a>}{site?.email && <a href={`mailto:${site.email}`}>{site.email}</a>}{site?.vk && <a href={site.vk} target="_blank" rel="noopener noreferrer">Группа ВКонтакте</a>}{site?.hours && <span className="footer__muted">{site.hours}</span>}</div>
            </div>
            <div className="footer__bottom">© 2016-{year} {site?.shortName || "АНО ДПО «Учебный центр ОСВОД»"}</div>
        </div>
    </footer>
}
