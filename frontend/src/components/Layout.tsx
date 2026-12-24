import { useEffect } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { api } from '../api'
import { useAuth } from '../auth-context'
import { useAction } from '../hooks'
import { ActionError } from './ui'

export function Brand() {
  return (
    <Link className="brand" to="/">
      Oiqyn
    </Link>
  )
}

/** Frame for signed-in pages. Without a session it leads to the sign-in screen. */
export function Layout() {
  const { user, setUser } = useAuth()
  const { pathname } = useLocation()
  const { busy, error, run } = useAction()

  useEffect(() => {
    window.scrollTo(0, 0) // the braces matter: new browsers return a Promise here
  }, [pathname])

  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />

  const signOut = () =>
    run(async () => {
      await api.logout()
      setUser(null)
    })

  return (
    <>
      <a className="skip" href="#main">
        К содержанию
      </a>
      <header className="topbar">
        <Brand />
        <nav aria-label="Разделы">
          <NavLink to="/home">Мой шаг</NavLink>
          <NavLink to="/activities">Занятия</NavLink>
          <NavLink to="/progress">Прогресс</NavLink>
        </nav>
        <div className="account">
          <span>{user.name}</span>
          <button className="link" onClick={signOut} disabled={busy}>
            Выйти
          </button>
        </div>
      </header>
      {error && <ActionError error={error} />}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}
