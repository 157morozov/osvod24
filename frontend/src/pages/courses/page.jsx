import {Link, useSearchParams} from "react-router"

import {Anchor, ArrowRight, Boat, Clock, Lifebuoy, Student} from "@phosphor-icons/react"

import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

const categoryIcons = {gims: Boat, river: Anchor, special: Lifebuoy}

export default function Courses() {
    const {data, error, loading, retry} = usePublicBundle(["/categories", "/courses"])
    const [params, setParams] = useSearchParams()
    const category = params.get("cat") || ""
    const categories = data?.[0] || []
    const courses = data?.[1] || []

    const visible = courses.filter(course => !category || course.category_code === category)

    function update(key, value) {
        const next = new URLSearchParams(params)
        if (value) next.set(key, value)
        else next.delete(key)
        setParams(next, {replace: true})
    }

    return (
        <DataBoundary loading={loading} error={error} skeleton="catalog" onRetry={retry}>
            <div className="public-page courses-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {label: "Обучение"}]}/>
                    <header className="public-page__head"><h1>Каталог обучения</h1></header>
                    <div className="courses-page__layout">
                        <aside className="courses-page__filters" aria-label="Фильтр по направлению">
                            {[{code: "", title: "Все программы"}, ...categories].map(item => {
                                const Icon = categoryIcons[item.code]
                                return <button key={item.code || "all"} type="button" aria-pressed={category === item.code} onClick={() => update("cat", item.code)}>
                                    {Icon ? <Icon size={20} aria-hidden="true"/> : <span className="courses-page__filter-dot" aria-hidden="true"/>}
                                    <span>{item.title}</span>
                                    <small>{item.code ? courses.filter(course => course.category_code === item.code).length : courses.length}</small>
                                </button>
                            })}
                        </aside>
                        {visible.length ? <div className="courses-page__rows">
                            {visible.map((course, index) => <Link key={course.id} to={`/courses/${course.slug}`} className="courses-page__row">
                                <span className="courses-page__row-num">{String(index + 1).padStart(2, "0")}</span>
                                <span className="courses-page__row-main"><strong>{course.title}</strong><small>{[course.subtitle, categories.find(item => item.code === course.category_code)?.title].filter(Boolean).join(" / ")}</small></span>
                                <span className="courses-page__row-fact">{course.duration && <><Clock size={16}/>{course.duration}</>}</span>
                                <span className="courses-page__row-fact">{course.format && <><Student size={16}/>{course.format}</>}</span>
                                <strong className="courses-page__row-price">{course.price ? `от ${new Intl.NumberFormat("ru-RU").format(course.price)} ₽` : "По запросу"}</strong>
                                <ArrowRight size={18} aria-hidden="true"/>
                            </Link>)}
                        </div> : <div className="courses-page__empty"><h2>{courses.length ? "В этом направлении пока нет программ" : "Программы пока не добавлены"}</h2>{courses.length > 0 && <button type="button" className="public-button public-button--ghost" onClick={() => setParams({}, {replace: true})}>Показать все программы</button>}</div>}
                    </div>
                </div>
            </div>
        </DataBoundary>
    )
}
