import {useEffect, useState} from "react"

import {useRoutesConfig} from "../../context/RoutesContext.jsx"
import {api} from "../../scripts/api.js"

import "./style.css"

async function upload(path, file) {
    const response = await fetch(`/api/admin${path}`, {
        method: path === "/images" ? "POST" : "PUT",
        credentials: "same-origin",
        headers: {"Content-Type": file.type},
        body: file,
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new Error(data?.detail || "Не удалось загрузить файл")
    return data
}

function Field({label, value, onChange, type = "text", required = false, rows}) {
    return <label className="admin-content__field"><span>{label}</span>{rows ? <textarea rows={rows} value={value ?? ""} onChange={event => onChange(event.target.value)} required={required}/> : <input type={type} value={value ?? ""} onChange={event => onChange(type === "number" ? (event.target.value === "" ? null : Number(event.target.value)) : event.target.value)} required={required}/>}</label>
}

const courseListTitles = [
    "Требования к слушателям",
    "Документы для зачисления",
    "Документы для экзамена в ГИМС",
]

const splitLines = text => text.split("\n").map(line => line.trim()).filter(Boolean)

function LinesField({label, value, onChange}) {
    return <Field
        label={`${label} (по одному пункту на строку)`}
        value={value.join("\n")}
        onChange={text => onChange(text.split("\n"))}
        rows={3}
    />
}

function CourseEditor({course, data, run, askDelete, onSelected}) {
    const [form, setForm] = useState(() => course ? {
        title: course.title, subtitle: course.subtitle, category_code: course.category_code,
        short: course.short, intro: course.intro, duration: course.duration, format: course.format,
        price: course.price, price_company: course.price_company, practice: course.practice,
        photo: course.photo, popular: course.popular,
        document_ids: course.documents.map(item => item.id), sort_order: course.sort_order,
    } : {
        title: "", subtitle: "", category_code: data.categories[0]?.code || "",
        short: "", intro: "", duration: "", format: "", price: null,
        price_company: null, practice: null, photo: "", popular: false,
        document_ids: [], sort_order: data.courses.length,
    })
    const [uploading, setUploading] = useState(false)
    const [listTexts, setListTexts] = useState(() => Object.fromEntries(courseListTitles.map(title => [
        title, course?.lists.find(list => list.title === title)?.items.join("\n") || "",
    ])))
    const set = (key, value) => setForm(current => ({...current, [key]: value}))

    async function imageChanged(event) {
        const file = event.target.files?.[0]
        if (!file) return
        setUploading(true)
        try {
            const result = await run(() => upload("/images", file), false)
            set("photo", result.url)
        } catch { /* сообщение уже показано панелью */ }
        finally {setUploading(false)}
    }

    function save(event) {
        event.preventDefault()
        const path = course ? `/admin/courses/${course.slug}` : "/admin/courses"
        const lists = courseListTitles
            .map(title => ({title, items: splitLines(listTexts[title])}))
            .filter(list => list.items.length)
        run(() => api(path, {method: course ? "PUT" : "POST", body: {...form, lists}}), true, saved => onSelected(saved.slug)).catch(() => {})
    }

    function remove() {
        askDelete(`Программа «${course.title}» и её адрес будут удалены.`, () =>
            run(() => api(`/admin/courses/${course.slug}`, {method: "DELETE"}), true, () => onSelected(null)).catch(() => {})
        )
    }

    return <form className="admin-content__editor" onSubmit={save}>
        <h3>{course ? "Редактировать программу" : "Новая программа"}</h3>
        {course && <p className="admin-content__slug">URL: /courses/{course.slug}. При изменении заголовка адрес сохраняется</p>}
        <Field label="Название" value={form.title} onChange={value => set("title", value)} required/>
        <Field label="Подзаголовок" value={form.subtitle} onChange={value => set("subtitle", value)}/>
        <label className="admin-content__field">
            <span>Направление</span>
            <select value={form.category_code} onChange={event => set("category_code", event.target.value)}>
                {data.categories.map(item => <option key={item.code} value={item.code}>{item.title}</option>)}
            </select>
        </label>
        <Field label="Краткое описание" value={form.short} onChange={value => set("short", value)} rows={3}/>
        <Field label="Описание программы" value={form.intro} onChange={value => set("intro", value)} rows={5}/>
        <div className="admin-content__row">
            <Field label="Срок обучения" value={form.duration} onChange={value => set("duration", value)}/>
            <Field label="Форма обучения" value={form.format} onChange={value => set("format", value)}/>
        </div>
        <div className="admin-content__row">
            <Field label="Цена для физлиц, ₽" type="number" value={form.price} onChange={value => set("price", value)}/>
            <Field label="Цена для организаций, ₽" type="number" value={form.price_company} onChange={value => set("price_company", value)}/>
            <Field label="Практика, ₽" type="number" value={form.practice} onChange={value => set("practice", value)}/>
        </div>
        <div className="admin-content__row">
            <Field label="Порядок показа" type="number" value={form.sort_order} onChange={value => set("sort_order", value)} required/>
            <label className="admin-content__check">
                <input type="checkbox" checked={form.popular} onChange={event => set("popular", event.target.checked)}/>
                Популярная программа на главной
            </label>
        </div>
        <label className="admin-content__field">
            <span>Изображение (PNG, JPEG, WebP)</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={imageChanged}/>
        </label>
        {uploading && <span>Загружаем изображение…</span>}
        {form.photo?.startsWith("/media/") && <img className="admin-content__preview" src={form.photo} alt="Текущее изображение программы"/>}
        <details className="admin-content__details">
            <summary>Требования и списки документов</summary>
            {courseListTitles.map(title => <Field
                key={title}
                label={`${title} (по одному пункту на строку)`}
                value={listTexts[title]}
                onChange={value => setListTexts(current => ({...current, [title]: value}))}
                rows={3}
            />)}
        </details>
        <details className="admin-content__details">
            <summary>Связанные документы ({form.document_ids.length})</summary>
            <DocumentPicker documents={data.documents} ids={form.document_ids} onChange={ids => set("document_ids", ids)}/>
        </details>
        <div className="admin-content__actions">
            <button type="submit" className="public-button" disabled={uploading}>Сохранить программу</button>
            {course && <button type="button" className="admin-content__danger" onClick={remove}>Удалить программу</button>}
        </div>
    </form>
}

function Courses({data, run, askDelete, selected, onSelected}) {
    const currentSlug = selected === null ? data.courses[0]?.slug || "" : selected
    const course = data.courses.find(item => item.slug === currentSlug)
    return <section className="admin-page__panel admin-content"><h2>Программы обучения</h2><div className="admin-content__selector"><label>Выберите программу<select value={currentSlug} onChange={event => onSelected(event.target.value)}><option value="">Новая программа</option>{data.courses.map(item => <option key={item.id} value={item.slug}>{item.title}</option>)}</select></label><button type="button" className="public-button public-button--ghost" onClick={() => onSelected("")}>Добавить</button></div>{currentSlug && !course ? <p>Обновляем данные программы…</p> : <CourseEditor key={currentSlug} course={course} data={data} run={run} askDelete={askDelete} onSelected={onSelected}/>}</section>
}

function DocumentEditor({document, data, run, askDelete, onSelected}) {
    const [form, setForm] = useState(() => document ? {
        title: document.title, category_code: document.category_code,
        published_at: document.published_at, text_content: document.text_content || "", signed: document.signed,
    } : {title: "", category_code: data.documentCategories[0]?.code || "", published_at: "", text_content: "", signed: false})
    const [file, setFile] = useState(null)
    const set = (key, value) => setForm(current => ({...current, [key]: value}))

    function save(event) {
        event.preventDefault()
        run(async () => {
            const saved = await api(document ? `/admin/documents/${document.slug}` : "/admin/documents", {method: document ? "PUT" : "POST", body: form})
            if (file) await upload(`/documents/${saved.slug}/file`, file)
            return saved
        }, true, saved => onSelected(saved.slug)).catch(() => {})
    }

    return <form className="admin-content__editor" onSubmit={save}><h3>{document ? "Редактировать документ" : "Новый документ"}</h3>{document && <p className="admin-content__slug">URL: /documents/{document.slug}. При изменении заголовка адрес сохраняется</p>}<Field label="Название" value={form.title} onChange={value => set("title", value)} required/><label className="admin-content__field"><span>Постоянный раздел</span><select value={form.category_code} onChange={event => set("category_code", event.target.value)}>{data.documentCategories.map(item => <option key={item.code} value={item.code}>{item.title}</option>)}</select></label><Field label="Дата публикации" type="date" value={form.published_at} onChange={value => set("published_at", value)}/><Field label="Полный текст документа для чтения без PDF" value={form.text_content} onChange={value => set("text_content", value)} rows={12}/><p className="admin-content__hint">Для сканированного PDF внесите сюда весь текст документа. Он появится на публичной странице.</p><label className="admin-content__check"><input type="checkbox" checked={form.signed} onChange={event => set("signed", event.target.checked)}/>Документ имеет действительную электронную подпись</label><label className="admin-content__field"><span>{document?.url ? "Заменить PDF" : "Загрузить PDF"}</span><input type="file" accept="application/pdf" onChange={event => setFile(event.target.files?.[0] || null)}/></label>{document?.url && <a href={document.url} target="_blank" rel="noreferrer">Текущий PDF ↗</a>}<div className="admin-content__actions"><button type="submit" className="public-button">Сохранить документ</button>{document && <button type="button" className="admin-content__danger" onClick={() => askDelete(`Документ «${document.title}» и ссылки на него будут удалены.`, () => run(() => api(`/admin/documents/${document.slug}`, {method: "DELETE"}), true, () => onSelected(null)).catch(() => {}))}>Удалить документ</button>}</div></form>
}

function Documents({data, run, askDelete, selected, onSelected}) {
    const currentSlug = selected === null ? data.documents[0]?.slug || "" : selected
    const document = data.documents.find(item => item.slug === currentSlug)
    return <section className="admin-page__panel admin-content"><h2>Документы</h2><div className="admin-content__selector"><label>Выберите документ<select value={currentSlug} onChange={event => onSelected(event.target.value)}><option value="">Новый документ</option>{data.documents.map(item => <option key={item.id} value={item.slug}>{item.title}</option>)}</select></label><button type="button" className="public-button public-button--ghost" onClick={() => onSelected("")}>Добавить</button></div>{currentSlug && !document ? <p>Обновляем данные документа…</p> : <DocumentEditor key={currentSlug} document={document} data={data} run={run} askDelete={askDelete} onSelected={onSelected}/>}</section>
}

function FaqItem({item, run, askDelete, order, onSelected}) {
    const [form, setForm] = useState({
        question: item?.question || "",
        answer: item?.answer || "",
        sort_order: item?.sort_order ?? order,
    })
    const set = (key, value) => setForm(current => ({...current, [key]: value}))

    function save(event) {
        event.preventDefault()
        run(() => api(item ? `/admin/faq/${item.id}` : "/admin/faq", {
            method: item ? "PUT" : "POST",
            body: form,
        }), true, saved => onSelected(String(saved.id))).catch(() => {})
    }

    function remove() {
        askDelete("Вопрос и ответ будут удалены.", () =>
            run(() => api(`/admin/faq/${item.id}`, {method: "DELETE"}), true, () => onSelected(null)).catch(() => {})
        )
    }

    return <form className="admin-content__editor" onSubmit={save}>
        <Field label="Вопрос" value={form.question} onChange={value => set("question", value)} required/>
        <Field label="Ответ" value={form.answer} onChange={value => set("answer", value)} rows={4} required/>
        <Field label="Порядок показа" value={form.sort_order} type="number" onChange={value => set("sort_order", value)} required/>
        <div className="admin-content__actions">
            <button type="submit" className="public-button">Сохранить вопрос</button>
            {item && <button type="button" className="admin-content__danger" onClick={remove}>Удалить вопрос</button>}
        </div>
    </form>
}

function Faq({data, run, askDelete, selected, onSelected}) {
    const item = selected === null ? data.faq[0] : data.faq.find(question => String(question.id) === selected)
    const nextOrder = Math.max(-1, ...data.faq.map(question => question.sort_order)) + 1
    return <section className="admin-page__panel admin-content">
        <h2>Вопросы и ответы</h2>
        <div className="admin-content__selector">
            <label>Выберите вопрос
                <select value={item?.id ?? ""} onChange={event => onSelected(event.target.value)}>
                    <option value="">Новый вопрос</option>
                    {data.faq.map(question => <option key={question.id} value={question.id}>{question.question}</option>)}
                </select>
            </label>
            <button type="button" className="public-button public-button--ghost" onClick={() => onSelected("")}>Добавить</button>
        </div>
        <FaqItem key={item?.id ?? "new"} item={item} run={run} askDelete={askDelete} order={nextOrder} onSelected={onSelected}/>
    </section>
}

function CategoryEditor({category, run}) {
    const [form, setForm] = useState({title: category.title, hint: category.hint, sort_order: category.sort_order})
    const set = (key, value) => setForm(current => ({...current, [key]: value}))

    function save(event) {
        event.preventDefault()
        run(() => api(`/admin/categories/${category.code}`, {method: "PUT", body: form})).catch(() => {})
    }

    return <form className="admin-content__editor" onSubmit={save}>
        <h3>{category.title}</h3>
        <Field label="Название" value={form.title} onChange={value => set("title", value)} required/>
        <Field label="Описание" value={form.hint} onChange={value => set("hint", value)} rows={3}/>
        <Field label="Порядок показа" value={form.sort_order} type="number" onChange={value => set("sort_order", value)} required/>
        <div><button type="submit" className="public-button">Сохранить направление</button></div>
    </form>
}

function Categories({data, run}) {
    return <section className="admin-page__panel admin-content">
        <h2>Направления обучения</h2>
        {data.categories.map(category => <CategoryEditor key={category.code} category={category} run={run}/>)}
    </section>
}

function HomePhoto({data, run}) {
    const currentImage = data.home.find(section => section.section_key === "hero")?.content.image
    const [file, setFile] = useState(null)
    const [saving, setSaving] = useState(false)

    async function save(event) {
        event.preventDefault()
        if (!file || saving) return
        setSaving(true)
        try {
            await run(async () => {
                const {url} = await upload("/images", file)
                return api("/admin/home/image", {method: "PUT", body: {image: url}})
            })
        } catch { /* сообщение показано в панели */ }
        finally {setSaving(false)}
    }

    return <section className="admin-page__panel admin-content">
        <h2>Фото главной</h2>
        <form className="admin-content__editor" onSubmit={save}>
            {currentImage && <img className="admin-content__preview" src={currentImage} alt="Текущее фото главной страницы"/>}
            <label className="admin-content__field">
                <span>Новое фото (PNG, JPEG, WebP)</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setFile(event.target.files?.[0] || null)}/>
            </label>
            <div><button type="submit" className="public-button" disabled={!file || saving}>{saving ? "Сохраняем…" : "Сохранить фото"}</button></div>
        </form>
    </section>
}

function PrivacyEditor({sections, run}) {
    const [texts, setTexts] = useState(() => Object.fromEntries(sections.map(section => [
        section.section_key, section.content.text,
    ])))

    function save(event) {
        event.preventDefault()
        run(() => api("/admin/pages/privacy-policy", {method: "PUT", body: texts})).catch(() => {})
    }

    return <section className="admin-page__panel admin-content">
        <h2>Политика обработки персональных данных</h2>
        <form className="admin-content__editor" onSubmit={save}>
            {sections.map((section, index) => <Field
                key={section.section_key}
                label={`${index + 1}. ${section.content.title}`}
                value={texts[section.section_key]}
                onChange={text => setTexts(current => ({...current, [section.section_key]: text}))}
                rows={5}
                required
            />)}
            <div><button type="submit" className="public-button">Сохранить политику</button></div>
        </form>
    </section>
}

const contactFields = [
    ["city", "Город"],
    ["address", "Адрес офиса"],
    ["classAddress", "Адрес учебного класса"],
    ["phone", "Телефон", "tel"],
    ["email", "Основная почта", "email"],
    ["max", "Мессенджер Max"],
    ["vk", "Ссылка на группу ВКонтакте", "url"],
    ["hours", "Режим работы"],
]
const organizationFields = [
    ["fullName", "Полное наименование"],
    ["shortName", "Краткое наименование"],
    ["regDate", "Дата создания", "date"],
    ["ogrn", "ОГРН"],
]

function Site({data, run}) {
    const site = data.site
    const [form, setForm] = useState(() => ({
        ...Object.fromEntries([...contactFields, ...organizationFields].map(([key]) => [key, site[key] || ""])),
        emails: (site.emails || []).filter(email => email !== site.email),
        founders: site.founders || [],
        license: {number: site.license?.number || "", issuer: site.license?.issuer || "", docId: site.licenseDocumentSlug ? site.license.docId : null},
    }))
    const licenseDocuments = data.documents.filter(document => document.category_code === "license")
    const set = (key, value) => setForm(current => ({...current, [key]: value}))
    const setLicense = (key, value) => setForm(current => ({...current, license: {...current.license, [key]: value}}))

    function save(event) {
        event.preventDefault()
        run(() => api("/admin/site", {method: "PUT", body: form})).catch(() => {})
    }

    return <section className="admin-page__panel admin-content">
        <h2>Контакты и организация</h2>
        <form className="admin-content__editor" onSubmit={save}>
            <h3>Контакты</h3>
            {contactFields.map(([key, label, type]) => <Field key={key} label={label} type={type} value={form[key]} onChange={value => set(key, value)}/>)}
            <LinesField label="Дополнительная почта" value={form.emails} onChange={value => set("emails", value)}/>
            <h3>Реквизиты</h3>
            {organizationFields.map(([key, label, type]) => <Field key={key} label={label} type={type} value={form[key]} onChange={value => set(key, value)}/>)}
            <LinesField label="Учредители" value={form.founders} onChange={value => set("founders", value)}/>
            <h3>Лицензия</h3>
            <Field label="Номер" value={form.license.number} onChange={value => setLicense("number", value)}/>
            <Field label="Кем выдана" value={form.license.issuer} onChange={value => setLicense("issuer", value)}/>
            <label className="admin-content__field">
                <span>Документ лицензии</span>
                <select value={form.license.docId ?? ""} onChange={event => setLicense("docId", event.target.value ? Number(event.target.value) : null)}>
                    <option value="">Не выбран</option>
                    {licenseDocuments.map(document => <option key={document.id} value={document.id}>{document.title}</option>)}
                </select>
            </label>
            <div><button type="submit" className="public-button">Сохранить данные организации</button></div>
        </form>
    </section>
}

function DocumentPicker({documents, ids, onChange, label = "Связанные документы"}) {
    return <fieldset className="admin-content__docs">
        <legend>{label}</legend>
        {documents.length ? documents.map(document => <label key={document.id}>
            <input
                type="checkbox"
                checked={ids.includes(document.id)}
                onChange={event => onChange(event.target.checked ? [...ids, document.id] : ids.filter(id => id !== document.id))}
            />
            {document.title}
        </label>) : <p>Сначала добавьте документ в разделе «Документы».</p>}
    </fieldset>
}

function PeopleFields({block, onChange, section}) {
    const update = (index, key, value) => onChange({
        ...block,
        items: block.items.map((person, position) => position === index ? {...person, [key]: value} : person),
    })

    function add() {
        onChange({
            ...block,
            items: [...block.items, {name: "", post: "", details: [], ...(section === "managers" ? {prop: "rucovodstvo"} : {})}],
        })
    }

    return <fieldset className="admin-content__people">
        <legend>{block.title || (section === "managers" ? "Руководители" : "Педагогический состав")}</legend>
        {block.items.map((person, index) => <div key={index} className="admin-content__person">
            <Field label="ФИО" value={person.name} onChange={value => update(index, "name", value)} required/>
            <Field label="Должность" value={person.post} onChange={value => update(index, "post", value)}/>
            <LinesField label="Дополнительные сведения" value={person.details || []} onChange={value => update(index, "details", value)}/>
            <div><button type="button" className="admin-content__danger" onClick={() => onChange({...block, items: block.items.filter((_, position) => position !== index)})}>Убрать из списка</button></div>
        </div>)}
        <div><button type="button" className="public-button public-button--ghost" onClick={add}>Добавить человека</button></div>
    </fieldset>
}

function SvedenFields({block, onChange, section, documents}) {
    if (block.type === "fields") return block.items.map((field, index) => <Field
        key={field.prop || field.label}
        label={field.label}
        value={field.value}
        onChange={value => onChange({...block, items: block.items.map((item, position) => position === index ? {...item, value} : item)})}
        rows={3}
    />)
    if (block.type === "text") return <Field label={block.title || "Текст подраздела"} value={block.text} onChange={text => onChange({...block, text})} rows={7}/>
    if (block.type === "list") {
        if (section === "struct") return <p>Список учредителей берётся из раздела «Контакты и организация».</p>
        return <LinesField label={block.title} value={block.items} onChange={items => onChange({...block, items})}/>
    }
    if (block.type === "documents") return <DocumentPicker label={block.title} documents={documents} ids={block.ids} onChange={ids => onChange({...block, ids})}/>
    if (block.type === "people") return <PeopleFields block={block} onChange={onChange} section={section}/>
    return null
}

function Sveden({data, run}) {
    const {routes} = useRoutesConfig()
    const sections = routes.filter(item => item.path.startsWith("/sveden/"))
    const [selected, setSelected] = useState("common")
    const [blocks, setBlocks] = useState(null)
    const [error, setError] = useState("")

    useEffect(() => {
        if (selected === "common") return
        let active = true
        api(`/public/sveden/${selected}`).then(result => {
            if (active) setBlocks(result.blocks)
        }).catch(error => {
            if (active) setError(error.message)
        })
        return () => {active = false}
    }, [selected])

    function select(event) {
        setSelected(event.target.value)
        setBlocks(null)
        setError("")
    }

    function save(event) {
        event.preventDefault()
        const cleaned = blocks.map(block => {
            if (block.type === "list") return {...block, items: splitLines(block.items.join("\\n"))}
            if (block.type === "people") return {...block, items: block.items.map(person => ({
                ...person, details: splitLines((person.details || []).join("\\n")),
            }))}
            return block
        })
        run(() => api(`/admin/sveden/${selected}`, {method: "PUT", body: {blocks: cleaned}}), false,
            saved => setBlocks(current => current === blocks ? saved.blocks : current)).catch(() => {})
    }

    return <section className="admin-page__panel admin-content">
        <h2>Сведения об образовательной организации</h2>
        <div className="admin-content__selector">
            <label>Выберите подраздел
                <select value={selected} onChange={select}>
                    {sections.map(section => <option key={section.path} value={section.path.split("/").at(-1)}>{section.title}</option>)}
                </select>
            </label>
        </div>
        {selected === "common" ? <p>Основные сведения и лицензия редактируются в разделе «Контакты и организация».</p>
            : error ? <p role="alert">{error}</p>
            : !blocks ? <p>Загружаем подраздел…</p>
            : <form className="admin-content__editor" onSubmit={save}>
                {blocks.map((block, index) => <SvedenFields
                    key={block.type}
                    block={block}
                    section={selected}
                    documents={data.documents}
                    onChange={value => setBlocks(current => current.map((item, position) => position === index ? value : item))}
                />)}
                <div><button type="submit" className="public-button">Сохранить подраздел</button></div>
            </form>}
    </section>
}

export default function AdminContent({tab, data, run, askDelete, selected, onSelected}) {
    if (tab === "courses") return <Courses data={data} run={run} askDelete={askDelete} selected={selected} onSelected={onSelected}/>
    if (tab === "documents") return <Documents data={data} run={run} askDelete={askDelete} selected={selected} onSelected={onSelected}/>
    if (tab === "categories") return <Categories data={data} run={run}/>
    if (tab === "faq") return <Faq data={data} run={run} askDelete={askDelete} selected={selected} onSelected={onSelected}/>
    if (tab === "home") return <HomePhoto data={data} run={run}/>
    if (tab === "privacy") return <PrivacyEditor sections={data.privacy} run={run}/>
    if (tab === "contacts") return <Site data={data} run={run}/>
    if (tab === "sveden") return <Sveden data={data} run={run}/>
    return null
}
