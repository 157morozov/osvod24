import {Anchor, ArrowRight, Boat, Books, Buildings, Exam, FileText, Lifebuoy, ListChecks, Phone, SealCheck, ChalkboardTeacher} from "@phosphor-icons/react"
import {Link} from "react-router"

import LeadForm from "../components/ui/LeadForm.jsx"
import Faq from "../components/ui/Faq.jsx"
import Reveal from "../components/ui/Reveal.jsx"
import TaglineReveal from "../components/ui/TaglineReveal.jsx"
import {DataBoundary} from "../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../scripts/usePublicData.js"

import "./style.css"

const factIcons = [Exam, ChalkboardTeacher, ListChecks, SealCheck]
const sectionOrder = ["facts", "directions", "popular", "tagline", "steps", "links", "faq"]
const categoryIcons = {gims: Boat, river: Anchor, special: Lifebuoy}
const price = value => value ? `от ${new Intl.NumberFormat("ru-RU").format(value)} ₽` : "По запросу"
const programCount = count => `${count} ${count % 10 === 1 && count % 100 !== 11 ? "программа" : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? "программы" : "программ"}`
const sectionTitle = content => [content.eyebrow, content.title].filter(Boolean).join(": ")
const accentTitle = line => {
    const match = String(line).match(/^(.*\S)\s+(\S+\s+\S+)$/)
    return match ? <>{match[1]} <span className="home-page__nowrap">{match[2]}</span></> : line
}

export default function Home() {
    const {data, error, loading, retry} = usePublicBundle(["/pages/home", "/categories", "/courses", "/faq", "/site"])
    const sections = Object.fromEntries((data?.[0] || []).map(section => [section.section_key, section.content]))
    const categories = data?.[1] || []
    const courses = data?.[2] || []
    const faq = data?.[3] || []
    const site = data?.[4] || {}
    const licenseUrl = site.licenseDocumentSlug ? `/documents/${site.licenseDocumentSlug}` : "/documents"
    const popular = courses.filter(course => course.popular).slice(0, 5)

    function renderMiddleSection(key) {
        const content = sections[key]
        if (!content) return null

        if (key === "facts" && content.items?.length) {
            return <section key={key} className="home-page__facts" aria-label="Преимущества обучения">
                {content.items.map((item, index) => { const Icon = factIcons[index] || SealCheck; return <Reveal key={item.title}><span className="home-page__fact-icon"><Icon size={24}/></span><h2>{item.title}</h2><p>{item.text}</p></Reveal> })}
            </section>
        }
        if (key === "directions" && categories.length) {
            return <section key={key} className="home-page__section">
                <h2>{sectionTitle(content)}</h2><p className="home-page__section-lead">{content.text}</p>
                <Reveal className="home-page__directions">
                    {categories.map(category => { const Icon = categoryIcons[category.code] || Boat; return <Link to={`/courses?cat=${category.code}`} key={category.code}><span className="home-page__direction-icon" aria-hidden="true"><Icon size={28}/></span><span className="home-page__direction-text"><strong>{category.title}</strong><small>{category.hint}</small></span><span className="home-page__direction-count">{programCount(courses.filter(course => course.category_code === category.code).length)}</span><ArrowRight size={20}/></Link> })}
                </Reveal>
            </section>
        }
        if (key === "popular") {
            return <section key={key} className="home-page__section">
                <div className="public-page__head"><h2>{sectionTitle(content)}</h2><Link to="/courses" className="public-button public-button--ghost">{content.link} <ArrowRight size={18}/></Link></div>
                {popular.length ? <Reveal className="home-page__programs">{popular.map((course, index) => <Link to={`/courses/${course.slug}`} key={course.id}><span>{String(index + 1).padStart(2, "0")}</span><span><strong>{course.title}</strong><small>{course.subtitle}</small></span><strong>{price(course.price)}</strong><ArrowRight size={18}/></Link>)}</Reveal> : <p>Пока нет популярных программ.</p>}
            </section>
        }
        if (key === "tagline" && content.lines?.length) {
            return <TaglineReveal key={key} lines={content.lines} className="home-page__tagline"/>
        }
        if (key === "steps" && content.items?.length) {
            return <section key={key} className="home-page__section">
                <h2>{content.title}</h2>
                <ol className="home-page__steps">{content.items.map((item, index) => <Reveal as="li" key={item.title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{item.title}</h3><p>{item.text}</p></Reveal>)}</ol>
            </section>
        }
        if (key === "links") {
            return <section key={key} className="home-page__section">
                <h2>{content.title}</h2>
                <Reveal className="home-page__links">
                    <Link to="/sveden"><Buildings size={28}/><strong>{content.organizationTitle}</strong><small>{content.organizationText}</small><ArrowRight size={20}/></Link>
                    <Link to="/documents"><Books size={28}/><strong>{content.documentsTitle}</strong><small>{content.documentsText}</small><ArrowRight size={20}/></Link>
                    <Link to={licenseUrl}><FileText size={28}/><strong>{content.licenseTitle}</strong><small>№ {site.license?.number}</small><ArrowRight size={20}/></Link>
                </Reveal>
            </section>
        }
        if (key === "faq" && faq.length) {
            return <section key={key} className="home-page__section"><Faq items={faq} openFirst title={content.title}/></section>
        }
        return null
    }

    return <DataBoundary loading={loading} error={error} skeleton="home" onRetry={retry}>
        <div className="public-page home-page">
            <section className="home-page__hero">
                <div className="container">
                    <div className="home-page__meta"><span>{site.tagline}</span>{site.city && <span>{site.city}</span>}{site.regDate && <span>С {site.regDate.slice(0, 4)} года</span>}</div>
                    <div className="home-page__hero-grid">
                        <h1>{sections.hero?.title?.map((line, index) => <span key={line} className={index === 2 ? "home-page__hero-accent" : ""}>{index === 2 ? accentTitle(line) : line}</span>)}</h1>
                        <div className="home-page__hero-side">
                            <p>{sections.hero?.lead}</p>
                            <Link to="/courses" className="public-button">{sections.hero?.cta || "Подобрать программу"}<ArrowRight size={18}/></Link>
                            {site.license?.number && <Link to={licenseUrl} className="home-page__license"><SealCheck size={18}/> Лицензия № {site.license.number}</Link>}
                        </div>
                    </div>
                    {sections.hero?.image && <figure className="home-page__hero-image"><img src={sections.hero.image} alt={sections.hero.imageAlt}/><figcaption>{sections.hero.imageCaption}</figcaption></figure>}
                </div>
            </section>

            <div className="container">
                {sectionOrder.map(renderMiddleSection)}

                <section className="home-page__cta" id="lead"><div><h2>{sections.cta?.title}</h2><p>{sections.cta?.text}</p><a href={site.phoneHref}><Phone size={22}/>{site.phone}</a><small>{site.hours}</small></div><div className="home-page__cta-form"><LeadForm/></div></section>
            </div>
        </div>
    </DataBoundary>
}
