import {Link} from "react-router"
import {DownloadSimple, Eye, FilePdf} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {usePublicData} from "../../scripts/usePublicData.js"

import "./style.css"

function DocumentGroup({code, documents, children}) {
    const items = (documents || []).filter(item => item.category_code === code)
    if (!items.length) return null

    return <section className="documents-page__group" aria-labelledby={`docs-${code}`}>
        {children}
        <div className="documents-page__list">
            {items.map(item => (
                <div key={item.id} className="documents-page__row">
                    <span className="documents-page__icon" aria-hidden="true"><FilePdf size={28}/></span>
                    <Link to={`/documents/${item.slug}`} className="documents-page__name">{item.title}</Link>
                    <span className="documents-page__actions">
                        <Link to={`/documents/${item.slug}`} className="documents-page__open"><Eye size={16}/> Открыть</Link>
                        {item.url && <a href={item.url} download aria-label={`Скачать «${item.title}»`}><DownloadSimple size={20}/></a>}
                    </span>
                </div>
            ))}
        </div>
    </section>
}

export default function Documents() {
    const {data: documents, error, loading, retry} = usePublicData("/documents")

    return (
        <DataBoundary loading={loading} error={error} skeleton="documents" onRetry={retry}>
            <div className="public-page documents-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Документы"}]}/>
                    <header className="public-page__head"><h1 data-copy="documents.title">Документы</h1></header>
                    {documents?.length ? <>
                        <DocumentGroup code="charter" documents={documents}>
                            <h2 id="docs-charter" data-copy="documents.categories.charter">Устав</h2>
                        </DocumentGroup>
                        <DocumentGroup code="license" documents={documents}>
                            <h2 id="docs-license" data-copy="documents.categories.license">Лицензия</h2>
                        </DocumentGroup>
                        <DocumentGroup code="rules" documents={documents}>
                            <h2 id="docs-rules" data-copy="documents.categories.rules">Правила распорядка</h2>
                        </DocumentGroup>
                        <DocumentGroup code="local" documents={documents}>
                            <h2 id="docs-local" data-copy="documents.categories.local">Локальные акты</h2>
                        </DocumentGroup>
                        <DocumentGroup code="paid" documents={documents}>
                            <h2 id="docs-paid" data-copy="documents.categories.paid">Платные услуги</h2>
                        </DocumentGroup>
                        <DocumentGroup code="report" documents={documents}>
                            <h2 id="docs-report" data-copy="documents.categories.report">Отчёты</h2>
                        </DocumentGroup>
                        <DocumentGroup code="program" documents={documents}>
                            <h2 id="docs-program" data-copy="documents.categories.program">Программы</h2>
                        </DocumentGroup>
                    </> : (
                        <div className="documents-page__empty">
                            <FilePdf size={40} aria-hidden="true"/>
                            <h2 data-copy="documents.empty">Документы пока не добавлены</h2>
                        </div>
                    )}
                </div>
            </div>
        </DataBoundary>
    )
}
