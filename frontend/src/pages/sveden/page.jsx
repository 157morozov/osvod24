import {Link, NavLink} from "react-router"
import {ArrowRight} from "@phosphor-icons/react"
import {useEffect, useRef} from "react"

import SvedenBlocks from "../../components/sveden-blocks/component.jsx"
import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

const svedenLayout = {
    common: [
        {
            type: "fields",
            items: [
                {value: "", prop: "fullName"},
                {value: "", prop: "shortName"},
                {value: "", prop: "regDate"},
                {value: "", prop: "uchredLaw"},
                {value: "", prop: "address"},
                {value: "", prop: "addressPlace"},
                {value: "", prop: "workTime"},
                {value: "", prop: "telephone"},
                {value: "", prop: "email"},
            ],
        },
        {type: "documents", ids: [], prop: "licenseDocLink"},
    ],
    struct: [
        {type: "text", text: ""},
        {type: "people", items: []},
        {type: "list", items: []},
    ],
    document: [
        {type: "documents", ids: []},
        {
            type: "fields",
            items: [
                {value: "", prop: "prescriptionDocLink"},
            ],
        },
    ],
    education: [
        {
            type: "fields",
            items: [
                {value: "", prop: "eduLevel"},
                {value: "", prop: "eduForm"},
                {value: "", prop: "learningTerm"},
                {value: "", prop: "eduChislen"},
                {value: "", prop: "language"},
                {value: ""},
            ],
        },
        {type: "list", items: []},
        {type: "documents", ids: []},
    ],
    eduStandarts: [
        {type: "text", text: ""},
    ],
    managers: [
        {type: "people", items: []},
    ],
    employees: [
        {type: "people", prop: "teachingStaff", items: []},
    ],
    objects: [
        {
            type: "fields",
            items: [
                {value: "", prop: "purposeCab"},
                {value: "", prop: "purposePrac"},
                {value: "", prop: "purposeFacil"},
                {value: "", prop: "purposeLibr"},
                {value: "", prop: "purposeSport"},
                {value: "", prop: "erList"},
                {value: "", prop: "hostelInfo"},
            ],
        },
    ],
    paid_edu: [
        {type: "documents", ids: []},
    ],
    budget: [
        {type: "text", text: ""},
    ],
    vacant: [
        {type: "text", text: ""},
    ],
    grants: [
        {
            type: "fields",
            items: [
                {value: "", prop: "grant"},
                {value: "", prop: "support"},
                {value: ""},
            ],
        },
    ],
    inter: [
        {type: "text", text: ""},
    ],
    catering: [
        {
            type: "fields",
            items: [
                {value: "", prop: "meals"},
                {value: "", prop: "health"},
            ],
        },
    ],
}

function SectionTitle({code}) {
    switch (code) {
        case "common": return <span data-copy="sveden.sections.common.title">Основные сведения</span>
        case "struct": return <span data-copy="sveden.sections.struct.title">Структура и органы управления образовательной организацией</span>
        case "document": return <span data-copy="sveden.sections.document.title">Документы</span>
        case "education": return <span data-copy="sveden.sections.education.title">Образование</span>
        case "eduStandarts": return <span data-copy="sveden.sections.eduStandarts.title">Образовательные стандарты и требования</span>
        case "managers": return <span data-copy="sveden.sections.managers.title">Руководство</span>
        case "employees": return <span data-copy="sveden.sections.employees.title">Педагогический состав</span>
        case "objects": return <span data-copy="sveden.sections.objects.title">Материально-техническое обеспечение и оснащенность образовательного процесса. Доступная среда</span>
        case "paid_edu": return <span data-copy="sveden.sections.paid_edu.title">Платные образовательные услуги</span>
        case "budget": return <span data-copy="sveden.sections.budget.title">Финансово-хозяйственная деятельность</span>
        case "vacant": return <span data-copy="sveden.sections.vacant.title">Вакантные места для приема (перевода) обучающихся</span>
        case "grants": return <span data-copy="sveden.sections.grants.title">Стипендии и меры поддержки обучающихся</span>
        case "inter": return <span data-copy="sveden.sections.inter.title">Международное сотрудничество</span>
        case "catering": return <span data-copy="sveden.sections.catering.title">Организация питания в образовательной организации</span>
        default: return null
    }
}

function blockHeading(code, index) {
    switch (`${code}:${index}`) {
        case "common:1": return <span data-copy="sveden.sections.common.blocks.1.title">Лицензия</span>
        case "struct:1": return <span data-copy="sveden.sections.struct.blocks.1.title">Руководители</span>
        case "struct:2": return <span data-copy="sveden.sections.struct.blocks.2.title">Учредители</span>
        case "education:1": return <span data-copy="sveden.sections.education.blocks.1.title">Реализуемые программы</span>
        case "education:2": return <span data-copy="sveden.sections.education.blocks.2.title">Образовательные программы</span>
        default: return null
    }
}

function FieldLabel({code, block, index}) {
    switch (`${code}:${block}:${index}`) {
        case "common:0:0": return <span data-copy="sveden.sections.common.blocks.0.items.0.label">Полное наименование</span>
        case "common:0:1": return <span data-copy="sveden.sections.common.blocks.0.items.1.label">Сокращённое наименование</span>
        case "common:0:2": return <span data-copy="sveden.sections.common.blocks.0.items.2.label">Дата создания</span>
        case "common:0:3": return <span data-copy="sveden.sections.common.blocks.0.items.3.label">Учредители</span>
        case "common:0:4": return <span data-copy="sveden.sections.common.blocks.0.items.4.label">Место нахождения</span>
        case "common:0:5": return <span data-copy="sveden.sections.common.blocks.0.items.5.label">Место осуществления образовательной деятельности</span>
        case "common:0:6": return <span data-copy="sveden.sections.common.blocks.0.items.6.label">Режим и график работы</span>
        case "common:0:7": return <span data-copy="sveden.sections.common.blocks.0.items.7.label">Телефон</span>
        case "common:0:8": return <span data-copy="sveden.sections.common.blocks.0.items.8.label">Электронная почта</span>
        case "document:1:0": return <span data-copy="sveden.sections.document.blocks.1.items.0.label">Предписания органов надзора</span>
        case "education:0:0": return <span data-copy="sveden.sections.education.blocks.0.items.0.label">Уровни образования</span>
        case "education:0:1": return <span data-copy="sveden.sections.education.blocks.0.items.1.label">Формы обучения</span>
        case "education:0:2": return <span data-copy="sveden.sections.education.blocks.0.items.2.label">Нормативный срок обучения</span>
        case "education:0:3": return <span data-copy="sveden.sections.education.blocks.0.items.3.label">Численность обучающихся за 2019 год</span>
        case "education:0:4": return <span data-copy="sveden.sections.education.blocks.0.items.4.label">Язык образования</span>
        case "education:0:5": return <span data-copy="sveden.sections.education.blocks.0.items.5.label">Календарные учебные графики</span>
        case "objects:0:0": return <span data-copy="sveden.sections.objects.blocks.0.items.0.label">Учебный кабинет</span>
        case "objects:0:1": return <span data-copy="sveden.sections.objects.blocks.0.items.1.label">Техника для практики</span>
        case "objects:0:2": return <span data-copy="sveden.sections.objects.blocks.0.items.2.label">Тренажёры</span>
        case "objects:0:3": return <span data-copy="sveden.sections.objects.blocks.0.items.3.label">Библиотека и учебные материалы</span>
        case "objects:0:4": return <span data-copy="sveden.sections.objects.blocks.0.items.4.label">Объекты спорта</span>
        case "objects:0:5": return <span data-copy="sveden.sections.objects.blocks.0.items.5.label">Электронные образовательные ресурсы</span>
        case "objects:0:6": return <span data-copy="sveden.sections.objects.blocks.0.items.6.label">Общежитие</span>
        case "grants:0:0": return <span data-copy="sveden.sections.grants.blocks.0.items.0.label">Стипендии</span>
        case "grants:0:1": return <span data-copy="sveden.sections.grants.blocks.0.items.1.label">Меры социальной поддержки</span>
        case "grants:0:2": return <span data-copy="sveden.sections.grants.blocks.0.items.2.label">Трудоустройство выпускников</span>
        case "catering:0:0": return <span data-copy="sveden.sections.catering.blocks.0.items.0.label">Питание</span>
        case "catering:0:1": return <span data-copy="sveden.sections.catering.blocks.0.items.1.label">Охрана здоровья</span>
        default: return null
    }
}

const sectionCodes = Object.keys(svedenLayout)

function fillSvedenBlocks(code, savedBlocks) {
    return svedenLayout[code].map((template, block) => {
        const saved = savedBlocks.find(item => item.type === template.type)
        const title = blockHeading(code, block)
        if (template.type === "fields") {
            return {...template, title, items: template.items.map((field, index) => ({
                ...field,
                label: <FieldLabel code={code} block={block} index={index}/>,
                value: saved?.items[index]?.value ?? field.value,
            }))}
        }
        if (template.type === "text") return {...template, title, text: saved?.text ?? template.text}
        if (template.type === "documents") return {...template, title, ids: saved?.ids ?? template.ids}
        return {...template, title, items: saved?.items ?? template.items}
    })
}

export default function Sveden({route}) {
    const tabsRef = useRef(null)
    const slug = route.path === "/sveden" ? null : route.path.split("/").at(-1)
    const currentSection = slug && svedenLayout[slug]
    const paths = slug ? [`/sveden/${slug}`, "/documents", ...(slug === "common" ? ["/site"] : [])] : ["/documents"]
    const {data, error, loading, retry} = usePublicBundle(paths)
    const blocks = currentSection ? fillSvedenBlocks(slug, data?.[0]?.blocks || []) : []
    const documents = data?.[1] || []
    const vk = slug === "common" ? data?.[2]?.vk : null
    const breadcrumbs = [
        {to: "/", label: "Главная"},
        ...(slug ? [{to: "/sveden", label: "Сведения об образовательной организации"}] : []),
        {label: slug ? <SectionTitle code={slug}/> : "Сведения об образовательной организации"},
    ]

    useEffect(() => {
        tabsRef.current?.querySelector(".is-active")?.scrollIntoView({block: "nearest", inline: "center"})
    }, [slug, loading])

    return (
        <DataBoundary loading={loading} error={error} skeleton="sveden" onRetry={retry}>
            <div className="public-page sveden-page">
                <div className="container">
                    <Breadcrumbs items={breadcrumbs}/>
                    <header className="public-page__head">
                        {currentSection ? <h1><SectionTitle code={slug}/></h1> : <h1 data-copy="sveden.title">Сведения об образовательной организации</h1>}
                    </header>
                    {currentSection ? <>
                        <nav ref={tabsRef} className="sveden-page__tabs" aria-label="Разделы сведений">
                            {sectionCodes.map(code => <NavLink key={code} to={`/sveden/${code}`} className={({isActive}) => isActive ? "is-active" : ""}><SectionTitle code={code}/></NavLink>)}
                        </nav>
                        <div className="sveden-page__content" itemScope itemType="https://schema.org/EducationalOrganization">
                            <SvedenBlocks
                                blocks={blocks}
                                documents={documents}
                                extraFields={vk ? [{label: <span data-copy="sveden.vkLabel">Группа ВКонтакте</span>, value: vk.replace(/^https?:\/\//, ""), href: vk}] : []}
                            />
                        </div>
                    </> : <div className="sveden-page__index">
                        {sectionCodes.map((code, index) => <Link to={`/sveden/${code}`} key={code}>
                            <span>{String(index + 1).padStart(2, "0")}</span>
                            <strong><SectionTitle code={code}/></strong>
                            <ArrowRight size={18} aria-hidden="true"/>
                        </Link>)}
                    </div>}
                </div>
            </div>
        </DataBoundary>
    )
}
