import { createContext, useContext } from 'react'
import type { ApiError, User } from './api'

interface Auth {
  /** undefined: still asking the server. null: signed out. */
  user: User | null | undefined
  /** The server could not answer who is signed in. */
  error: ApiError | null
  setUser: (user: User | null) => void
}

export const AuthContext = createContext<Auth>({ user: null, error: null, setUser: () => {} })

export const useAuth = () => useContext(AuthContext)

const HINT = 'oiqyn-signed-in'

/** This browser was signed in last time, so the landing page can wait instead of flashing. */
export function expectsSession() {
  try {
    return localStorage.getItem(HINT) === '1'
  } catch {
    return false
  }
}

export function rememberSession(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(HINT, '1')
    else localStorage.removeItem(HINT)
  } catch {
    // storage is unavailable; the only effect is a short flash of the landing page
  }
}
