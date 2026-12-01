import {Anchor, ArrowRight, Boat, Books, Buildings, Exam, FileText, Lifebuoy, ListChecks, Phone, SealCheck, ChalkboardTeacher} from "@phosphor-icons/react"
import {Link} from "react-router"

import LeadForm from "../components/ui/LeadForm.jsx"
import Faq from "../components/ui/Faq.jsx"
import Reveal from "../components/ui/Reveal.jsx"
import TaglineReveal from "../components/ui/TaglineReveal.jsx"
import {DataBoundary} from "../components/ui/PublicPage.jsx"
import {usePublicBundle} from "../scripts/usePublicData.js"

import {resolveDirections} from "./courses/directions.jsx"

import "./style.css"

const categoryIcons = {gims: Boat, river: Anchor, special: Lifebuoy}
const price = value => value ? `от ${new Intl.NumberFormat("ru-RU").format(value)} ₽` : "По запросу"

function programCount(count) {
    const units = count % 10
    const tens = count % 100
    if (units === 1 && tens !== 11) return `${count} программа`
    if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return `${count} программы`
    return `${count} программ`
}

export default function Home() {
    const {data, error, loading, retry} = usePublicBundle(["/home-image", "/category-overrides", "/courses", "/faq", "/site"])
    const [image, categoryOverrides, courses = [], faq = [], site = {}] = data || []
    const categories = resolveDirections(categoryOverrides)
    const licenseUrl = site.licenseDocumentSlug ? `/documents/${site.licenseDocumentSlug}` : "/documents"
    const popularCourses = courses.filter(course => course.popular).slice(0, 5)

    return <DataBoundary loading={loading} error={error} skeleton="home" onRetry={retry}>
        <div className="public-page home-page">
            <section className="home-page__hero">
                <div className="container">
                    <div className="home-page__meta">
                        <span data-copy="home.hero.eyeline">Учебный центр водного транспорта</span>
                        {site.city && <span>{site.city}</span>}
                        {site.regDate && <span>С {site.regDate.slice(0, 4)} года</span>}
                    </div>
                    <div className="home-page__hero-grid">
                        <h1>
                            <span data-copy="home.hero.title.0">Права на катер</span>
                            <span data-copy="home.hero.title.1">и гидроцикл</span>
                            <span data-copy="home.hero.title.2" className="home-page__hero-accent">с практикой <span className="home-page__nowrap">на Енисее</span></span>
                        </h1>
                        <div className="home-page__hero-side">
                            <p data-copy="home.hero.lead">Готовим к аттестации в ГИМС МЧС России и обучаем профессиям речного флота. Теория в учебном классе, практика на воде, навигационный тренажёр.</p>
                            <Link to="/courses" className="public-button" data-copy="home.hero.cta">Подобрать программу<ArrowRight size={18}/></Link>
                            {site.license?.number && <Link to={licenseUrl} className="home-page__license"><SealCheck size={18}/> Лицензия № {site.license.number}</Link>}
                        </div>
                    </div>
                    {image?.image && <figure className="home-page__hero-image"><img src={image.image} alt="Учебный центр ОСВОД 24" data-copy="home.hero.imageAlt@alt"/><figcaption data-copy="home.hero.imageCaption">Обучение судоводителей и специалистов речного флота в Красноярске</figcaption></figure>}
                </div>
            </section>

            <div className="container">
                <section className="home-page__facts" aria-label="Преимущества обучения" data-copy="home.facts.title@aria-label">
                    <Reveal>
                        <span className="home-page__fact-icon"><Exam size={24}/></span>
                        <h2 data-copy="home.facts.items.0.title">Аттестация в ГИМС</h2>
                        <p data-copy="home.facts.items.0.text">Подготовка по правилам аттестации МЧС России, электронные экзаменационные билеты</p>
                    </Reveal>
                    <Reveal>
                        <span className="home-page__fact-icon"><ChalkboardTeacher size={24}/></span>
                        <h2 data-copy="home.facts.items.1.title">Практика на воде</h2>
                        <p data-copy="home.facts.items.1.text">Занятия на моторном судне и гидроцикле с преподавателем</p>
                    </Reveal>
                    <Reveal>
                        <span className="home-page__fact-icon"><ListChecks size={24}/></span>
                        <h2 data-copy="home.facts.items.2.title">Тренажёр TRANSAS</h2>
                        <p data-copy="home.facts.items.2.text">Навигационный тренажёр с мостиком, радаром и картографией</p>
                    </Reveal>
                    <Reveal>
                        <span className="home-page__fact-icon"><SealCheck size={24}/></span>
                        <h2 data-copy="home.facts.items.3.title">Для людей и организаций</h2>
                        <p data-copy="home.facts.items.3.text">Отдельные цены для физических и юридических лиц</p>
                    </Reveal>
                </section>

                <section className="home-page__section">
                    <h2 data-copy="home.directions.title">Направления</h2>
                    <p className="home-page__section-lead" data-copy="home.directions.text">От прав на моторную лодку до профессии в речном флоте. Все программы ведут практикующие судоводители и спасатели.</p>
                    <Reveal className="home-page__directions">
                        {categories.map(category => {
                            const Icon = categoryIcons[category.code] || Boat
                            const count = courses.filter(course => course.category_code === category.code).length
                            return <Link to={`/courses?cat=${category.code}`} key={category.code}>
                                <span className="home-page__direction-icon" aria-hidden="true"><Icon size={28}/></span>
                                <span className="home-page__direction-text"><strong>{category.title}</strong><small>{category.hint}</small></span>
                                <span className="home-page__direction-count">{programCount(count)}</span>
                                <ArrowRight size={20}/>
                            </Link>
                        })}
                    </Reveal>
                </section>

                <section className="home-page__section">
                    <div className="public-page__head">
                        <h2 data-copy="home.popular.title">Популярные программы</h2>
                        <Link to="/courses" className="public-button public-button--ghost" data-copy="home.popular.link">Весь каталог <ArrowRight size={18}/></Link>
                    </div>
                    {popularCourses.length ? <Reveal className="home-page__programs">
                        {popularCourses.map((course, index) => <Link to={`/courses/${course.slug}`} key={course.id}>
                            <span>{String(index + 1).padStart(2, "0")}</span>
                            <span><strong>{course.title}</strong><small>{course.subtitle}</small></span>
                            <strong>{price(course.price)}</strong>
                            <ArrowRight size={18}/>
                        </Link>)}
                    </Reveal> : <p data-copy="home.popular.empty">Пока нет популярных программ.</p>}
                </section>

                <TaglineReveal className="home-page__tagline">
                    <span data-copy="home.tagline.lines.0">Учим не только сдавать экзамен,</span>
                    <span data-copy="home.tagline.lines.1">а уверенно держать штурвал</span>
                    <span data-copy="home.tagline.lines.2">на течении и в непогоду.</span>
                </TaglineReveal>

                <section className="home-page__section">
                    <h2 data-copy="home.steps.title">Четыре шага до удостоверения</h2>
                    <ol className="home-page__steps">
                        <Reveal as="li">
                            <span>01</span>
                            <h3 data-copy="home.steps.items.0.title">Выберите программу</h3>
                            <p data-copy="home.steps.items.0.text">Тип судна или профессию. Администратор подскажет, что подойдёт под ваши задачи.</p>
                        </Reveal>
                        <Reveal as="li">
                            <span>02</span>
                            <h3 data-copy="home.steps.items.1.title">Подайте документы</h3>
                            <p data-copy="home.steps.items.1.text">Заявление, согласие на обработку данных, копию паспорта и квитанцию об оплате.</p>
                        </Reveal>
                        <Reveal as="li">
                            <span>03</span>
                            <h3 data-copy="home.steps.items.2.title">Пройдите обучение</h3>
                            <p data-copy="home.steps.items.2.text">Теория в учебном классе, практические занятия на воде по желанию.</p>
                        </Reveal>
                        <Reveal as="li">
                            <span>04</span>
                            <h3 data-copy="home.steps.items.3.title">Сдайте экзамен</h3>
                            <p data-copy="home.steps.items.3.text">Аттестацию проводит ГИМС МЧС России, удостоверение выдаёт инспекция.</p>
                        </Reveal>
                    </ol>
                </section>

                <section className="home-page__section">
                    <h2 data-copy="home.links.title">Документы центра</h2>
                    <Reveal className="home-page__links">
                        <Link to="/sveden"><Buildings size={28}/><strong data-copy="home.links.organizationTitle">Сведения об образовательной организации</strong><small data-copy="home.links.organizationText">Все обязательные разделы</small><ArrowRight size={20}/></Link>
                        <Link to="/documents"><Books size={28}/><strong data-copy="home.links.documentsTitle">Документы</strong><small data-copy="home.links.documentsText">Устав, правила, локальные акты и отчёты</small><ArrowRight size={20}/></Link>
                        <Link to={licenseUrl}><FileText size={28}/><strong data-copy="home.links.licenseTitle">Лицензия</strong>{site.license?.number && <small>№ {site.license.number}</small>}<ArrowRight size={20}/></Link>
                    </Reveal>
                </section>

                {faq.length > 0 && <section className="home-page__section"><Faq items={faq} openFirst title={<span data-copy="home.faq.title">Частые вопросы</span>}/></section>}

                <section className="home-page__cta" id="lead">
                    <div>
                        <h2 data-copy="home.cta.title">Запишитесь на ближайший набор</h2>
                        <p data-copy="home.cta.text">Перезвоним, ответим на вопросы и подберём группу. Консультация ни к чему не обязывает.</p>
                        {site.phoneHref && <a href={site.phoneHref}><Phone size={22}/>{site.phone}</a>}
                        {site.hours && <small>{site.hours}</small>}
                    </div>
                    <div className="home-page__cta-form"><LeadForm/></div>
                </section>
            </div>
        </div>
    </DataBoundary>
}
