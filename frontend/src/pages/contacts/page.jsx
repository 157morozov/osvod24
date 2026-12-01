import {ChalkboardTeacher, Clock, EnvelopeSimple, MapPin, Phone, UsersThree} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import LeadForm from "../../components/ui/LeadForm.jsx"
import {usePublicData} from "../../scripts/usePublicData.js"

import "./style.css"

const mapCoordinates = "92.881372,55.980641"

function ContactCard({icon: Icon, children}) {
    return <div className="contacts-page__card">
        <span className="contacts-page__card-icon" aria-hidden="true"><Icon size={22}/></span>
        {children}
    </div>
}

export default function Contacts() {
    const {data: site, error, loading, retry} = usePublicData("/site")
    const mapPoint = encodeURIComponent(mapCoordinates)
    const mapUrl = `https://yandex.ru/maps/?ll=${mapPoint}&z=15`
    const mapEmbedUrl = `https://yandex.ru/map-widget/v1/?ll=${mapPoint}&z=15&pt=${mapPoint}%2Cpm2rdm`
    const emails = site?.emails?.filter(email => email !== site.email).join(", ")

    return (
        <DataBoundary loading={loading} error={error} skeleton="contacts" onRetry={retry}>
            <div className="public-page contacts-page">
                <div className="container" itemScope itemType="https://schema.org/EducationalOrganization">
                    <meta itemProp="name" content={site?.fullName || "ОСВОД 24"}/>
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Контакты"}]}/>
                    <header className="public-page__head"><h1 data-copy="contacts.pageTitle">Контакты</h1></header>
                    <div className="contacts-page__grid">
                        <div className="contacts-page__cards">
                            <ContactCard icon={Phone}>
                                <span className="contacts-page__card-label" data-copy="contacts.phoneLabel">Телефон и Max</span>
                                {site?.phoneHref && <strong><a href={site.phoneHref}>{site.phone}</a></strong>}
                                {site?.max && <small>Max: {site.max}</small>}
                            </ContactCard>
                            {site?.vk && <ContactCard icon={UsersThree}>
                                <span className="contacts-page__card-label" data-copy="contacts.vkLabel">Группа ВКонтакте</span>
                                <strong><a href={site.vk} target="_blank" rel="noopener noreferrer">{site.vk.replace(/^https?:\/\//, "")}</a></strong>
                            </ContactCard>}
                            <ContactCard icon={EnvelopeSimple}>
                                <span className="contacts-page__card-label" data-copy="contacts.emailLabel">Электронная почта</span>
                                {site?.email && <strong><a href={`mailto:${site.email}`}>{site.email}</a></strong>}
                                {emails && <small>{emails}</small>}
                            </ContactCard>
                            <ContactCard icon={Clock}>
                                <span className="contacts-page__card-label" data-copy="contacts.hoursLabel">Режим работы</span>
                                {site?.hours && <strong>{site.hours}</strong>}
                                <small data-copy="contacts.hoursNote">Суббота, воскресенье и праздники - выходной</small>
                            </ContactCard>
                            <ContactCard icon={MapPin}>
                                <span className="contacts-page__card-label" data-copy="contacts.officeLabel">Офис</span>
                                {site?.address && <strong>{site.address}</strong>}
                                <small data-copy="contacts.officeNote">Юридический адрес</small>
                            </ContactCard>
                            <ContactCard icon={ChalkboardTeacher}>
                                <span className="contacts-page__card-label" data-copy="contacts.classLabel">Учебный класс</span>
                                {site?.classAddress && <strong>{site.classAddress}</strong>}
                                <small data-copy="contacts.classNote">Место проведения занятий</small>
                            </ContactCard>
                        </div>
                        <div className="contacts-page__map">
                            <iframe title="Яндекс Карты: учебный класс в Красноярске" src={mapEmbedUrl} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade"/>
                            <div>
                                <span>Учебный класс</span>
                                {site?.classAddress && <strong>{site.classAddress}</strong>}
                                <a href={mapUrl} target="_blank" rel="noreferrer" className="public-button public-button--ghost"><span data-copy="contacts.mapLink">Открыть в Яндекс Картах</span> ↗</a>
                            </div>
                        </div>
                    </div>
                    <section className="contacts-page__bottom">
                        <div className="contacts-page__bottom-copy">
                            <h2 data-copy="contacts.title">Запись на обучение</h2>
                            <p>
                                {site?.phoneHref && <><span data-copy="contacts.beforePhone">Оставьте заявку, позвоните по номеру</span> <a href={site.phoneHref}>{site.phone}</a></>}
                                {site?.email && <>
                                    {site.phoneHref ? <> <span data-copy="contacts.beforeEmail">или напишите на</span></> : <span data-copy="contacts.emailOnly">Оставьте заявку или напишите на</span>} <a href={`mailto:${site.email}`}>{site.email}</a>
                                </>}
                                {site?.phoneHref || site?.email ? "." : <span data-copy="contacts.noContacts">Оставьте заявку.</span>} <span data-copy="contacts.afterEmail">Поможем выбрать программу и уточним ближайший набор.</span>
                            </p>
                        </div>
                        <div className="contacts-page__bottom-form"><LeadForm/></div>
                    </section>
                </div>
            </div>
        </DataBoundary>
    )
}
