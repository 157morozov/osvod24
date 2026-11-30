import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react"
import {
    matchPath
} from "react-router"

import {
    api
} from "../scripts/api.js"
import {
    bootstrap
} from "../scripts/bootstrap.js"


const RoutesContext = createContext(null)

export function RoutesProvider({children}) {
    const [state, setState] = useState(() => bootstrap?.config ? {
        status: "ready",
        config: bootstrap.config,
        error: null,
    } : {
        status: "loading",
        config: null,
        error: null,
    })

    const load = useCallback(
        () => {
            setState({
                status: "loading",
                config: null,
                error: null,
            })

            api('/routes')
                .then(config => setState({
                    status: "ready",
                    config,
                    error: null,
                }))
                .catch(error => setState({
                    status: "error",
                    config: null,
                    error,
                }))
        },
        [],
    )

    useEffect(
        () => {
            if (!bootstrap?.config) load()
        },
        [load],
    )

    const routes = state.config?.routes ?? []

    const isClientRoute = useCallback(
        to => {
            const pathname = to.split(/[?#]/) || "/"

            return routes.some(r => matchPath(
                {
                    path: r.path,
                    end: true,
                },
                pathname,
            ))
        },
        [routes],
    )

    const value = useMemo(
        () => ({
            ...state,
            routes,
            isClientRoute,
            reload: load,
        }),
        [
            state,
            routes,
            isClientRoute,
            load,
        ]
    )

    return <RoutesContext.Provider value={value}>{children}</RoutesContext.Provider>
}

export function useRoutesConfig() {
    const context = useContext(RoutesContext)

    if (!context) throw new Error("useRoutesConfig() должен быть вызван внутри <RoutesProvider>")

    return context
}
