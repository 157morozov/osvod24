function directionTitle(code) {
    switch (code) {
        case "gims": return <span data-copy="directions.gims.title">Маломерные суда</span>
        case "river": return <span data-copy="directions.river.title">Речной флот</span>
        case "special": return <span data-copy="directions.special.title">Специальная подготовка</span>
        default: return null
    }
}

function directionHint(code) {
    switch (code) {
        case "gims": return <span data-copy="directions.gims.hint">Подготовка к аттестации в ГИМС: лодка, катер, гидроцикл</span>
        case "river": return <span data-copy="directions.river.hint">Рядовой состав и повышение квалификации командного состава</span>
        case "special": return <span data-copy="directions.special.hint">Безопасность, пожарная подготовка, внедорожная техника</span>
        default: return null
    }
}

export function resolveDirections(overrides) {
    const byCode = new Map((overrides || []).map(direction => [direction.code, direction]))
    return ["gims", "river", "special"].map((code, index) => byCode.get(code) ?? {
        code,
        sort_order: index,
        title: directionTitle(code),
        hint: directionHint(code),
    }).sort((a, b) => a.sort_order - b.sort_order || a.code.localeCompare(b.code))
}
