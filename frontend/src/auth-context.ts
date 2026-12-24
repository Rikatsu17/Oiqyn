import { createContext, useContext } from 'react'
import type { User } from './api'

interface Auth {
  user: User | null
  setUser: (user: User | null) => void
}

export const AuthContext = createContext<Auth>({ user: null, setUser: () => {} })

export const useAuth = () => useContext(AuthContext)
