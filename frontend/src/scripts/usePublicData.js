import {useEffect, useState} from "react"

import {api} from "./api.js"

export function usePublicData(path) {
    const [state, setState] = useState({key: null, data: null, error: null, loading: true})
    const [requestVersion, setRequestVersion] = useState(0)

    useEffect(() => {
        const controller = new AbortController()

        api(`/public${path}`, {signal: controller.signal})
            .then(data => setState({key: path, data, error: null, loading: false}))
            .catch(error => {
                if (error.name !== "AbortError") {
                    setState({key: path, data: null, error, loading: false})
                }
            })

        return () => controller.abort()
    }, [path, requestVersion])

    function retry() {
        setState({key: path, data: null, error: null, loading: true})
        setRequestVersion(version => version + 1)
    }

    return {...(state.key === path ? state : {data: null, error: null, loading: true}), retry}
}

export function usePublicBundle(paths) {
    const key = paths.join("|")
    const [state, setState] = useState({key: null, data: null, error: null, loading: true})
    const [requestVersion, setRequestVersion] = useState(0)

    useEffect(() => {
        const controller = new AbortController()

        Promise.all(key.split("|").map(path => api(`/public${path}`, {signal: controller.signal})))
            .then(values => setState({key, data: values, error: null, loading: false}))
            .catch(error => {
                if (error.name !== "AbortError") {
                    setState({key, data: null, error, loading: false})
                }
            })

        return () => controller.abort()
    }, [key, requestVersion])

    function retry() {
        setState({key, data: null, error: null, loading: true})
        setRequestVersion(version => version + 1)
    }

    return {...(state.key === key ? state : {data: null, error: null, loading: true}), retry}
}
