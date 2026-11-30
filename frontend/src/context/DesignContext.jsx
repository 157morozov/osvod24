import {
    createContext,
    useCallback,
    useContext,
    useLayoutEffect,
    useMemo,
    useState,
} from "react"


const DesignContext = createContext(null)

export function DesignProvider({children}) {
    const [a11y, setA11y] = useState(false)

    useLayoutEffect(
        () => {
            document.documentElement.dataset.a11y = a11y ? "on" : "off"
        },
        [a11y],
    )

    const toggleA11y = useCallback(
        () => setA11y(v => !v),
        [],
    )

    const value = useMemo(
        () => ({
            a11y,
            setA11y,
            toggleA11y,
        }),
        [
            a11y,
            toggleA11y,
        ]
    )

    return (
        <DesignContext.Provider value={value}>{children}</DesignContext.Provider>
    )
}

// Provider и хук используют один контекст; отдельный модуль здесь не нужен.
// eslint-disable-next-line react-refresh/only-export-components
export function useDesign() {
    const context = useContext(DesignContext)

    if (!context) throw new Error("useDesign() должен быть вызван внутри <DesignProvider>")

    return context
}
