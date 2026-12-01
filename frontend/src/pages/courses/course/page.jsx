import {useEffect} from "react"
import {Link, useParams} from "react-router"
import {ArrowRight, Buildings, FilePdf, Student, Timer, Waves} from "@phosphor-icons/react"

import {Breadcrumbs, CourseCard, DataBoundary} from "../../../components/ui/PublicPage.jsx"
import Faq from "../../../components/ui/Faq.jsx"
import Reveal from "../../../components/ui/Reveal.jsx"
import {useLead} from "../../../components/ui/LeadDialog.jsx"
import {usePublicBundle} from "../../../scripts/usePublicData.js"
import NotFound from "../../not-found/page.jsx"

import {resolveDirections} from "../directions.jsx"

import "./style.css"

const formatPrice = value => value > 0 ? `${new Intl.NumberFormat("ru-RU").format(value)} ₽` : "По запросу"

export default function Course() {
    const {slug} = useParams()
    const lead = useLead()
    const {data, error, loading, retry} = usePublicBundle([`/courses/${encodeURIComponent(slug)}`, "/category-overrides", "/courses", "/faq", "/site"])
    const course = data?.[0]
    const categories = resolveDirections(data?.[1])
    const allCourses = data?.[2] || []
    const faq = data?.[3] || []
    const site = data?.[4] || {}
    const category = categories.find(item => item.code === course?.category_code)
    const related = allCourses.filter(item => item.id !== course?.id && item.category_code === course?.category_code).slice(0, 3)

    useEffect(() => {
        if (course) document.title = `${course.title} / ${site.brand || "ОСВОД 24"}`
    }, [course, site.brand])

    if (error?.status === 404) return <NotFound/>

    return (
        <DataBoundary loading={loading} error={error} skeleton="course" onRetry={retry}>
            <div className="public-page course-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, {to: "/courses", label: "Обучение"}, ...(category ? [{to: `/courses?cat=${category.code}`, label: category.title}] : []), {label: course?.title || "Программа"}]}/>
                    <div className="course-page__top">
                        <div className="course-page__intro">
                            {category && <Link to={`/courses?cat=${category.code}`} className="course-page__category">{category.title}</Link>}
                            <h1>{course?.title}{course?.subtitle && <span className="course-page__subtitle">{course.subtitle}</span>}</h1>
                            {course?.short && <p className="public-page__intro">{course.short}</p>}
                            <div className="course-page__facts">
                                {course?.duration && <div><span><Timer size={16}/>Срок обучения</span><strong>{course.duration}</strong></div>}
                                {course?.format && <div><span><Student size={16}/>Форма обучения</span><strong>{course.format}</strong></div>}
                                {course?.practice != null && <div><span><Waves size={16}/>Практика на воде</span><strong>{course.practice ? `${formatPrice(course.practice)} за занятие` : "Не проводится"}</strong></div>}
                            </div>
                        </div>
                        <aside className="course-page__price">
                            <span>{course?.price ? "Стоимость для физических лиц" : "Стоимость"}</span>
                            <strong>{formatPrice(course?.price)}</strong>
                            {course?.price_company != null && <span className="course-page__company"><Buildings size={18}/>Для организаций: {formatPrice(course.price_company)}</span>}
                            <span>Набор в группы по мере формирования. Администратор подскажет ближайшую дату.</span>
                            <button type="button" onClick={() => lead.open(course.slug)} className="public-button">Записаться на обучение</button>
                            {site.phoneHref && <a href={site.phoneHref} className="course-page__phone">{site.phone}</a>}
                        </aside>
                    </div>
                    {course?.photo?.startsWith("/media/") && <figure className="course-page__image"><img src={course.photo} alt=""/></figure>}

                    {course?.intro && <Reveal as="section" className="course-page__section"><h2>О программе</h2><p>{course.intro}</p></Reveal>}

                    {course?.lists?.map((list, index) => <Reveal as="section" className="course-page__section" key={`${list.title}-${index}`}><h2>{list.title}</h2><ul>{list.items?.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul></Reveal>)}

                </div>
                {course?.documents?.length > 0 && <section className="course-page__documents-section"><div className="container"><h2>Документы программы</h2><div className="course-page__docs">{course.documents.map(item => <Link to={`/documents/${item.slug}`} key={item.id}><FilePdf size={28} aria-hidden="true"/><span>{item.title}</span><ArrowRight size={20} aria-hidden="true"/></Link>)}</div></div></section>}
                {faq.length > 0 && <section className="course-page__faq-section"><div className="container"><Faq items={faq.slice(0, 4)}/></div></section>}
                {related.length > 0 && <section className="course-page__related-section"><div className="container"><div className="public-page__head"><h2>Другие программы направления</h2><Link to="/courses" className="public-button public-button--ghost">Все программы</Link></div><div className="public-grid">{related.map(item => <CourseCard key={item.id} course={item} category={category}/>)}</div></div></section>}
            </div>
        </DataBoundary>
    )
}
