import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type ApiError, type User } from './api'
import { AuthContext, rememberSession } from './auth-context'

/** Public pages are shown at once. Only signed-in pages wait for the answer (see Layout). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null | undefined>(undefined)
  const [error, setError] = useState<ApiError | null>(null)

  const setUser = useCallback((next: User | null) => {
    rememberSession(next !== null)
    setError(null)
    setUserState(next)
  }, [])

  useEffect(() => {
    api.me().then(setUser, (reason: ApiError) =>
      reason.status === 401 ? setUser(null) : setError(reason),
    )
  }, [setUser])

  const value = useMemo(() => ({ user, error, setUser }), [user, error, setUser])
  return <AuthContext value={value}>{children}</AuthContext>
}
