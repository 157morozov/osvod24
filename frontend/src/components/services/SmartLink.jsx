import {
    Link,
} from "react-router"

import {
    useRoutesConfig,
} from "../../context/RoutesContext.jsx"

const EXTERNAL_RE = /^([a-z][a-z0-9+.-]*:|\/\/)/i

export default function SmartLink({to, children, ...rest}) {
    const {isClientRoute} = useRoutesConfig()

    if (EXTERNAL_RE.test(to)) {
        return (
            <a
                href={to}
                target="_blank"
                rel="noopener noreferrer"
                {...rest}
            >
                {children}
            </a>
        )
    }

    if (isClientRoute(to)) {
        return (
            <Link
                to={to}
                {...rest}
            >
                {children}
            </Link>
        )
    }

    return (
        <a
            href={to}
            {...rest}
        >
            {children}
        </a>
    )
}
