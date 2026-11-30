import {
    Route,
    Routes,
} from "react-router"

import {
    AppSkeleton,
} from "./components/services/Skeleton.jsx"
import {
    useRoutesConfig,
} from "./context/RoutesContext.jsx"
import {
    pages,
} from "./scripts/pages-registry.js"
import SiteLayout from "./pages/layout.jsx"
import RouteGuard from "./components/services/RouteGuard.jsx"
import NotFound from "./pages/not-found/page.jsx"

import "./App.css"

function MissingComponent({route}) {
    return (
        <div>
            <h1 className="heading-1">
                Компонент "{route.component}" не найден
            </h1>
            <p>
                Страница {route.path} объявлена в routes_config.py, но не зарегистрирована в registry.js.
            </p>
        </div>
    )
}

export default function App() {
    const {
        status,
        routes,
        error,
        reload,
    } = useRoutesConfig()

    if (status === "loading") {
        return (
            <AppSkeleton/>
        )
    }

    if (status === "error") {
        return (
            <div>
                <h1 className="heading-1">Не удалось загрузить сайт</h1>
                <p>{error.message}</p>
                <button
                    className="button-1"
                    onClick={reload}
                >
                    Повторить
                </button>
            </div>
        )
    }

    return (
        <Routes>
            <Route element={<SiteLayout/>}>
                {routes.map(route => {
                    const Page = pages[route.component] ?? MissingComponent

                    return (
                        <Route
                            key={route.path}
                            path={route.path}
                            element={
                                <RouteGuard route={route}>
                                    <Page route={route}/>
                                </RouteGuard>
                            }
                        />
                    )
                })}
                <Route
                    path="*"
                    element={<NotFound/>}
                />
            </Route>
        </Routes>
    )
}
