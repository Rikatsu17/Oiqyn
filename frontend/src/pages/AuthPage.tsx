import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { api } from '../api'
import { useAuth } from '../auth-context'
import { Brand } from '../components/Layout'
import { ActionError } from '../components/ui'
import { useAction, useTitle } from '../hooks'

interface FieldProps {
  name: string
  label: string
  type: string
  autoComplete: string
  error?: string
  hint?: string
}

function Field({ name, label, error, hint, ...input }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${name}-note` : undefined}
        {...input}
      />
      {(error || hint) && (
        <p id={`${name}-note`} className={error ? 'field-error' : 'hint'}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, setUser } = useAuth()
  const { state } = useLocation()
  const { busy, error, run } = useAction()
  const [empty, setEmpty] = useState<Record<string, string>>({})
  const isNew = mode === 'register'
  useTitle(isNew ? 'Регистрация' : 'Вход')

  if (user) return <Navigate to={state?.from ?? '/home'} replace />

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '')
    const names = isNew ? ['name', 'email', 'password'] : ['email', 'password']
    const missing = names.filter((name) => !value(name).trim())
    setEmpty(Object.fromEntries(missing.map((name) => [name, 'Заполни это поле.'])))
    if (missing.length) return

    const account = { email: value('email').trim(), password: value('password') }
    run(async () => {
      setUser(await (isNew ? api.register({ ...account, name: value('name') }) : api.login(account)))
    })
  }

  const errors = { ...error?.fields, ...empty }
  return (
    <div className="auth">
      <header className="topbar">
        <Brand />
      </header>
      <main>
        <form onSubmit={submit} noValidate>
          <h1>{isNew ? 'Создай аккаунт' : 'С возвращением'}</h1>
          {isNew && (
            <Field name="name" label="Имя" type="text" autoComplete="name" error={errors.name} />
          )}
          <Field name="email" label="Почта" type="email" autoComplete="email" error={errors.email} />
          <Field
            name="password"
            label="Пароль"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            error={errors.password}
            hint={isNew ? 'Не короче 8 символов.' : undefined}
          />
          <ActionError error={error} />
          <button className="button" disabled={busy}>
            {isNew ? 'Создать аккаунт' : 'Войти'}
          </button>
          <p>
            {isNew ? 'Уже есть аккаунт? ' : 'Ещё нет аккаунта? '}
            <Link to={isNew ? '/login' : '/register'} state={state}>
              {isNew ? 'Войти' : 'Создать'}
            </Link>
          </p>
        </form>
      </main>
    </div>
  )
}
