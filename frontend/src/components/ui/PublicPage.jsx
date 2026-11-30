import {Link} from "react-router"
import {CaretRight} from "@phosphor-icons/react"
import {Fragment} from "react"

import {PageSkeleton} from "../services/Skeleton.jsx"

import "./public-page.css"

export function Breadcrumbs({items}) {
    return (
        <nav aria-label="Навигационная цепочка" className="public-breadcrumbs">
            <ol itemScope itemType="https://schema.org/BreadcrumbList">
                {items.map((item, index) => (
                    <Fragment key={`${item.label}-${index}`}>
                        <li itemProp="itemListElement" itemScope itemType="https://schema.org/ListItem">
                            {item.to && index < items.length - 1 ? <Link to={item.to} itemProp="item"><span itemProp="name">{item.label}</span></Link> : <span itemProp="name" aria-current="page">{item.label}</span>}
                            <meta itemProp="position" content={String(index + 1)}/>
                        </li>
                        {index < items.length - 1 && <li className="public-breadcrumbs__sep" aria-hidden="true"><CaretRight size={12}/></li>}
                    </Fragment>
                ))}
            </ol>
        </nav>
    )
}

export function DataBoundary({loading, error, skeleton = "default", onRetry, children}) {
    if (loading) return <PageSkeleton variant={skeleton}/>
    if (error) {
        return (
            <div className="public-page public-page--error">
                <div className="container">
                    <h1>Не удалось загрузить данные</h1>
                    <p role="alert">{error.message}</p>
                    <button type="button" className="public-button" onClick={onRetry || (() => window.location.reload())}>Повторить загрузку</button>
                </div>
            </div>
        )
    }
    return children
}

export function CourseCard({course, category}) {
    return (
        <Link className="public-course-card" to={`/courses/${course.slug}`}>
            {course.photo?.startsWith("/media/") && <span className="public-course-card__image">
                <img src={course.photo} alt="" loading="lazy"/>
            </span>}
            <span className="public-course-card__body">
                <span className="public-course-card__category">{category?.title || "Программа обучения"}</span>
                <strong>{course.title}</strong>
                {course.short && <span>{course.short}</span>}
                <span className="public-course-card__bottom">
                    {course.price > 0 ? <>от {new Intl.NumberFormat("ru-RU").format(course.price)} ₽</> : "Стоимость по запросу"}
                    <span aria-hidden="true">→</span>
                </span>
            </span>
        </Link>
    )
}
