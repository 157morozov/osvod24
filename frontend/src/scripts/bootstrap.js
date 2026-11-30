export const bootstrap = typeof window !== "undefined" ? (window.__BOOTSTRAP__ ?? null) : null

export function safeNext(
    value,
    fallback = "/",
) {
    if (value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
        return value
    }

    return fallback
}
