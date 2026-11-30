import {ChalkboardTeacher, Clock, EnvelopeSimple, MapPin, Phone, UsersThree} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import LeadForm from "../../components/ui/LeadForm.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

export default function Contacts() {
    const {data, error, loading, retry} = usePublicBundle(["/site", "/pages/contacts"])
    const site = data?.[0]
    const content = data?.[1]?.find(section => section.section_key === "intro")?.content
    const mapPoint = encodeURIComponent(site?.mapPoint || "")
    const mapUrl = `https://yandex.ru/maps/?ll=${mapPoint}&z=15`
    const mapEmbedUrl = `https://yandex.ru/map-widget/v1/?ll=${mapPoint}&z=15&pt=${mapPoint}%2Cpm2rdm`
    const contacts = [
        {label: "Телефон и Max", value: <a href={site?.phoneHref}>{site?.phone}</a>, note: site?.max ? `Max: ${site.max}` : null, icon: Phone},
        site?.vk && {label: "Группа ВКонтакте", value: <a href={site.vk} target="_blank" rel="noopener noreferrer">{site.vk.replace(/^https?:\/\//, "")}</a>, icon: UsersThree},
        {label: "Электронная почта", value: <a href={`mailto:${site?.email}`}>{site?.email}</a>, note: site?.emails?.filter(email => email !== site.email).join(", "), icon: EnvelopeSimple},
        {label: "Режим работы", value: site?.hours, note: content?.hoursNote, icon: Clock},
        {label: "Офис", value: site?.address, note: content?.officeNote, icon: MapPin},
        {label: "Учебный класс", value: site?.classAddress, note: content?.classNote, icon: ChalkboardTeacher},
    ].filter(Boolean)

    return (
        <DataBoundary loading={loading} error={error} skeleton="contacts" onRetry={retry}>
            <div className="public-page contacts-page">
                <div className="container" itemScope itemType="https://schema.org/EducationalOrganization">
                    <meta itemProp="name" content={site?.fullName || "ОСВОД 24"}/>
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Контакты"}]}/>
                    <header className="public-page__head"><h1>Контакты</h1></header>
                    <div className="contacts-page__grid">
                        <div className="contacts-page__cards">
                            {contacts.map(item => { const Icon = item.icon; return <div key={item.label} className="contacts-page__card"><span className="contacts-page__card-icon" aria-hidden="true"><Icon size={22}/></span><span className="contacts-page__card-label">{item.label}</span><strong>{item.value}</strong>{item.note && <small>{item.note}</small>}</div> })}
                        </div>
                        <div className="contacts-page__map">
                            <iframe title="Яндекс Карты: учебный класс в Красноярске" src={mapEmbedUrl} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade"/>
                            <div><span>Учебный класс</span><strong>{site?.classAddress}</strong><a href={mapUrl} target="_blank" rel="noreferrer" className="public-button public-button--ghost">Открыть в Яндекс Картах ↗</a></div>
                        </div>
                    </div>
                    <section className="contacts-page__bottom"><div className="contacts-page__bottom-copy"><h2>{content?.title}</h2><p>{content?.beforePhone} <a href={site?.phoneHref}>{site?.phone}</a> {content?.beforeEmail} <a href={`mailto:${site?.email}`}>{site?.email}</a>. {content?.afterEmail}</p></div><div className="contacts-page__bottom-form"><LeadForm/></div></section>
                </div>
            </div>
        </DataBoundary>
    )
}
