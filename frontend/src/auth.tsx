import { useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, type User } from './api'
import { AuthContext } from './auth-context'
import { ErrorState, Loading } from './components/ui'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [error, setError] = useState<ApiError | null>(null)

  useEffect(() => {
    api.me().then(setUser, (reason: ApiError) =>
      reason.status === 401 ? setUser(null) : setError(reason),
    )
  }, [])

  if (error) return <ErrorState error={error} retry={() => window.location.reload()} />
  if (user === undefined) return <Loading />
  return <AuthContext value={{ user, setUser }}>{children}</AuthContext>
}
