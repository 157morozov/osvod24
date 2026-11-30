import {useEffect, useRef, useState} from "react"

import "./reveal.css"

export default function Reveal({as: Tag = "div", className = "", children, ...props}) {
    const ref = useRef(null)
    const [shown, setShown] = useState(() => !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches)

    useEffect(() => {
        const element = ref.current
        if (!element || shown) return

        const observer = new IntersectionObserver(entries => {
            if (!entries[0]?.isIntersecting) return
            setShown(true)
            observer.disconnect()
        }, {rootMargin: "0px 0px -10% 0px"})

        observer.observe(element)
        return () => observer.disconnect()
    }, [shown])

    return <Tag ref={ref} className={`reveal${shown ? " is-in" : ""}${className ? ` ${className}` : ""}`} onFocusCapture={() => setShown(true)} {...props}>{children}</Tag>
}
