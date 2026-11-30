import {useState} from "react"
import {Lock} from "@phosphor-icons/react"
import {useNavigate, useSearchParams} from "react-router"

import {useAuth} from "../../../context/AuthContext.jsx"
import {safeNext} from "../../../scripts/bootstrap.js"

import "./style.css"

export default function AdminLogin() {
    const {login} = useAuth()
    const navigate = useNavigate()
    const [params] = useSearchParams()
    const [username, setUsername] = useState("")
    const [password, setPassword] = useState("")
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)

    async function submit(event) {
        event.preventDefault()
        setBusy(true)
        setError("")
        try {
            await login(username, password)
            navigate(safeNext(params.get("next"), "/admin"), {replace: true})
        } catch (caught) {
            setError(caught.message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="public-page admin-login-page">
            <form className="admin-login-page__form" onSubmit={submit}>
                <span className="admin-login-page__icon" aria-hidden="true"><Lock size={28}/></span>
                <h1>Вход для администраторов</h1>
                <p className="admin-login-page__hint">Посетителям сайта регистрация не нужна: все материалы доступны без входа.</p>
                <label htmlFor="admin-username">Логин</label>
                <input id="admin-username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} disabled={busy} required/>
                <label htmlFor="admin-password">Пароль</label>
                <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} disabled={busy} required/>
                {error && <p role="alert" className="admin-login-page__error">{error}</p>}
                <button type="submit" className="public-button" disabled={busy}>{busy ? "Проверяем…" : "Войти"}</button>
            </form>
        </div>
    )
}
