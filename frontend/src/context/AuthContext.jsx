import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react"

import {
    api,
    UNAUTHORIZED_EVENT,
} from "../scripts/api.js"
import {
    bootstrap,
} from "../scripts/bootstrap.js"


const AuthContext = createContext(null)

const ANONYMOUS = {
    status: "anonymous",
    user: null,
}

function initialState() {
    if (!bootstrap) return {
        status: "loading",
        user: null,
    }

    return bootstrap.user ? {
        status: "authenticated",
        user: bootstrap.user,
    } : ANONYMOUS
}

export function AuthProvider({children}) {
    const [state, setState] = useState(initialState)

    useEffect(
        () => {
            if (bootstrap) return

            const controller = new AbortController()

            api(
                "/auth/me",
                {
                    signal: controller.signal,
                },
            ).then(({user}) => setState(user ? {
                status: "authenticated",
                user,
            } : ANONYMOUS)).catch(error => error.name !== "AbortError" && setState(ANONYMOUS))

            return () => controller.abort()
        },
        [],
    )

    useEffect(
        () => {
            const onUnauthorized = () => setState(ANONYMOUS)

            window.addEventListener(
                UNAUTHORIZED_EVENT,
                onUnauthorized,
            )

            return () => window.removeEventListener(
                UNAUTHORIZED_EVENT,
                onUnauthorized,
            )
        },
        [],
    )

    const login = useCallback(
        async (username, password) => {
            const user = await api(
                "/auth/login",
                {
                    method: "POST",
                    body: {
                        username,
                        password,
                    },
                },
            )

            setState({
                status: "authenticated",
                user,
            })

            return user
        },
        [],
    )

    const logout = useCallback(
        async () => {
            try {
                await api(
                    "/auth/logout",
                    {
                        method: "POST",
                    },
                )
            } finally {
                setState(ANONYMOUS)
            }
        },
        [],
    )

    const value = useMemo(
        () => ({
            ...state,
            isAuthenticated: state.status === "authenticated",
            login,
            logout,
        }),
        [
            state,
            login,
            logout,
        ],
    )

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) throw new Error("useAuth() должен быть вызван внутри <AuthProvider>")

    return context
}
