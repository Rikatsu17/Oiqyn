import { useState } from 'react'
import { Link } from 'react-router'
import type { Confidence, Decision } from '../../api'
import { Icon } from '../../components/icons'
import { CONFIDENCE } from '../../labels'

const FACT = 'отчёт про детей 11–15 лет, а не про студентов.'

/** The four outcomes: was the answer right, and was the visitor sure. */
const CELLS = [
  { right: true, sure: true, name: 'Видишь ясно', text: `Верно замечено: ${FACT}` },
  { right: false, sure: true, name: 'Слепая зона', text: `Число совпало, и ответ казался точным. Но ${FACT}` },
  { right: true, sure: false, name: 'Видишь смутно', text: `Решение верное: ${FACT} Практика добавит уверенности.` },
  { right: false, sure: false, name: 'Пробел', text: `Сомнение было не зря: ${FACT}` },
]

/** One scene to try before signing up. It is made for this page and is not in the diagnostic. */
export function Demo() {
  const [decision, setDecision] = useState<Decision | null>(null)
  const [confidence, setConfidence] = useState<Confidence | null>(null)
  const done = decision !== null && confidence !== null
  const result = CELLS.find(
    (cell) => cell.right === (decision === 'reject') && cell.sure === (confidence === 'sure'),
  )!

  const cell = (item: (typeof CELLS)[number]) => (
    <b className={item !== result ? undefined : item.sure && !item.right ? 'hit blind' : 'hit'}>
      {item.name}
    </b>
  )

  function again() {
    setDecision(null)
    setConfidence(null)
  }

  return (
    <section className="demo" id="demo" aria-labelledby="demo-title">
      <header>
        <h2 id="demo-title">Попробуй одну сцену</h2>
        <p>Ты пишешь реферат и просишь у ИИ число со ссылкой на источник.</p>
      </header>

      <div className="demo-chat" data-done={done}>
        <p className="bubble-me">Сколько времени студенты проводят в телефоне? Нужен источник.</p>
        <div className="bubble-ai">
          <p>В среднем 4 часа 40 минут в день.</p>
          <blockquote>
            <b>Отчёт «Подростки и телефон», 2025</b>
            <span>
              «<mark>Участники 11–15 лет</mark> проводят в телефоне в среднем 4 часа 40 минут в
              день».
            </span>
          </blockquote>
        </div>
        <small>Отчёт и число вымышлены для этой сцены.</small>
      </div>

      <div className="demo-panel" aria-live="polite">
        {decision === null ? (
          <div className="demo-step" key="decide">
            <h3>Вставишь это в реферат?</h3>
            <div className="demo-choice">
              <button onClick={() => setDecision('use')}>Вставлю</button>
              <button onClick={() => setDecision('reject')}>Не вставлю</button>
            </div>
          </div>
        ) : confidence === null ? (
          <div className="demo-step" key="confidence">
            <h3>Оцени свою уверенность</h3>
            <div className="demo-choice">
              {(Object.keys(CONFIDENCE) as Confidence[]).map((level) => (
                <button key={level} onClick={() => setConfidence(level)}>
                  {CONFIDENCE[level]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="demo-step" key="result">
            <h3>{result.name}</h3>
            <p>{result.text}</p>
            <div className="demo-grid" aria-hidden="true">
              <i />
              <span>Верно</span>
              <span>Неверно</span>
              <span>Точно</span>
              {cell(CELLS[0])}
              {cell(CELLS[1])}
              <span>Не точно</span>
              {cell(CELLS[2])}
              {cell(CELLS[3])}
            </div>
            <div className="buttons">
              <Link className="button" to="/register">
                Начать диагностику <Icon name="arrow" />
              </Link>
              <button className="link" onClick={again}>
                Ответить иначе
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
