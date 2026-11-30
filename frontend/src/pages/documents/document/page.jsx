import {useEffect} from "react"
import {Link, useParams} from "react-router"
import {DownloadSimple, FilePdf} from "@phosphor-icons/react"

import PdfViewer from "../../../components/docs/PdfViewer.jsx"
import {Breadcrumbs, DataBoundary} from "../../../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../../../scripts/usePublicData.js"
import NotFound from "../../not-found/page.jsx"

import "./style.css"

export default function Document() {
    const {slug} = useParams()
    const {data, error, loading, retry} = usePublicBundle([`/documents/${encodeURIComponent(slug)}`, "/documents"])
    const documentData = data?.[0]
    const documents = data?.[1] || []
    const related = documents.filter(item => item.id !== documentData?.id && item.category_code === documentData?.category_code).slice(0, 5)
    const others = related.length ? related : documents.filter(item => item.id !== documentData?.id).slice(0, 4)
    const fileName = documentData?.url?.split("/").at(-1) || "document.pdf"

    useEffect(() => {
        if (documentData) document.title = `${documentData.title} / ОСВОД 24`
    }, [documentData])

    if (error?.status === 404) return <NotFound/>

    return (
        <DataBoundary loading={loading} error={error} skeleton="document" onRetry={retry}>
            <div className="public-page document-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {to: "/documents", label: "Документы"}, {label: documentData?.title || "Документ"}]}/>
                    <header className="document-page__head">
                        <h1>{documentData?.title}</h1>
                        {documentData?.url && <a className="public-button" href={documentData.url} download={fileName}><DownloadSimple size={18}/>Скачать PDF</a>}
                    </header>
                    <div className="document-page__layout">
                        {documentData?.url ? <PdfViewer key={documentData.url} url={documentData.url} title={documentData.title} fileName={fileName}/> : <div className="document-page__missing">Файл документа пока не загружен.</div>}
                        <aside className="document-page__aside" aria-label="Другие документы раздела">
                            <h2>{related.length ? "В этом разделе" : "Другие документы"}</h2>
                            {others.map(item => <Link key={item.id} to={`/documents/${item.slug}`}><FilePdf size={22}/><span>{item.title}</span></Link>)}
                            <Link to="/documents" className="public-button public-button--ghost">Все документы</Link>
                        </aside>
                    </div>
                    {documentData?.text_content?.trim() && <section className="document-page__text" aria-labelledby="document-text-heading">
                        <h2 id="document-text-heading">Текст документа</h2>
                        <div>{documentData.text_content}</div>
                    </section>}
                </div>
            </div>
        </DataBoundary>
    )
}
