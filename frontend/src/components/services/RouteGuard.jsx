import {
    useLayoutEffect,
} from "react"
import {
    Navigate,
    useLocation,
    useSearchParams,
} from "react-router"

import {
    safeNext,
} from "../../scripts/bootstrap.js"
import {
    useAuth,
} from "../../context/AuthContext.jsx"
import {
    useRoutesConfig,
} from "../../context/RoutesContext.jsx"
import {
    PageSkeleton,
} from "./Skeleton.jsx"

export default function RouteGuard({route, children}) {
    const {status} = useAuth()
    const {config} = useRoutesConfig()
    const location = useLocation()

    const [searchParams] = useSearchParams()

    useLayoutEffect(() => {
        document.title = `${route.title} / ${config.site_name}`
    }, [
        route.title,
        config.site_name,
    ])

    if ((route.auth || route.guest_only) && status === "loading") {
        return (
            <PageSkeleton/>
        )
    }

    if (route.auth && status !== "authenticated") {
        const next = encodeURIComponent(location.pathname + location.search)

        return (
            <Navigate
                to={`${config.login_path}?next=${next}`}
                replace
            />
        )
    }

    if (route.guest_only && status === "authenticated") {
        return (
            <Navigate
                to={safeNext(
                    searchParams.get("next"),
                    "/admin",
                )}
                replace
            />
        )
    }

    return children
}
