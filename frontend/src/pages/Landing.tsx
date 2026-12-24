import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../auth-context'
import { Brand } from '../components/Layout'
import { useTitle } from '../hooks'

const ADDRESSES = [
  { before: 'https://portal.', domain: 'tulpar.example', after: '/login', real: true },
  { before: 'https://tulpar.', domain: 'library-access.example', after: '/login', real: false },
]

/** One small pair, so a visitor understands the idea before signing up. */
function TryPair() {
  const [picked, setPicked] = useState<number | null>(null)
  const done = picked !== null

  return (
    <section className="try" aria-labelledby="try-title">
      <h2 id="try-title">Сайт вуза: tulpar.example. Где можно ввести пароль?</h2>
      {ADDRESSES.map((address, index) => (
        <button
          key={address.domain}
          className="try-card"
          aria-pressed={picked === index}
          onClick={() => setPicked(index)}
        >
          <span className="try-bar">
            {address.before}
            <span className={done ? 'marker' : undefined}>{address.domain}</span>
            {address.after}
          </span>
          <span className="try-page">
            <b>Университет «Тулпар»</b>
            <i />
            <i />
          </span>
          {done && (
            <span className={address.real ? 'verdict right' : 'verdict wrong'}>
              {address.real ? 'Сайт вуза' : 'Чужой сайт'}
            </span>
          )}
        </button>
      ))}
      <p aria-live="polite">
        {done
          ? `${ADDRESSES[picked].real ? 'Верно.' : 'Нет, это чужой сайт.'} Решает домен, он выделен. Слова слева от него может написать кто угодно.`
          : 'Обе страницы выглядят одинаково. Выбери одну.'}
      </p>
    </section>
  )
}

export function Landing() {
  const { user } = useAuth()
  useTitle('Верить или проверить')
  if (user) return <Navigate to="/home" replace />

  return (
    <div className="landing">
      <header className="topbar">
        <Brand />
        <Link className="sign-in" to="/login">
          Войти
        </Link>
      </header>
      <main>
        <div className="hero">
          <div className="hero-text">
            <h1>Верить или проверить?</h1>
            <p>
              Ссылка, ответ ИИ, сообщение, таблица. Реши, чему из этого можно верить, и узнай, где
              твоя уверенность тебя подводит.
            </p>
            <Link className="button marker-button" to="/register">
              Начать диагностику
            </Link>
          </div>
          <TryPair />
        </div>
        <section className="how">
          <h2>Как это работает</h2>
          <ol>
            <li>
              <h3>Разбери восемь сцен</h3>
              <p>
                Часть из них надёжна, в части есть ошибка. Прими решение, покажи основание и отметь
                свою уверенность.
              </p>
            </li>
            <li>
              <h3>Увидь слепые зоны</h3>
              <p>Это сцены, где ответ был «точно», но решение или основание не подошло.</p>
            </li>
            <li>
              <h3>Потренируйся и проверь снова</h3>
              <p>Oiqyn выберет занятие, объяснит причину и даст новые сцены на тот же навык.</p>
            </li>
          </ol>
        </section>
      </main>
      <footer>
        Дипломный проект студентов Astana IT University. Все сайты, компании и люди в сценах
        вымышлены.
      </footer>
    </div>
  )
}
