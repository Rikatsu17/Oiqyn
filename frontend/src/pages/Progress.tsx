import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { MasteryList } from '../components/MasteryList'
import { ErrorState, Loading } from '../components/ui'
import { useLoad, useTitle } from '../hooks'
import { formatDate, KIND, pluralWord } from '../labels'

export function Progress() {
  useTitle('Прогресс')
  const [filter, setFilter] = useState('')
  const { data, error, reload } = useLoad(() =>
    Promise.all([api.attempts(), api.activities(), api.profile()]),
  )
  if (error) return <ErrorState error={error} retry={reload} />
  if (!data) return <Loading />

  const [attempts, activities, skills] = data
  const completed = activities.filter((activity) => activity.completed)
  const met = skills.filter((skill) => skill.status === 'met')
  const shown = attempts
    .map((attempt) => {
      if (!filter) return attempt
      const part = attempt.skills.find((skill) => skill.skill_id === filter)
      return part && { ...attempt, correct: part.correct, scored: part.scored }
    })
    .filter((attempt) => attempt !== undefined)

  return (
    <div className="page">
      <h1>Прогресс</h1>
      <dl className="figures">
        <div>
          <dd>
            {met.length} из {skills.length}
          </dd>
          <dt>навыков у цели</dt>
        </div>
        <div>
          <dd>{attempts.length}</dd>
          <dt>{pluralWord(attempts.length, 'завершённая попытка', 'завершённые попытки', 'завершённых попыток')}</dt>
        </div>
        <div>
          <dd>
            {completed.length} из {activities.length}
          </dd>
          <dt>изученных приёмов</dt>
        </div>
      </dl>

      <h2>Оценка владения навыком</h2>
      <MasteryList skills={skills} />

      <div className="history-head">
        <h2>История попыток</h2>
        <label>
          Навык{' '}
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">Все</option>
            {skills.map((skill) => (
              <option key={skill.id} value={skill.id}>
                {skill.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <p>
          {attempts.length
            ? 'По этому навыку ещё нет ответов.'
            : 'Здесь появятся диагностика, практика и новые проверки.'}{' '}
          {!attempts.length && <Link to="/home">Начать</Link>}
        </p>
      ) : (
        <table className="history">
          <thead>
            <tr>
              <th scope="col">Попытка</th>
              <th scope="col">Дата</th>
              <th scope="col">Засчитано</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((attempt) => (
              <tr key={attempt.id}>
                <td>
                  <Link to={`/attempts/${attempt.id}`}>{KIND[attempt.kind]}</Link>
                  {attempt.activity_id && (
                    <small>
                      {activities.find((activity) => activity.id === attempt.activity_id)?.title}
                    </small>
                  )}
                </td>
                <td>{formatDate(attempt.submitted_at!)}</td>
                <td>{attempt.scored ? `${attempt.correct} из ${attempt.scored}` : 'Мало данных'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {completed.length > 0 && (
        <>
          <h2>Изученные приёмы</h2>
          <ul>
            {completed.map((activity) => (
              <li key={activity.id}>
                <Link to={`/activities/${activity.id}`}>{activity.title}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
