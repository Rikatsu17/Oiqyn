import type { Skill } from '../api'
import { KIND } from '../labels'

/** The model is never certain, so rounding must not show 0% or 100%. */
const percent = (value: number) => `${Math.min(99, Math.max(1, Math.round(value * 100)))}%`

export function MasteryList({ skills }: { skills: Skill[] }) {
  return (
    <>
      <ul className="mastery">
        {skills.map(({ id, title, mastery }) => (
          <li key={id}>
            <h3>{title}</h3>
            {mastery ? (
              <>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: percent(mastery.probability) }} />
                  <b style={{ left: percent(mastery.start) }} />
                </div>
                <strong>{percent(mastery.probability)}</strong>
                <p>
                  {[
                    `Начало ${percent(mastery.start)}`,
                    ...mastery.steps.map(
                      (step) => `${KIND[step.kind].toLowerCase()} ${percent(step.probability)}`,
                    ),
                  ].join(', ')}
                </p>
              </>
            ) : (
              <p>Пока нет ответов, по которым можно судить.</p>
            )}
          </li>
        ))}
      </ul>
      <details className="explain">
        <summary>Как это посчитано</summary>
        <p>
          Это вероятность, что ты владеешь навыком, а не доля верных ответов. Модель начинает с 40%,
          тонкая черта показывает это место. Засчитанная сцена поднимает оценку, незасчитанная
          опускает. Модель учитывает, что можно угадать или случайно ошибиться.
        </p>
        <p>
          Каждая сцена считается один раз: при повторе ты уже знаешь разбор. За каждую новую
          практику модель добавляет небольшой шанс, что навык появился.
        </p>
        <p>
          Начальные числа — предположение авторов. Оценка не влияет на статус навыка и на выбор
          занятия.
        </p>
      </details>
    </>
  )
}
