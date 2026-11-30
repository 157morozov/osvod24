export class ApiError extends Error {
    constructor(
        status,
        message,
        data,
    ) {
        super(message)

        this.status = status
        this.data = data
    }
}

export const UNAUTHORIZED_EVENT = "api:unauthorized"

function detailToMessage(detail) {
    if (!detail) return null

    if (typeof detail === "string") return detail

    if (Array.isArray(detail)) return detail.map(d => d.msg).join("; ")

    return JSON.stringify(detail)
}

export async function api(
    path,
    {
        method = "GET",
        body,
        signal,
    } = {},
) {
    let response

    try {
        response = await fetch(
            `/api${path}`,
            {
                method,
                signal,
                credentials: "same-origin",
                headers: body !== undefined ? {
                    "Content-Type": "application/json",
                } : undefined,
                body: body !== undefined ? JSON.stringify(body) : undefined,
            },
        )
    } catch (error) {
        if (error.name === "AbortError") throw error

        throw new ApiError(
            0,
            "Сервер недоступен. Проверьте соединение.",
        )
    }

    const data = response.status === 204 ? null : await response.json().catch(() => null)

    if (!response.ok) {
        if (response.status === 401 && !path.startsWith("/auth/")) {
            window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
        }

        throw new ApiError(
            response.status,
            detailToMessage(data?.detail || response.statusText),
            data,
        )
    }

    return data
}
