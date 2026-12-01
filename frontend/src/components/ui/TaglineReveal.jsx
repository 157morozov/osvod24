import {Children, useEffect, useRef, useState} from "react"

export default function TaglineReveal({children, className = ""}) {
    const ref = useRef(null)
    const words = Children.toArray(children).map(line => line.props.children.trim().split(/\s+/))
    const wordCount = words.reduce((count, line) => count + line.length, 0)
    const [active, setActive] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? wordCount : 0)

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

        let frame = 0
        const update = () => {
            frame = 0
            const rect = ref.current?.getBoundingClientRect()
            if (!rect) return

            const start = window.innerHeight * .85
            const end = window.innerHeight * .45
            const progress = (start - rect.top) / (start - end + rect.height)
            const next = Math.max(0, Math.min(wordCount, Math.round(progress * wordCount)))
            setActive(previous => Math.max(previous, next))
        }
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update)
        }

        update()
        window.addEventListener("scroll", onScroll, {passive: true})
        window.addEventListener("resize", onScroll)
        return () => {
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("resize", onScroll)
            cancelAnimationFrame(frame)
        }
    }, [wordCount])

    let index = 0
    return <blockquote ref={ref} className={className}>
        {words.map((line, lineIndex) => <span className="home-page__tagline-line" key={lineIndex}>
            {line.map((word, wordIndex) => {
                const current = index++
                return <span className={`home-page__tagline-word${current < active ? " is-on" : ""}`} key={`${lineIndex}-${wordIndex}`}>{word}{wordIndex < line.length - 1 ? " " : ""}</span>
            })}
        </span>)}
    </blockquote>
}
