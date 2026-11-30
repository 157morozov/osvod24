import {Link} from "react-router"
import {FilePdf} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

export default function PrivacyPolicy() {
    const {data, error, loading, retry} = usePublicBundle(["/pages/privacy-policy", "/documents"])
    const sections = data?.[0] || []
    const documentData = data?.[1]?.find(item => item.title === "Политика обработки персональных данных")

    return (
        <DataBoundary loading={loading} error={error} skeleton="prose" onRetry={retry}>
            <div className="public-page privacy-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Политика обработки персональных данных"}]}/>
                    <header className="public-page__head"><h1>Политика обработки персональных данных</h1></header>
                    <article className="privacy-page__content">
                        {sections.map((section, index) => <section key={section.section_key}><h2>{index + 1}. {section.content.title}</h2><p>{section.content.text}</p></section>)}
                        {documentData && <Link className="privacy-page__document" to={`/documents/${documentData.slug}`}><FilePdf size={28} aria-hidden="true"/><span><strong>Политика обработки персональных данных</strong><small>Полная редакция в PDF</small></span></Link>}
                    </article>
                </div>
            </div>
        </DataBoundary>
    )
}
