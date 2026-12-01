import process from "node:process"
import {defineConfig} from "vite"
import react from "@vitejs/plugin-react"
import pageContent from "./scripts/page-content.js"

const BACKEND = process.env.BACKEND_URL ?? "http://127.0.0.1:8080"

export default defineConfig({
    plugins: [
        react(),
        pageContent(),
    ],
    build: {
        outDir: "../backend/static",
        emptyOutDir: true,
    },
    server: {
        proxy: {
            "/api": BACKEND,
            "/media": BACKEND,
            "/docs": BACKEND,
            "/openapi.json": BACKEND,
        },
    }
})
