import { Link } from 'react-router'
import { api } from '../api'
import { ErrorState, Loading, Status } from '../components/ui'
import { useLoad, useTitle } from '../hooks'
import { DIFFICULTY } from '../labels'

export function Activities() {
  useTitle('Занятия')
  const { data, error, reload } = useLoad(() =>
    Promise.all([api.activities(), api.profile(), api.recommendation()]),
  )
  if (error) return <ErrorState error={error} retry={reload} />
  if (!data) return <Loading />

  const [activities, skills, advice] = data
  const byId = Object.fromEntries(skills.map((skill) => [skill.id, skill]))
  return (
    <div className="page">
      <h1>Занятия</h1>
      <p className="lead">Короткий приём, две сцены для практики и новая проверка.</p>
      {skills.map((skill) => (
        <section className="skill-group" key={skill.id}>
          <header>
            <h2>{skill.title}</h2>
            <p>{skill.description}</p>
            <Status status={skill.status} />
          </header>
          <ul>
            {activities
              .filter((activity) => activity.skill_id === skill.id)
              .map((activity) => {
                const missing = activity.prerequisites.filter((id) => byId[id].status !== 'met')
                return (
                  <li key={activity.id}>
                    <Link to={`/activities/${activity.id}`}>
                      <h3>{activity.title}</h3>
                      <p>{activity.objective}</p>
                      <p className="meta">
                        {activity.minutes} минут, {DIFFICULTY[activity.difficulty].toLowerCase()}
                        {activity.completed && ', пройдено'}
                      </p>
                      {advice.activity?.id === activity.id && (
                        <span className="marker">Твой следующий шаг</span>
                      )}
                      {missing.length > 0 && (
                        <p className="hint">
                          Лучше сначала: {missing.map((id) => byId[id].title).join(', ')}
                        </p>
                      )}
                    </Link>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}
