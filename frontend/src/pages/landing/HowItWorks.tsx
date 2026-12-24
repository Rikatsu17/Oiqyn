import { useEffect, useRef, useState } from 'react'
import { VisionMap } from '../../components/VisionMap'
import type { DotState, Sector } from '../../vision'

const STAGES = [
  {
    title: 'Реши восемь сцен',
    text: 'В каждой прими решение, назови причину и отметь уверенность. Чем увереннее ответ, тем ближе точка к центру.',
  },
  {
    title: 'Посмотри на карту',
    text: 'Белая четверть: навык есть. Оранжевая точка: слепая зона, ответ был «точно», но неверный.',
  },
  {
    title: 'Закрой слепую зону',
    text: 'Короткое занятие, практика и новая проверка на других сценах. Четверть загорится, когда навык подтвердится.',
  },
]

const SKILLS: { title: string; dots: { confidence: 'sure' | 'likely' | 'guess'; state: DotState }[] }[] = [
  { title: 'Веб-адреса', dots: [{ confidence: 'sure', state: 'right' }, { confidence: 'likely', state: 'right' }] },
  { title: 'Ответы ИИ', dots: [{ confidence: 'guess', state: 'wrong' }, { confidence: 'likely', state: 'right' }] },
  { title: 'Сообщения', dots: [{ confidence: 'likely', state: 'right' }, { confidence: 'sure', state: 'blind' }] },
  { title: 'Таблицы', dots: [{ confidence: 'sure', state: 'right' }, { confidence: 'sure', state: 'right' }] },
]

/** An example map at each stage. The third stage closes the blind spot in one skill. */
function example(stage: number): Sector[] {
  return SKILLS.map(({ title, dots }) => {
    const closed = stage === 2 && title === 'Сообщения'
    const shown = dots.map((dot, n) => ({
      ...dot,
      id: `${title}-${n}`,
      state: stage === 0 ? ('pending' as const) : closed ? ('right' as const) : dot.state,
    }))
    const met = stage > 0 && shown.every((dot) => dot.state === 'right')
    return { id: title, title, dots: shown, status: stage === 0 ? 'unknown' : met ? 'met' : 'needs_practice' }
  })
}

export function HowItWorks() {
  const [stage, setStage] = useState(0)
  const section = useRef<HTMLElement>(null)
  const touched = useRef(false)

  // Play the three stages once when the section is first seen. A click takes over.
  useEffect(() => {
    const timers: number[] = []
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        seen.disconnect()
        for (const next of [1, 2]) {
          timers.push(window.setTimeout(() => !touched.current && setStage(next), next * 1900 - 700))
        }
      },
      { threshold: 0.45 },
    )
    seen.observe(section.current!)
    return () => {
      seen.disconnect()
      timers.forEach(clearTimeout)
    }
  }, [])

  return (
    <section className="how on-blue" ref={section} aria-labelledby="how-title">
      <h2 id="how-title">Из ответов складывается карта</h2>
      <VisionMap sectors={example(stage)} />
      <ol>
        {STAGES.map((item, i) => (
          <li key={item.title}>
            <button
              aria-pressed={stage === i}
              onClick={() => {
                touched.current = true
                setStage(i)
              }}
            >
              <b>{item.title}</b>
              <span>{item.text}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
