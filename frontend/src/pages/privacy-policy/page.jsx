import {Link} from "react-router"
import {FilePdf} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

export default function PrivacyPolicy() {
    const {data, error, loading, retry} = usePublicBundle(["/privacy-texts", "/documents"])
    const savedTexts = data?.[0] || {}
    const documentData = data?.[1]?.find(item => item.title === "Политика обработки персональных данных")

    return (
        <DataBoundary loading={loading} error={error} skeleton="prose" onRetry={retry}>
            <div className="public-page privacy-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Политика обработки персональных данных"}]}/>
                    <header className="public-page__head"><h1 data-copy="privacy.title">Политика обработки персональных данных</h1></header>
                    <article className="privacy-page__content">
                        <section>
                            <h2>1. <span data-copy="privacy.sections.general.title">Общие положения</span></h2>
                            {savedTexts.general != null ? <p>{savedTexts.general}</p> : <p data-copy="privacy.sections.general.text">Политика определяет порядок обработки персональных данных посетителей сайта ОСВОД 24 и меры по их защите в соответствии с Федеральным законом от 27.07.2006 № 152-ФЗ «О персональных данных». Оператор: Автономная некоммерческая организация дополнительного профессионального образования «Учебный центр объединения специалистов водников».</p>}
                        </section>
                        <section>
                            <h2>2. <span data-copy="privacy.sections.data.title">Какие данные мы обрабатываем</span></h2>
                            {savedTexts.data != null ? <p>{savedTexts.data}</p> : <p data-copy="privacy.sections.data.text">Имя и номер телефона, которые вы указываете в форме заявки, а также технические данные: IP-адрес, тип браузера и cookie, необходимые для работы сайта.</p>}
                        </section>
                        <section>
                            <h2>3. <span data-copy="privacy.sections.purpose.title">Цели обработки</span></h2>
                            {savedTexts.purpose != null ? <p>{savedTexts.purpose}</p> : <p data-copy="privacy.sections.purpose.text">Обратная связь по заявке, консультация по программам обучения, заключение договора об оказании образовательных услуг.</p>}
                        </section>
                        <section>
                            <h2>4. <span data-copy="privacy.sections.retention.title">Сроки хранения</span></h2>
                            {savedTexts.retention != null ? <p>{savedTexts.retention}</p> : <p data-copy="privacy.sections.retention.text">Данные заявки хранятся не дольше 12 месяцев с даты последнего обращения, если не заключён договор.</p>}
                        </section>
                        <section>
                            <h2>5. <span data-copy="privacy.sections.third-parties.title">Передача третьим лицам</span></h2>
                            {savedTexts["third-parties"] != null ? <p>{savedTexts["third-parties"]}</p> : <p data-copy="privacy.sections.third-parties.text">Мы не передаём данные третьим лицам, кроме случаев, предусмотренных законодательством Российской Федерации. Данные хранятся на серверах в России.</p>}
                        </section>
                        <section>
                            <h2>6. <span data-copy="privacy.sections.rights.title">Ваши права</span></h2>
                            {savedTexts.rights != null ? <p>{savedTexts.rights}</p> : <p data-copy="privacy.sections.rights.text">Вы можете запросить сведения об обработке ваших данных, потребовать их уточнения или удаления, написав на почту, указанную в разделе «Контакты».</p>}
                        </section>
                        {documentData && <Link className="privacy-page__document" to={`/documents/${documentData.slug}`}><FilePdf size={28} aria-hidden="true"/><span><strong>Политика обработки персональных данных</strong><small data-copy="privacy.pdfLabel">Полная редакция в PDF</small></span></Link>}
                    </article>
                </div>
            </div>
        </DataBoundary>
    )
}
