import { Link, Navigate } from 'react-router'
import { expectsSession, useAuth } from '../../auth-context'
import { Icon } from '../../components/icons'
import { useThemeColor, useTitle } from '../../hooks'
import { Demo } from './Demo'
import { Hero } from './Hero'
import { HowItWorks } from './HowItWorks'

const SOURCE = 'https://finratings.kz/news/16243-astana-stala-liderom-po-chislu-internet-moshennichestv/'

export function Landing() {
  const { user, error } = useAuth()
  useTitle('Найди свои слепые зоны')
  useThemeColor('#1b2fd6')
  if (user) return <Navigate to="/home" replace />
  if (user === undefined && !error && expectsSession()) return <div className="landing" />

  return (
    <div className="landing">
      <main>
        <Hero />
        <Demo />
        <HowItWorks />
        <section className="why" aria-labelledby="why-title">
          <div className="one-in-five" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((n) => (
              <i key={n} />
            ))}
          </div>
          <div>
            <h2 id="why-title">
              Почти каждое пятое преступление в&nbsp;Казахстане&nbsp;— мошенничество
              в&nbsp;интернете
            </h2>
            <p>
              19,5% всех зарегистрированных уголовных правонарушений за январь–июль 2026 года. Больше
              всего случаев в Астане. <a href={SOURCE}>Источник: finratings.kz</a>
            </p>
            <p>
              Поддельные ссылки и просьбы прислать код или передать карту есть и в сценах Oiqyn. Здесь
              ошибка ничего не стоит.
            </p>
          </div>
        </section>
      </main>
      <footer className="landing-end on-blue">
        <i className="spot" aria-hidden="true" />
        <h2>Где твоя слепая зона?</h2>
        <Link className="button light" to="/register">
          Начать диагностику <Icon name="arrow" />
        </Link>
        <small>
          Дипломный проект студентов Astana IT University. Все сайты, компании и люди в сценах
          вымышлены.
        </small>
      </footer>
    </div>
  )
}
