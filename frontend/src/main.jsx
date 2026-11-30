import "@fontsource-variable/geist"
import "@fontsource-variable/manrope"

import {
    createRoot,
} from "react-dom/client"
import {
    BrowserRouter,
} from "react-router"

import {
    LeadProvider,
} from "./components/ui/LeadDialog.jsx"
import {
    AuthProvider,
} from "./context/AuthContext.jsx"
import {
    DesignProvider
} from "./context/DesignContext.jsx"
import {
    RoutesProvider,
} from "./context/RoutesContext.jsx"
import {
    ToastProvider,
} from "./context/ToastContext.jsx"
import App from "./App.jsx"

createRoot(document.getElementById("root")).render(
    <BrowserRouter>
        <RoutesProvider>
            <AuthProvider>
                <DesignProvider>
                    <ToastProvider>
                        <LeadProvider>
                            <App/>
                        </LeadProvider>
                    </ToastProvider>
                </DesignProvider>
            </AuthProvider>
        </RoutesProvider>
    </BrowserRouter>
)
