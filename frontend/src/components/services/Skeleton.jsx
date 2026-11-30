import "./skeleton.css"

export function Skeleton({width = "100%", height = "1em", radius, className = "", style}) {
    return (
        <span
            className={`skeleton ${className}`}
            style={{width, height, borderRadius: radius, ...style}}
            aria-hidden="true"
        />
    )
}

export function SkeletonText({lines = 3, lastWidth = "60%"}) {
    return (
        <div className="skeleton-text">
            {Array.from({length: lines}, (_, i) => (
                <Skeleton
                    key={i}
                    width={i === lines - 1 ? lastWidth : "100%"}
                />
            ))}
        </div>
    )
}

export function PageSkeleton({variant = "default"}) {
    let content

    if (variant === "home") {
        content = <><div className="page-skeleton__hero"><Skeleton height="160px"/><Skeleton height="130px"/></div><Skeleton height="320px"/><div className="page-skeleton__columns">{[0, 1, 2, 3].map(item => <Skeleton key={item} height="100px"/>)}</div></>
    } else if (variant === "catalog") {
        content = <div className="page-skeleton__catalog"><div className="page-skeleton__sidebar">{[0, 1, 2, 3].map(item => <Skeleton key={item} height="44px"/>)}</div><div className="page-skeleton__catalog-rows">{[0, 1, 2, 3].map(item => <div key={item}><Skeleton width="32px" height="20px"/><Skeleton width="55%" height="22px"/><Skeleton width="110px" height="18px"/></div>)}</div></div>
    } else if (variant === "documents") {
        content = <div className="page-skeleton__documents"><Skeleton width="180px" height="28px"/><div className="page-skeleton__document-list">{[0, 1, 2, 3].map(item => <div key={item}><Skeleton width="48px" height="48px"/><Skeleton width="55%" height="22px"/><Skeleton width="110px" height="40px"/></div>)}</div></div>
    } else if (variant === "course") {
        content = <><div className="page-skeleton__split"><div className="page-skeleton__rows"><Skeleton height="70px"/><SkeletonText lines={3}/><Skeleton height="90px"/></div><Skeleton height="270px"/></div><Skeleton height="360px"/></>
    } else if (variant === "document") {
        content = <div className="page-skeleton__split"><Skeleton height="620px"/><div className="page-skeleton__rows">{[0, 1, 2, 3].map(item => <Skeleton key={item} height="72px"/>)}</div></div>
    } else if (variant === "sveden") {
        content = <><div className="page-skeleton__tabs">{[0, 1, 2, 3].map(item => <Skeleton key={item} width="190px" height="48px"/>)}</div><div className="page-skeleton__fields">{[0, 1, 2, 3, 4].map(item => <div key={item}><Skeleton width="65%" height="20px"/><Skeleton width="85%" height="22px"/></div>)}</div></>
    } else if (variant === "contacts") {
        content = <div className="page-skeleton__split"><div className="page-skeleton__contact-cards">{[0, 1, 2, 3].map(item => <div key={item}><Skeleton width="44px" height="44px"/><Skeleton width="70%" height="16px"/><Skeleton width="90%" height="22px"/></div>)}</div><Skeleton height="430px"/></div>
    } else if (variant === "prose") {
        content = <div className="page-skeleton__prose">{[0, 1, 2].map(item => <div key={item}><Skeleton width="60%" height="26px"/><SkeletonText lines={3} lastWidth="75%"/></div>)}</div>
    } else {
        content = <div className="page-skeleton__cards">{[0, 1, 2].map(item => <div key={item} className="page-skeleton__card"><Skeleton height="170px"/><Skeleton height="28px" width="75%"/><SkeletonText lines={3}/></div>)}</div>
    }

    return (
        <div
            className={`page-skeleton page-skeleton--${variant}`}
            aria-busy="true"
            aria-label="Загрузка страницы"
        >
            <div className="container">
                <Skeleton width="220px" height="16px"/>
                <div className="page-skeleton__head">
                    <Skeleton width="min(100%, 580px)" height="56px"/>
                </div>
                {content}
            </div>
        </div>
    )
}

export function AppSkeleton() {
    return (
        <div className="app-skeleton" aria-busy="true" aria-label="Загрузка сайта">
            <div className="app-skeleton__utility"/>
            <div className="app-skeleton__header"><div className="container"><Skeleton width="180px" height="40px"/><Skeleton width="110px" height="40px"/></div></div>
            <div className="container">
                <div className="app-skeleton__hero"><Skeleton width="min(100%, 600px)" height="64px"/><SkeletonText lines={3} lastWidth="70%"/></div>
                <Skeleton height="300px"/>
            </div>
        </div>
    )
}
