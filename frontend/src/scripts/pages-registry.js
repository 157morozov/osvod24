import {lazy} from "react"

export const pages = {
    Home: lazy(() => import('../pages/page.jsx')),
    Courses: lazy(() => import('../pages/courses/page.jsx')),
    Course: lazy(() => import('../pages/courses/course/page.jsx')),
    Documents: lazy(() => import('../pages/documents/page.jsx')),
    Document: lazy(() => import('../pages/documents/document/page.jsx')),
    Sveden: lazy(() => import('../pages/sveden/page.jsx')),
    Contacts: lazy(() => import('../pages/contacts/page.jsx')),
    PrivacyPolicy: lazy(() => import('../pages/privacy-policy/page.jsx')),
    Admin: lazy(() => import('../pages/admin/page.jsx')),
    AdminLogin: lazy(() => import('../pages/admin/login/page.jsx')),
}
