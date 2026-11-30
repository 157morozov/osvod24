import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"

const css = readFileSync(new URL("../src/App.css", import.meta.url), "utf8")

function variables(selector) {
    const start = css.indexOf(`${selector} {`)
    assert.notEqual(start, -1, `Не найден блок ${selector}`)
    const block = css.slice(start, css.indexOf("}", start))
    return Object.fromEntries([...block.matchAll(/(--color-[\w-]+):\s*(#[\da-f]{6})\s*;/gi)]
        .map(([, name, color]) => [name, color]))
}

function luminance(hex) {
    const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
        .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
}

function contrast(first, second) {
    const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a)
    return (lighter + 0.05) / (darker + 0.05)
}

const standard = variables(":root")
const accessible = {...standard, ...variables(':root[data-a11y="on"]')}

for (const [name, palette] of [["обычный", standard], ["для слабовидящих", accessible]]) {
    test(`Контраст текста и элементов: ${name} режим`, () => {
        const pairs = [
            ["основной текст", "--color-text-1", "--color-background", 4.5],
            ["вторичный текст", "--color-text-2", "--color-background", 4.5],
            ["основная кнопка", "--color-white", "--color-primary", 4.5],
            ["поле ввода", "--color-control-border", "--color-background", 3],
            ["фокус", "--color-focus", "--color-background", 3],
        ]
        for (const [label, foreground, background, minimum] of pairs) {
            const actual = contrast(palette[foreground], palette[background])
            assert.ok(actual >= minimum, `${label}: ${actual.toFixed(2)}:1 вместо ${minimum}:1`)
        }
    })
}
