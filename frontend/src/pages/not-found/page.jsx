import {useEffect} from "react"
import {Link, useLocation} from "react-router"
import {ArrowLeft} from "@phosphor-icons/react"
import {Logo} from "../../components/ui/Logo.jsx"

import "../../components/ui/public-page.css"
import "./style.css"

export default function NotFound() {
    const {pathname} = useLocation()

    useEffect(() => {
        document.title = "Страница не найдена / ОСВОД 24"
    }, [])

    return (
        <div className="public-page not-found-page">
            <div className="container not-found-page__inner">
                <div className="not-found-page__code" aria-hidden="true"><span>4</span><Logo size={96}/><span>4</span></div>
                <h1>Такой страницы нет</h1>
                <p>Адрес <code>{pathname}</code> не найден. Возможно, страница переехала или в ссылке опечатка.</p>
                <div className="not-found-page__actions"><Link to="/" className="public-button"><ArrowLeft size={18}/>На главную</Link><Link to="/courses" className="public-button public-button--ghost">Каталог обучения</Link></div>
            </div>
        </div>
    )
}
