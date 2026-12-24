import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import type { Attempt, Scene } from '../api'
import { SceneView } from '../components/SceneView'
import { ActionError } from '../components/ui'
import { useStartAttempt, useTitle } from '../hooks'
import { CONFIDENCE, KIND, plural } from '../labels'

function outcome(scene: Scene) {
  const result = scene.result!
  if (result.skipped) return { kind: 'skipped', text: 'Пропущено' }
  if (result.is_correct) return { kind: 'right', text: 'Засчитано' }
  if (result.blind_spot) return { kind: 'blind', text: 'Слепая зона' }
  return { kind: 'wrong', text: 'Не засчитано' }
}

function SceneFeedback({ scene, open }: { scene: Scene; open: boolean }) {
  const { body } = scene
  const result = scene.result!
  const { kind, text } = outcome(scene)
  const label = (id: string) => body.parts.find((part) => part.id === id)!.label
  const rightDecision = result.decision === result.correct_decision

  return (
    <details className={`feedback ${kind}`} id={`scene-${scene.id}`} open={open}>
      <summary>
        <span className="feedback-title">{body.title}</span>
        <span className="outcome">{text}</span>
      </summary>
      <div className="feedback-body">
        <SceneView scene={body} marked={result.correct_evidence} />
        <div>
          <p className="explanation">{result.explanation}</p>
          <dl>
            {!result.skipped && (
              <>
                <dt>Твоё решение</dt>
                <dd>
                  {body.actions[result.decision!]}
                  {rightDecision ? ', верно' : `, а лучше: ${body.actions[result.correct_decision]}`}
                </dd>
                <dt>Твоё основание</dt>
                <dd>
                  {label(result.evidence!)}
                  {result.correct_evidence.includes(result.evidence!) ? ', верно' : ', решало не оно'}
                </dd>
                <dt>Уверенность</dt>
                <dd>{CONFIDENCE[result.confidence!]}</dd>
              </>
            )}
            <dt>Решающий признак</dt>
            <dd>{result.correct_evidence.map(label).join(' или ')}</dd>
          </dl>
          <p className="tip">
            <strong>В жизни:</strong> {result.check_tip}
          </p>
        </div>
      </div>
    </details>
  )
}

export function Results({ attempt }: { attempt: Attempt }) {
  const { hash } = useLocation()
  const { busy, error, start } = useStartAttempt()
  useTitle(`${KIND[attempt.kind]}: разбор`)

  useEffect(() => {
    // The scenes appear after loading, so the browser cannot jump to the link by itself.
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash])

  const blind = attempt.scenes.filter((scene) => scene.result!.blind_spot)
  const firstOpen =
    blind[0] ?? attempt.scenes.find((scene) => scene.result!.is_correct === false)
  const target = hash ? hash.slice('#scene-'.length) : firstOpen?.id

  return (
    <div className="page">
      <h1>
        {attempt.scored
          ? `Засчитано ${attempt.correct} из ${attempt.scored}`
          : 'Мало данных для результата'}
      </h1>
      <p className="lead">
        {!attempt.scored && 'Все сцены пропущены. Это не ошибка, но и вывода по навыкам пока нет. '}
        {blind.length > 0 &&
          `${plural(blind.length, 'слепая зона', 'слепые зоны', 'слепых зон')}: ответ был «точно», но сцена не засчитана. Разбор лучше начать отсюда. `}
        Сцена засчитывается, когда верны и решение, и основание.
      </p>

      <div className="buttons">
        {attempt.kind === 'practice' ? (
          <>
            <button
              className="button"
              disabled={busy}
              onClick={() => start('recheck', attempt.activity_id!)}
            >
              Пройти новую проверку
            </button>
            <Link to={`/activities/${attempt.activity_id}`}>Вернуться к занятию</Link>
          </>
        ) : (
          <Link className="button" to="/home">
            К следующему шагу
          </Link>
        )}
      </div>
      <ActionError error={error} />

      <h2>Разбор сцен</h2>
      {attempt.scenes.map((scene) => (
        <SceneFeedback key={scene.id} scene={scene} open={scene.id === target} />
      ))}
    </div>
  )
}
