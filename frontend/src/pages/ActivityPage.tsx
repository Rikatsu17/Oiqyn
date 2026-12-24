import { useParams } from 'react-router'
import { api } from '../api'
import { ActionError, ErrorState, Loading } from '../components/ui'
import { useAction, useLoad, useStartAttempt, useTitle } from '../hooks'

export function ActivityPage() {
  const id = useParams().id!
  const { data: activity, error, reload } = useLoad(() => api.activity(id), id)
  const attempt = useStartAttempt()
  const completion = useAction()
  useTitle(activity?.title ?? 'Занятие')

  if (error) return <ErrorState error={error} retry={reload} />
  if (!activity) return <Loading />

  const complete = () =>
    completion.run(async () => {
      await api.complete(id)
      reload()
    })

  return (
    <article className="page lesson">
      <h1>{activity.title}</h1>
      <p className="lead">{activity.objective}</p>
      <ol className="steps">
        {activity.steps.map((step) => (
          <li key={step.title}>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
            <p className="example">{step.example}</p>
          </li>
        ))}
      </ol>
      <section className="lesson-actions">
        <h2>Теперь попробуй</h2>
        <p>
          Практика — две сцены с разбором. Она не меняет статус навыка. Его обновит новая проверка на
          других сценах, она откроется после практики.
        </p>
        <div className="buttons">
          <button
            className="button"
            disabled={attempt.busy}
            onClick={() => attempt.start('practice', id)}
          >
            {activity.practised ? 'Повторить практику' : 'Начать практику'}
          </button>
          <button
            className="button secondary"
            disabled={attempt.busy || !activity.practised}
            onClick={() => attempt.start('recheck', id)}
          >
            Пройти новую проверку
          </button>
          {activity.completed ? (
            <span className="done">Приём изучен</span>
          ) : (
            <button className="link" disabled={completion.busy} onClick={complete}>
              Отметить приём изученным
            </button>
          )}
        </div>
        <ActionError error={attempt.error ?? completion.error} />
      </section>
    </article>
  )
}
