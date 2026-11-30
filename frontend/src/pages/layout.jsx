import {
    Suspense,
    useEffect, useState,
} from "react"
import {
    Outlet,
    useLocation,
} from "react-router"

import {
    ToastViewport
} from "../context/ToastContext.jsx"
import {
    PageSkeleton,
} from "../components/services/Skeleton.jsx"
import Header from "../components/header/component.jsx"
import Footer from "../components/footer/component.jsx"

function skeletonForPath(pathname) {
    if (pathname === "/") return "home"
    if (pathname === "/courses") return "catalog"
    if (pathname.startsWith("/courses/")) return "course"
    if (pathname === "/documents") return "documents"
    if (pathname.startsWith("/documents/")) return "document"
    if (pathname.startsWith("/sveden")) return "sveden"
    if (pathname === "/contacts") return "contacts"
    if (pathname === "/privacy-policy") return "prose"
    return "default"
}

export default function SiteLayout() {
    const {
        pathname,
        hash,
    } = useLocation()

    useEffect(() => {
        if (!hash) window.scrollTo({top: 0})
    }, [
        pathname,
        hash,
    ])

    const [utilityBarRect, setUtilityBarRect] = useState({
        width: 0,
        height: 0,
    })
    const [headerRect, setHeaderRect] = useState({
        width: 0,
        height: 0,
    })
    const [footerRect, setFooterRect] = useState({
        width: 0,
        height: 0,
    })

    useEffect(() => {
        const utilityBar = document.getElementById("utility-bar")
        const header = document.getElementById("header")
        const footer = document.getElementById("footer")

        const resizeObserver = new ResizeObserver(() => {
            if (utilityBar) {
                setUtilityBarRect({
                    width: utilityBar.offsetWidth,
                    height: utilityBar.offsetHeight,
                })
            }

            if (header) {
                setHeaderRect({
                    width: header.offsetWidth,
                    height: header.offsetHeight,
                })
            }

            if (footer) {
                setFooterRect({
                    width: footer.offsetWidth,
                    height: footer.offsetHeight,
                })
            }
        })

        if (utilityBar) resizeObserver.observe(utilityBar)
        if (header) resizeObserver.observe(header)
        if (footer) resizeObserver.observe(footer)

        return () => resizeObserver.disconnect()
    }, [])

    return (
        <>
            <a className="skip-link" href="#main">Перейти к содержимому</a>
            <Header/>
            <main
                id="main"
                className="main"
                tabIndex={-1}
                style={{
                    minHeight: `calc(100dvh - ${utilityBarRect.height}px - ${headerRect.height}px - ${footerRect.height}px)`,
                }}
            >
                <Suspense fallback={<PageSkeleton variant={skeletonForPath(pathname)}/>}>
                    <Outlet/>
                </Suspense>
            </main>
            <Footer/>
            <ToastViewport/>
        </>
    )
}
