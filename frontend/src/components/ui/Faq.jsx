import {Plus} from "@phosphor-icons/react"

import "./faq.css"

export default function Faq({items = [], openFirst = false, title = "Частые вопросы"}) {
    return <div className="public-faq">
        <h2>{title}</h2>
        <div className="public-faq__items">
            {items.map((item, index) => <details key={item.id ?? item.question} open={openFirst && index === 0 ? true : undefined}>
                <summary><span>{item.question}</span><span className="public-faq__icon" aria-hidden="true"><Plus size={20}/></span></summary>
                <p>{item.answer}</p>
            </details>)}
        </div>
    </div>
}
