import {useEffect, useState} from "react"

import {api} from "../../scripts/api.js"

import "./style.css"

const statuses = [
    {value: "new", label: "Новая"},
    {value: "in_progress", label: "В работе"},
    {value: "processed", label: "Обработана"},
    {value: "spam", label: "Спам"},
]

function leadCount(count) {
    const lastTwo = count % 100
    const last = count % 10
    const noun = lastTwo >= 11 && lastTwo <= 14 ? "заявок" : last === 1 ? "заявка" : last >= 2 && last <= 4 ? "заявки" : "заявок"
    return `${count} ${noun}`
}

export default function AdminLeads({run, askDelete}) {
    const [rows, setRows] = useState(null)
    const [error, setError] = useState("")
    const [status, setStatus] = useState("")
    const [dateFrom, setDateFrom] = useState("")
    const [dateTo, setDateTo] = useState("")
    const [revision, setRevision] = useState(0)

    useEffect(() => {
        const params = new URLSearchParams()
        if (status) params.set("status", status)
        if (dateFrom) params.set("date_from", dateFrom)
        if (dateTo) params.set("date_to", dateTo)
        let active = true
        api(`/admin/leads?${params}`).then(data => {
            if (active) {setRows(data); setError("")}
        }).catch(caught => {
            if (active) setError(caught.message)
        })
        return () => {active = false}
    }, [status, dateFrom, dateTo, revision])

    function refresh() {
        setRevision(value => value + 1)
    }

    function update(item, value) {
        run(() => api(`/admin/leads/${item.id}`, {method: "PATCH", body: {status: value}}), false).then(refresh).catch(() => {})
    }

    function remove(item) {
        askDelete(`Заявка от «${item.name}» будет удалена окончательно.`, () => {
            run(() => api(`/admin/leads/${item.id}`, {method: "DELETE"}), false).then(refresh).catch(() => {})
        })
    }

    const exportParams = new URLSearchParams({date_from: dateFrom, date_to: dateTo})

    return <section className="admin-page__panel admin-leads"><div className="admin-leads__head"><h2>Заявки</h2><span>{leadCount(rows?.length ?? 0)}</span></div><div className="admin-leads__filters"><label>Статус<select value={status} onChange={event => setStatus(event.target.value)}><option value="">Все</option>{statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label>С даты<input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)}/></label><label>По дату<input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)}/></label></div><div className="admin-leads__export"><p>Экспорт в Excel за выбранный диапазон дат.</p>{dateFrom && dateTo && dateFrom <= dateTo ? <a className="public-button public-button--ghost" href={`/api/admin/leads.xlsx?${exportParams}`}>Скачать Excel</a> : <span>Укажите начало и конец диапазона.</span>}</div>{error && <p role="alert">{error}</p>}{rows?.length ? <div className="admin-leads__list">{rows.map(item => <article key={item.id} className="admin-leads__item"><div><strong>{item.name}</strong><span>{new Date(item.created_at).toLocaleString("ru-RU")}</span><a href={`tel:${item.phone.replace(/[^+\d]/g, "")}`}>{item.phone}</a><span>{item.course_title || "Программа не выбрана"}</span></div><div className="admin-leads__actions"><label>Статус<select value={item.status} onChange={event => update(item, event.target.value)}>{statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><button type="button" onClick={() => remove(item)}>Удалить</button></div></article>)}</div> : rows && <p className="admin-leads__empty">Заявок по выбранным условиям нет.</p>}</section>
}
