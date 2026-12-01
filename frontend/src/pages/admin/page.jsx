import {useEffect, useRef, useState} from "react"
import {useNavigate} from "react-router"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {useAuth} from "../../context/AuthContext.jsx"
import {api} from "../../scripts/api.js"
import AdminContent from "../../components/admin-content/component.jsx"
import AdminLeads from "../../components/admin-leads/component.jsx"

import "./style.css"

const tabs = [
    {id: "leads", label: "Заявки"},
    {id: "courses", label: "Программы"},
    {id: "categories", label: "Направления"},
    {id: "documents", label: "Документы"},
    {id: "sveden", label: "Сведения об ОО"},
    {id: "home", label: "Фото главной"},
    {id: "faq", label: "Вопросы и ответы"},
    {id: "contacts", label: "Контакты и организация"},
    {id: "privacy", label: "Политика"},
    {id: "settings", label: "Аккаунт"},
]

async function fetchContent() {
    const [site, categories, courses, documentCategories, documents, faq, home, privacy] = await Promise.all([
        api("/public/site"), api("/public/categories"), api("/public/courses"),
        api("/public/document-categories"), api("/public/documents"),
        api("/public/faq"), api("/public/home-image"), api("/public/pages/privacy-policy"),
    ])
    return {site, categories, courses, documentCategories, documents, faq, home, privacy}
}

function ConfirmDialog({request, onClose}) {
    const ref = useRef(null)

    useEffect(() => {
        if (request && !ref.current?.open) ref.current?.showModal()
        if (!request && ref.current?.open) ref.current?.close()
    }, [request])

    return <dialog className="admin-confirm" ref={ref} onCancel={onClose} onClick={event => event.target === ref.current && onClose()} aria-labelledby="admin-confirm-title"><h2 id="admin-confirm-title">Подтвердите удаление</h2><p>{request?.message}</p><div><button type="button" onClick={onClose}>Отмена</button><button type="button" className="admin-confirm__danger" onClick={() => {request?.action(); onClose()}}>Удалить окончательно</button></div></dialog>
}

function Account({username, onSignOut, run}) {
    const [current, setCurrent] = useState("")
    const [next, setNext] = useState("")
    const [done, setDone] = useState(false)

    async function submit(event) {
        event.preventDefault()
        try {
            await run(() => api("/auth/password", {method: "POST", body: {current_password: current, new_password: next}}), false)
            setCurrent("")
            setNext("")
            setDone(true)
        } catch { /* сообщение уже показано панелью */ }
    }

    return <section className="admin-page__panel admin-page__account">
        <h2>Аккаунт</h2>
        <p>Вошли как {username}</p>
        <form className="admin-page__form" onSubmit={submit}>
            <label>Текущий пароль<input type="password" autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)} required/></label>
            <label>Новый пароль (от 12 символов)<input type="password" autoComplete="new-password" minLength={12} value={next} onChange={event => setNext(event.target.value)} required/></label>
            <button type="submit" className="public-button">Сменить пароль</button>
            {done && <p role="status">Пароль изменён.</p>}
        </form>
        <button type="button" onClick={onSignOut} className="public-button public-button--ghost">Выйти</button>
    </section>
}

export default function Admin() {
    const {user, logout} = useAuth()
    const navigate = useNavigate()
    const [tab, setTab] = useState("leads")
    const [revision, setRevision] = useState(0)
    const [state, setState] = useState({data: null, error: null})
    const [message, setMessage] = useState("")
    const [confirm, setConfirm] = useState(null)
    const [selectedContent, setSelectedContent] = useState({courses: null, documents: null, faq: null})

    useEffect(() => {
        let active = true
        fetchContent().then(data => {
            if (active) setState({data, error: null})
        }).catch(error => {
            if (active) setState({data: null, error})
        })
        return () => {active = false}
    }, [])

    async function run(action, reload = true, onSuccess) {
        setMessage("")
        try {
            const result = await action()
            setMessage("Сохранено")
            onSuccess?.(result)
            if (reload) {
                const data = await fetchContent()
                setState({data, error: null})
                setRevision(value => value + 1)
            }
            return result
        } catch (error) {
            setMessage(error.message)
            throw error
        }
    }

    function askDelete(message, action) {
        setConfirm({message, action})
    }

    async function signOut() {
        await logout()
        navigate("/", {replace: true})
    }

    const data = state.data

    return <DataBoundary loading={!data && !state.error} error={state.error}>
        <div className="public-page admin-page">
            <div className="container">
                <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Панель управления"}]}/>
                <header className="admin-page__head"><h1>Панель управления</h1></header>
                <div className="admin-page__layout">
                    <nav className="admin-page__nav" aria-label="Разделы панели">{tabs.map(item => <button key={item.id} type="button" className={tab === item.id ? "is-active" : ""} onClick={() => {setTab(item.id); setMessage("")}} aria-current={tab === item.id ? "page" : undefined}>{item.label}</button>)}</nav>
                    <div className="admin-page__content">
                        {message && <p className="admin-page__message" role="status">{message}</p>}
                        {tab === "leads" && <AdminLeads run={run} askDelete={askDelete}/>}
                        {!["leads", "settings"].includes(tab) && <AdminContent key={`${tab}-${revision}`} tab={tab} data={data} run={run} askDelete={askDelete} selected={selectedContent[tab]} onSelected={value => setSelectedContent(current => ({...current, [tab]: value}))}/>}
                        {tab === "settings" && <Account username={user?.username} onSignOut={signOut} run={run}/>}
                    </div>
                </div>
            </div>
            <ConfirmDialog request={confirm} onClose={() => setConfirm(null)}/>
        </div>
    </DataBoundary>
}
