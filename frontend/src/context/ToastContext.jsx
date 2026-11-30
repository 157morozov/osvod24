import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useRef,
    useState,
} from "react"

const ToastContext = createContext(null)

export function ToastProvider({children}) {
    const [toasts, setToasts] = useState([])
    const nextID = useRef(1)

    const dismiss = useCallback(
        id => setToasts(list => list.filter(t => t.id !== id)),
        [],
    )

    const notify = useCallback(
        (
            text,
            type = "success",
            timeout = 3500,
        ) => {
            const id = nextID.current++

            setToasts(list => [
                ...list,
                {
                    id,
                    text,
                    type,
                },
            ])

            if (timeout) setTimeout(
                () => dismiss(id),
                timeout,
            )
        },
        [dismiss],
    )

    const value = useMemo(
        () => ({
            toasts,
            notify,
            dismiss,
        }),
        [
            toasts,
            notify,
            dismiss,
        ],
    )

    return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}

export function useToast() {
    const context = useContext(ToastContext)

    if (!context) throw new Error("useToast() должен быть вызван внутри <ToastProvider>")

    return context
}

export function ToastViewport() {
    const {
        toasts,
        dismiss,
    } = useToast()

    return (
        <div
            className="toasts"
            role="status"
            aria-live="polite"
        >
            {toasts.map(t => (
                <button
                    key={t.id}
                    className={`toast toast--${t.type}`}
                    onClick={() => dismiss(t.id)}
                >
                    {t.text}
                </button>
            ))}
        </div>
    )
}
