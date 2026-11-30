import {
    X,
} from "@phosphor-icons/react"
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react"

import LeadForm from "./LeadForm.jsx"
import "./lead-dialog.css"


const LeadContext = createContext(null)

export function LeadProvider({children}) {
    const [state, setState] = useState({
        open: false,
        course: "",
        key: 0,
    })

    const open = useCallback(
        (course = "") => setState(
            s => ({
                open: true,
                course,
                key: s.key + 1,
            })),
        [],
    )
    const close = useCallback(
        () => setState(
            s => ({
                ...s,
                open: false,
            }),
        ),
        [],
    )

    const value = useMemo(
        () => ({
            open,
            close,
        }),
        [
            open,
            close,
        ],
    )

    return (
        <LeadContext.Provider value={value}>
            {children}
            <LeadDialog {...state} onClose={close}/>
        </LeadContext.Provider>
    )
}

export function useLead() {
    const context = useContext(LeadContext)

    if (!context) throw new Error("useLead() должен быть вызван внутри <LeadProvider>")

    return context
}

function LeadDialog(
    {
        open,
        course,
        onClose,
    },
) {
    const ref = useRef(null)

    useEffect(() => {
        const dialog = ref.current

        if (open && !dialog.open) dialog.showModal()
        if (!open && dialog.open) dialog.close()
    }, [open])

    return (
        <dialog
            ref={ref}
            className="lead"
            aria-labelledby="lead-title"
            onClose={onClose}
            onClick={e => e.target === ref.current && onClose()}
        >
            <div className="lead-wrapper">
                <div className="lead-header">
                    <h2
                        id="lead-title"
                        className="lead-header__title"
                    >
                        Записаться на обучение
                    </h2>
                    <div className="lead-header__actions">
                        <button
                            className="lead-header__close"
                            onClick={onClose}
                            aria-label="Закрыть"
                        >
                            <X/>
                        </button>
                    </div>
                </div>
                <div className="lead-body">
                    <p className="lead-body__caption">
                        Оставьте номер телефона, администратор перезвонит,
                        ответит на вопросы и подберёт группу.
                    </p>
                    {open && <LeadForm
                        course={course}
                        onDone={onClose}
                    />}
                </div>
            </div>
        </dialog>
    )
}
