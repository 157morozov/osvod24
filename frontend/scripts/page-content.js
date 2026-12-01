import {readFileSync} from "node:fs"
import {parse} from "@babel/parser"

const sources = [
    "pages/page.jsx",
    "pages/contacts/page.jsx",
    "pages/courses/page.jsx",
    "pages/courses/directions.jsx",
    "pages/documents/page.jsx",
    "pages/privacy-policy/page.jsx",
    "pages/sveden/page.jsx",
    "components/sveden-blocks/component.jsx",
    "components/header/component.jsx",
    "components/ui/Logo.jsx",
]

function readSource(file) {
    const code = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8")
    return parse(code, {sourceType: "module", plugins: ["jsx"]}).program
}

function literal(node) {
    switch (node?.type) {
        case "StringLiteral":
        case "NumericLiteral":
        case "BooleanLiteral":
            return node.value
        case "NullLiteral":
            return null
        case "ArrayExpression":
            return node.elements.map(literal)
        case "ObjectExpression":
            return Object.fromEntries(node.properties.map(property => {
                if (property.type !== "ObjectProperty" || property.computed) throw new Error("Expected a plain object property")
                return [property.key.type === "Identifier" ? property.key.name : literal(property.key), literal(property.value)]
            }))
        default:
            throw new Error("Expected a literal value")
    }
}

function readConstant(program, name) {
    const declaration = program.body
        .filter(node => node.type === "VariableDeclaration" && node.kind === "const")
        .flatMap(node => node.declarations)
        .find(node => node.id.type === "Identifier" && node.id.name === name)
    return literal(declaration?.init)
}

function attribute(element, name) {
    const value = element.openingElement.attributes.find(item => item.type === "JSXAttribute" && item.name.name === name)?.value
    if (value?.type === "StringLiteral") return value.value
}

function jsxText(node) {
    if (node.type === "JSXText") return node.value
    if (node.type === "JSXElement" || node.type === "JSXFragment") return node.children.map(jsxText).join("")
    return ""
}

function putCopy(content, path, value) {
    const keys = path.split(".")
    const parent = keys.slice(0, -1).reduce((parent, key, index) => {
        parent[key] ??= /^\d+$/.test(keys[index + 1]) ? [] : {}
        return parent[key]
    }, content)
    const key = keys.at(-1)
    if (Object.hasOwn(parent, key)) throw new Error(`Duplicate data-copy: ${path}`)
    parent[key] = value
}

function collectCopy(node, content) {
    if (!node?.type) return
    if (node.type === "JSXElement") {
        const marker = attribute(node, "data-copy")
        if (marker) {
            const [path, fromAttribute] = marker.split("@", 2)
            const text = fromAttribute ? attribute(node, fromAttribute) : jsxText(node).replace(/\s+/g, " ").trim()
            if (!text) throw new Error(`No literal text for data-copy="${marker}"`)
            putCopy(content, path, text)
        }
    }
    for (const child of Object.values(node)) {
        if (Array.isArray(child)) {
            for (const entry of child) collectCopy(entry, content)
        } else if (child && typeof child === "object") {
            collectCopy(child, content)
        }
    }
}

function buildPageContent() {
    const programs = new Map(sources.map(file => [file, readSource(file)]))
    const svedenLayout = readConstant(programs.get("pages/sveden/page.jsx"), "svedenLayout")
    const content = {
        contacts: {mapPoint: readConstant(programs.get("pages/contacts/page.jsx"), "mapCoordinates")},
        sveden: {
            sections: Object.fromEntries(Object.entries(svedenLayout).map(([code, blocks]) => [code, {blocks}])),
        },
    }

    for (const [file, program] of programs) {
        try {
            collectCopy(program, content)
        } catch (error) {
            throw new Error(`Failed to read page text from ${file}: ${error.message}`, {cause: error})
        }
    }

    content.directions = Object.entries(content.directions).map(([code, copy]) => ({code, ...copy}))
    content.documents.categories = Object.entries(content.documents.categories).map(([code, title]) => ({code, title}))
    content.privacy.sections = Object.entries(content.privacy.sections).map(([key, copy]) => ({key, ...copy}))
    return content
}

export default function pageContent() {
    return {
        name: "osvod-page-content",
        apply: "build",
        generateBundle() {
            this.emitFile({
                type: "asset",
                fileName: "page-content.json",
                source: JSON.stringify(buildPageContent()),
            })
        },
    }
}
