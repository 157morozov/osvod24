export function pluralize(
    n,
    one,
    few,
    many,
) {
    const mod10 = n % 10
    const mod100 = n % 100

    if (mod10 === 1 && mod100 !== 11) return one
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few

    return many
}

const isIsoDate = (v) => /^\d{4}-\d{2}-\d{2}/.test(v)

export function formatDate(
    iso,
    opts = {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    },
) {
    if (!isIsoDate(iso)) return iso

    return new Date(iso).toLocaleDateString(
        'ru-RU',
        opts,
    )
}

export function formatShortDate(iso) {
    if (!isIsoDate(iso)) return iso

    return new Date(iso).toLocaleDateString(
        'ru-RU',
        {
            day: 'numeric',
            month: 'long',
        },
    )
}

export function formatPrice(value) {
    return `${value.toLocaleString('ru-RU')} ₽`
}

export function formatSize(bytes) {
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
    return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} МБ`
}
