import type { CSSProperties } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { api } from '../api'
import { useAuth } from '../auth-context'
import { useAction, useScrollTop, useThemeColor } from '../hooks'
import { Brand } from './Brand'
import { Icon } from './icons'
import { ActionError, ErrorState, Loading } from './ui'

const TABS = [
  { to: '/home', icon: 'map', text: 'Мой шаг' },
  { to: '/activities', icon: 'book', text: 'Занятия' },
  { to: '/progress', icon: 'progress', text: 'Прогресс' },
] as const

/** Frame for signed-in pages: tabs in the bar on a computer, at the bottom on a phone. */
export function Layout() {
  const { user, error: authError, setUser } = useAuth()
  const { pathname } = useLocation()
  const { busy, error, run } = useAction()
  useThemeColor('#ffffff')
  useScrollTop(pathname)

  if (authError) return <ErrorState error={authError} retry={() => window.location.reload()} />
  if (user === undefined) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />

  const signOut = () =>
    run(async () => {
      await api.logout()
      setUser(null)
    })
  const active = TABS.findIndex((tab) => pathname.startsWith(tab.to))

  return (
    <div className="app">
      <a className="skip" href="#main">
        К содержанию
      </a>
      <header className="app-bar">
        <Brand to="/home" />
        <nav
          className="tabs"
          aria-label="Разделы"
          data-active={active >= 0}
          style={{ '--tab': Math.max(active, 0) } as CSSProperties}
        >
          {TABS.map((tab) => (
            <NavLink key={tab.to} to={tab.to}>
              <Icon name={tab.icon} />
              {tab.text}
            </NavLink>
          ))}
        </nav>
        <button className="avatar" popoverTarget="account" aria-label={`Аккаунт: ${user.name}`}>
          {user.name.slice(0, 1).toUpperCase()}
        </button>
        <div id="account" popover="auto">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
          <button className="button secondary" onClick={signOut} disabled={busy}>
            Выйти
          </button>
          <ActionError error={error} />
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
