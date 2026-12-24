import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { api, ApiError, type Kind } from './api'
import { useAuth } from './auth-context'

/** Load data for a page. A lost session sends the learner to the sign-in screen. */
export function useLoad<T>(load: () => Promise<T>, key = '') {
  const { setUser } = useAuth()
  const [state, setState] = useState<{ key: string; data?: T; error?: ApiError }>({ key })
  const [round, setRound] = useState(0)
  const latest = useRef(load)
  useEffect(() => {
    latest.current = load
  })

  useEffect(() => {
    let current = true
    latest.current().then(
      (data) => current && setState({ key, data }),
      (error: ApiError) => {
        if (!current) return
        if (error.status === 401) setUser(null)
        setState({ key, error })
      },
    )
    return () => {
      current = false // ignore an answer that arrives after leaving the page
    }
  }, [key, round, setUser])

  const reload = useCallback(() => setRound((n) => n + 1), [])
  // Data of another page is never shown. During a reload the current data stays visible.
  const { data, error } = state.key === key ? state : {}
  return { data, error, reload }
}

/** Run one action at a time and keep its error for the screen. */
export function useAction() {
  const { setUser } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (reason) {
      if (!(reason instanceof ApiError)) throw reason
      if (reason.status === 401) setUser(null)
      setError(reason)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export function useStartAttempt() {
  const navigate = useNavigate()
  const action = useAction()
  const start = (kind: Kind, activityId?: string) =>
    action.run(async () => {
      const attempt = await api.start(kind, activityId)
      navigate(`/attempts/${attempt.id}`)
    })
  return { ...action, start }
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Oiqyn`
  }, [title])
}

/** A new page starts from its top. */
export function useScrollTop(page: string) {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [page])
}

/** Colour of the browser bar on phones. */
export function useThemeColor(color: string) {
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }, [color])
}
