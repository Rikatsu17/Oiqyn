import { useState, ViewTransition, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { api } from '../api'
import { useAuth } from '../auth-context'
import { Brand } from '../components/Brand'
import { Icon } from '../components/icons'
import { ActionError } from '../components/ui'
import { useAction, useScrollTop, useThemeColor, useTitle } from '../hooks'

interface FieldProps {
  name: string
  label: string
  type: string
  autoComplete: string
  error?: string
  hint?: string
  children?: ReactNode
}

function Field({ name, label, error, hint, children, ...input }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="field-box">
        <input
          id={name}
          name={name}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${name}-note` : undefined}
          {...input}
        />
        {children}
      </div>
      {(error || hint) && (
        <p key={error} id={`${name}-note`} className={error ? 'field-error' : 'hint'}>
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
  const [visible, setVisible] = useState(false)
  const isNew = mode === 'register'
  useTitle(isNew ? 'Регистрация' : 'Вход')
  useThemeColor('#1b2fd6')
  useScrollTop(mode)

  if (user) return <Navigate to={state?.from ?? '/home'} replace />

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '')
    const names = isNew ? ['name', 'email', 'password'] : ['email', 'password']
    const missing = names.filter((name) => !value(name).trim())
    setEmpty(Object.fromEntries(missing.map((name) => [name, 'Заполни это поле.'])))
    if (missing.length) {
      form.querySelector<HTMLInputElement>(`#${missing[0]}`)?.focus()
      return
    }

    const account = { email: value('email').trim(), password: value('password') }
    run(async () => {
      setUser(await (isNew ? api.register({ ...account, name: value('name') }) : api.login(account)))
    })
  }

  const errors = { ...error?.fields, ...empty }
  return (
    <main className="auth">
      <div className="auth-side on-blue">
        <Brand />
        <div>
          <h1>{isNew ? 'Создай аккаунт' : 'С возвращением'}</h1>
          <p>
            {isNew
              ? 'В нём сохранится твоя карта, и будет видно, как она меняется.'
              : 'Твоя карта и следующий шаг ждут внутри.'}
          </p>
        </div>
        <div className="auth-sign" aria-hidden="true">
          <svg className="cross" viewBox="0 0 32 32">
            <path d="M16 3v26M3 16h26" />
          </svg>
          <ViewTransition name="spot" share="spot" default="none">
            <i className="spot" />
          </ViewTransition>
        </div>
      </div>
      <div className="auth-sheet">
        <form onSubmit={submit} noValidate>
          {isNew && (
            <Field name="name" label="Имя" type="text" autoComplete="name" error={errors.name} />
          )}
          <Field name="email" label="Почта" type="email" autoComplete="email" error={errors.email} />
          <Field
            name="password"
            label="Пароль"
            type={visible ? 'text' : 'password'}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            error={errors.password}
            hint={isNew ? 'Не короче 8 символов.' : undefined}
          >
            <button
              type="button"
              className="field-eye"
              aria-label={visible ? 'Скрыть символы' : 'Показать символы'}
              onClick={() => setVisible(!visible)}
            >
              <Icon name={visible ? 'eyeOff' : 'eye'} />
            </button>
          </Field>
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
      </div>
    </main>
  )
}
