import "altcha"
import "altcha/i18n/ru"

import {useEffect, useId, useRef, useState} from "react"
import {Link} from "react-router"

import {api} from "../../scripts/api.js"
import {usePublicData} from "../../scripts/usePublicData.js"

import "./lead-form.css"

const digits = value => value.replace(/\D/g, "")

export default function LeadForm({course = "", compact = false, onDone}) {
    const id = useId()
    const widgetRef = useRef(null)
    const {data: courses} = usePublicData("/courses")
    const [values, setValues] = useState({name: "", phone: "", course_slug: course, consent: false})
    const [errors, setErrors] = useState({})
    const [status, setStatus] = useState("idle")
    const [serverError, setServerError] = useState("")

    useEffect(() => {
        const widget = widgetRef.current
        const clearCaptchaError = () => setErrors(current => ({...current, altcha: undefined}))
        widget?.addEventListener("verified", clearCaptchaError)
        return () => widget?.removeEventListener("verified", clearCaptchaError)
    }, [])

    function set(key, value) {
        setValues(current => ({...current, [key]: value}))
        setErrors(current => ({...current, [key]: undefined}))
    }

    async function submit(event) {
        event.preventDefault()
        const nextErrors = {}
        if (values.name.trim().length < 2) nextErrors.name = "Укажите имя"
        if (digits(values.phone).length < 10 || digits(values.phone).length > 12) nextErrors.phone = "Проверьте номер телефона"
        if (!values.consent) nextErrors.consent = "Необходимо согласие"

        const altcha = new FormData(event.currentTarget).get("altcha")
        if (typeof altcha !== "string" || !altcha) nextErrors.altcha = "Подтвердите, что вы не робот"
        setErrors(nextErrors)
        if (Object.keys(nextErrors).length) {
            const firstInvalid = ["name", "phone", "consent"].find(key => nextErrors[key])
            if (firstInvalid) event.currentTarget.querySelector(`#${CSS.escape(`${id}-${firstInvalid}`)}`)?.focus()
            else widgetRef.current?.focus()
            return
        }

        setStatus("sending")
        setServerError("")
        try {
            await api("/public/leads", {
                method: "POST",
                body: {...values, altcha},
            })
            setStatus("done")
        } catch (error) {
            setStatus("idle")
            setServerError(error.message)
            widgetRef.current?.reset?.()
        }
    }

    if (status === "done") {
        return <div className="lead-form__success" role="status"><strong>Заявка отправлена</strong><p>Администратор свяжется с вами по указанному номеру.</p>{onDone && <button type="button" onClick={onDone}>Закрыть</button>}</div>
    }

    return (
        <form className={`lead-form${compact ? " lead-form--compact" : ""}`} onSubmit={submit} noValidate>
            <div className="lead-form__row">
                <div className="lead-form__field">
                    <label htmlFor={`${id}-name`}>Имя</label>
                    <input id={`${id}-name`} autoComplete="name" value={values.name} onChange={event => set("name", event.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? `${id}-name-error` : undefined} required/>
                    {errors.name && <span id={`${id}-name-error`} className="lead-form__error">{errors.name}</span>}
                </div>
                <div className="lead-form__field">
                    <label htmlFor={`${id}-phone`}>Телефон</label>
                    <input id={`${id}-phone`} type="tel" autoComplete="tel" inputMode="tel" value={values.phone} onChange={event => set("phone", event.target.value)} placeholder="+7 900 000 00 00" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? `${id}-phone-error` : undefined} required/>
                    {errors.phone && <span id={`${id}-phone-error`} className="lead-form__error">{errors.phone}</span>}
                </div>
            </div>

            {!compact && <div className="lead-form__field">
                <label htmlFor={`${id}-course`}>Программа</label>
                <select id={`${id}-course`} value={values.course_slug} onChange={event => set("course_slug", event.target.value)}>
                    <option value="">Пока не выбрал, нужна консультация</option>
                    {courses?.map(item => <option value={item.slug} key={item.id}>{item.title}</option>)}
                </select>
            </div>}

            <label className="lead-form__consent" htmlFor={`${id}-consent`}><input id={`${id}-consent`} type="checkbox" checked={values.consent} onChange={event => set("consent", event.target.checked)} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? `${id}-consent-error` : undefined}/> <span>Согласен на обработку персональных данных в соответствии с <Link to="/privacy-policy">политикой обработки персональных данных</Link></span></label>
            {errors.consent && <span id={`${id}-consent-error`} className="lead-form__error">{errors.consent}</span>}

            <altcha-widget ref={widgetRef} tabIndex={0} challenge="/api/public/lead-challenge" language="ru" auto="onfocus" name="altcha" configuration='{"hideFooter":true,"hideLogo":true}'/>
            {errors.altcha && <span className="lead-form__error" role="alert">{errors.altcha}</span>}
            {serverError && <span className="lead-form__error" role="alert">{serverError}</span>}
            <button type="submit" className="public-button" disabled={status === "sending"}>{status === "sending" ? "Отправляем…" : "Отправить заявку"}</button>
        </form>
    )
}
