import {Link} from "react-router"
import {ArrowRight, FilePdf, Info} from "@phosphor-icons/react"

import "./style.css"

export default function SvedenBlocks({blocks = [], documents = [], extraFields = []}) {
    const documentById = new Map(documents.map(document => [document.id, document]))
    const firstFieldsIndex = blocks.findIndex(block => block.type === "fields")
    const visibleBlocks = blocks.map((block, index) => {
        if (block.type === "documents") return {...block, linkedDocuments: block.ids?.map(id => documentById.get(id)).filter(Boolean) || []}
        if (index === firstFieldsIndex && extraFields.length) {
            return {...block, items: [...(block.items || []), ...extraFields]}
        }
        return block
    }).filter(block => {
        if (block.type === "documents") return block.linkedDocuments.length > 0
        if (block.type === "text") return Boolean(block.text?.trim())
        return Boolean(block.items?.length)
    })

    if (!visibleBlocks.length) return <div className="sveden-blocks__empty"><Info size={24}/><p data-copy="sveden.empty">В этом разделе пока нет сведений.</p></div>

    return (
        <div className="sveden-blocks">
            {visibleBlocks.map((block, index) => (
                <section key={`${block.type}-${index}`} className="sveden-blocks__section">
                    {block.title && <h2>{block.title}</h2>}
                    {block.type === "text" && <p>{block.text}</p>}
                    {block.type === "fields" && <dl className="sveden-blocks__fields">{block.items?.map((field, fieldIndex) => <div key={field.prop || fieldIndex}><dt>{field.label}</dt><dd itemProp={field.prop}>{field.href ? <a href={field.href} target="_blank" rel="noopener noreferrer">{field.value}</a> : field.value}</dd></div>)}</dl>}
                    {block.type === "list" && <ul className="sveden-blocks__list">{block.items?.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul>}
                    {block.type === "people" && <ul className="sveden-blocks__people">{block.items?.map((person, personIndex) => <li key={`${person.name}-${personIndex}`} itemProp={person.prop || block.prop} itemScope><span className="sveden-blocks__avatar" aria-hidden="true">{person.name.split(" ").slice(0, 2).map(part => part[0]).join("")}</span><div className="sveden-blocks__person-text"><strong itemProp="fio">{person.name}</strong>{person.post && <span itemProp="post">{person.post}</span>}{person.details?.map((detail, detailIndex) => <small key={`${detail}-${detailIndex}`}>{detail}</small>)}</div></li>)}</ul>}
                    {block.type === "documents" && <ul className="sveden-blocks__documents">{block.linkedDocuments.map(document => <li key={document.id}><Link to={`/documents/${document.slug}`} itemProp={block.prop}><FilePdf size={22} aria-hidden="true"/><span>{document.title}</span><ArrowRight size={18} aria-hidden="true"/></Link></li>)}</ul>}
                </section>
            ))}
        </div>
    )
}
