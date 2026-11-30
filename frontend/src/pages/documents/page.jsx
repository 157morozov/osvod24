import {Link} from "react-router"
import {DownloadSimple, Eye, FilePdf} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

export default function Documents() {
    const {data, error, loading, retry} = usePublicBundle(["/document-categories", "/documents"])
    const categories = data?.[0] || []
    const documents = data?.[1] || []

    const groups = categories.map(category => ({
        ...category,
        items: documents.filter(item => item.category_code === category.code),
    })).filter(group => group.items.length)

    return (
        <DataBoundary loading={loading} error={error} skeleton="documents" onRetry={retry}>
            <div className="public-page documents-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Документы"}]}/>
                    <header className="public-page__head"><h1>Документы</h1></header>
                    {groups.length ? groups.map(group => (
                        <section key={group.code} className="documents-page__group" aria-labelledby={`docs-${group.code}`}>
                            <h2 id={`docs-${group.code}`}>{group.title}</h2>
                            <div className="documents-page__list">
                                {group.items.map(item => (
                                    <div key={item.id} className="documents-page__row">
                                        <span className="documents-page__icon" aria-hidden="true"><FilePdf size={28}/></span>
                                        <Link to={`/documents/${item.slug}`} className="documents-page__name">{item.title}</Link>
                                        <span className="documents-page__actions"><Link to={`/documents/${item.slug}`} className="documents-page__open"><Eye size={16}/> Открыть</Link>{item.url && <a href={item.url} download aria-label={`Скачать «${item.title}»`}><DownloadSimple size={20}/></a>}</span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )) : (
                        <div className="documents-page__empty">
                            <FilePdf size={40} aria-hidden="true"/>
                            <h2>Документы пока не добавлены</h2>
                        </div>
                    )}
                </div>
            </div>
        </DataBoundary>
    )
}
