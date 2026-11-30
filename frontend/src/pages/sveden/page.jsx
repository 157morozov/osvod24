import {Link, NavLink} from "react-router"
import {ArrowRight} from "@phosphor-icons/react"
import {useEffect, useRef} from "react"

import SvedenBlocks from "../../components/sveden-blocks/component.jsx"
import {Breadcrumbs, DataBoundary} from "../../components/ui/PublicPage.jsx"
import {useRoutesConfig} from "../../context/RoutesContext.jsx"
import {usePublicBundle} from "../../scripts/usePublicData.js"

import "./style.css"

export default function Sveden({route}) {
    const tabsRef = useRef(null)
    const {routes} = useRoutesConfig()
    const slug = route.path === "/sveden" ? null : route.path.split("/").at(-1)
    const sections = routes.filter(item => item.path.startsWith("/sveden/"))
    const paths = slug === "common" ? [`/sveden/${slug}`, "/documents", "/site"] : slug ? [`/sveden/${slug}`, "/documents"] : ["/documents"]
    const {data, error, loading, retry} = usePublicBundle(paths)
    const blocks = slug ? data?.[0]?.blocks || [] : []
    const documents = slug ? data?.[1] || [] : data?.[0] || []
    const vk = slug === "common" ? data?.[2]?.vk : null

    useEffect(() => {
        tabsRef.current?.querySelector(".is-active")?.scrollIntoView({block: "nearest", inline: "center"})
    }, [slug, loading])

    return (
        <DataBoundary loading={loading} error={error} skeleton="sveden" onRetry={retry}>
            <div className="public-page sveden-page">
                <div className="container">
                    <Breadcrumbs items={[{to: "/", label: "Главная"}, ...(slug ? [{to: "/sveden", label: "Сведения об образовательной организации"}] : []), {label: slug ? route.title : "Сведения об образовательной организации"}]}/>
                    <header className="public-page__head"><h1>{slug ? route.title : "Сведения об образовательной организации"}</h1></header>
                    {slug && <nav ref={tabsRef} className="sveden-page__tabs" aria-label="Разделы сведений">
                        {sections.map(section => <NavLink key={section.path} to={section.path} className={({isActive}) => isActive ? "is-active" : ""}>{section.title}</NavLink>)}
                    </nav>}
                    {slug ? <div className="sveden-page__content" itemScope itemType="https://schema.org/EducationalOrganization"><SvedenBlocks blocks={blocks} documents={documents} extraFields={vk ? [{label: "Группа ВКонтакте", value: vk.replace(/^https?:\/\//, ""), href: vk}] : []}/></div> : <div className="sveden-page__index">{sections.map((section, index) => <Link to={section.path} key={section.path}><span>{String(index + 1).padStart(2, "0")}</span><strong>{section.title}</strong><ArrowRight size={18} aria-hidden="true"/></Link>)}</div>}
                </div>
            </div>
        </DataBoundary>
    )
}
