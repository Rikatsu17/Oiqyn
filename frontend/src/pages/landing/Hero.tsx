import { useRef, useState, ViewTransition } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { Brand } from '../../components/Brand'
import { Icon } from '../../components/icons'

/**
 * First screen with the classic blind spot test. With the left eye closed and the right eye on
 * the cross, the dot falls on the optic disc and disappears. The page never hides the dot itself:
 * the visitor's own eye does it, and that is the idea of the whole project.
 */
export function Hero() {
  const [open, setOpen] = useState(false)
  const [help, setHelp] = useState(false)
  const hero = useRef<HTMLElement>(null)
  const spot = useRef<HTMLElement>(null)
  const answer = useRef<HTMLHeadingElement>(null)
  const opener = useRef<HTMLButtonElement>(null)

  function reveal() {
    // The dot grows until it covers the screen, so it needs the distance to the farthest corner.
    const area = hero.current!.getBoundingClientRect()
    const dot = spot.current!.getBoundingClientRect()
    const x = dot.x + dot.width / 2 - area.x
    const y = dot.y + dot.height / 2 - area.y
    const far = Math.hypot(Math.max(x, area.width - x), Math.max(y, area.height - y))
    hero.current!.style.setProperty('--grow', String((far / (dot.width / 2)) * 1.03))
    window.scrollTo({ top: 0 })
    // The hidden side is inert and cannot take focus, so the change must be on the page first.
    flushSync(() => setOpen(true))
    answer.current?.focus({ preventScroll: true })
  }

  function close() {
    flushSync(() => setOpen(false))
    opener.current?.focus({ preventScroll: true })
  }

  return (
    <section className="hero on-blue" data-open={open} ref={hero}>
      <header className="hero-bar">
        <Brand />
        <Link className="button ghost" to="/login">
          Войти
        </Link>
      </header>

      <div className="hero-front" inert={open}>
        <div className="hero-text">
          <h1>Найди свои слепые зоны</h1>
          <p>
            Это места, где всё кажется ясным, а ответ неверный. Oiqyn найдёт их в ссылках, чатах,
            ответах ИИ и таблицах и поможет закрыть.
          </p>
          <Link className="button light" to="/register">
            Начать диагностику <Icon name="arrow" />
          </Link>
        </div>

        <section className="test" aria-label="Опыт со слепым пятном">
          <p>
            Проверь на себе. Закрой левый глаз, правым смотри на крестик и медленно{' '}
            <span className="for-mouse">приближайся к экрану</span>
            <span className="for-touch">подноси телефон ближе</span>. Точка исчезнет.
          </p>
          <div className="test-field" aria-hidden="true">
            <svg className="cross" viewBox="0 0 32 32">
              <path d="M16 3v26M3 16h26" />
            </svg>
            <ViewTransition name="spot" share="spot" default="none">
              <i className="spot" ref={spot} />
            </ViewTransition>
          </div>
          <div className="buttons">
            <button className="button ghost" ref={opener} onClick={reveal}>
              Точка исчезла
            </button>
            <button className="link" aria-expanded={help} onClick={() => setHelp(!help)}>
              Не исчезает?
            </button>
          </div>
          {help && (
            <p className="test-help">
              Смотри только на крестик. Нужное расстояние до экрана в 3–4 раза больше, чем от
              крестика до точки.
            </p>
          )}
        </section>
      </div>

      <div className="hero-answer" inert={!open}>
        <h2 ref={answer} tabIndex={-1}>
          Точка была на месте всё время
        </h2>
        <p>В этом месте у глаза слепое пятно. Мозг закрасил его синим и ничего не сказал.</p>
        <p>С навыками так же: где всё кажется ясным, там никто не проверяет.</p>
        <div className="buttons">
          <a className="button dark" href="#demo">
            Проверить на примере <Icon name="arrow" />
          </a>
          <button className="link" onClick={close}>
            Вернуть точку
          </button>
        </div>
      </div>
    </section>
  )
}
