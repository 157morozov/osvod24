import {
    Link
} from "react-router"


export function Logo({size = 40}) {
    return (
        <svg
            viewBox="-10 -2 96 96"
            width={size}
            height={size}
            role="img"
            aria-label="ОСВОД 24"
            className="logo"
        >
            <path
                fill="var(--color-logo-crown, #F5B700)"
                d="M4 28L5 18C2 14 2 8 6 4C11 7 13 12 11 16C12 21 16 23 21 23C26 23 30 21 31 17C27 13 31 6 38 0C45 6 49 13 45 17C46 21 50 23 55 23C60 23 64 21 65 16C63 12 65 7 70 4C74 8 74 14 71 18L72 28Z"/>
            <path
                fill="var(--color-logo-anchor, #0E6F8C)"
                d="M2 34H74Q76 34 76 36V40Q76 42 74 42H44V72H64V68L55 63L73 54V74C73 82 52 88 38 92C24 88 3 82 3 74V54L21 63L12 68V72H32V42H2Q0 42 0 40V36Q0 34 2 34Z"/>
        </svg>
    )
}

export function LinkedLogo() {
    return (
        <Link
            to="/"
            className="linked-logo"
            aria-label="На главную"
        >
            <Logo/>
            <div className="linked-logo__content">
                <span className="linked-logo__title font-bold" data-copy="logo.brand">ОСВОД 24</span>
                <span className="linked-logo__caption" data-copy="logo.tagline">Учебный центр водного транспорта</span>
            </div>
        </Link>
    )
}
