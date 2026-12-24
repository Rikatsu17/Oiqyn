import { useEffect, useRef, useState } from 'react'
import { api, type Answer, type Attempt, type Confidence, type Decision } from '../api'
import { SceneView } from '../components/SceneView'
import { ActionError } from '../components/ui'
import { useAction, useTitle } from '../hooks'
import { CONFIDENCE, KIND } from '../labels'

type Draft = { index: number; answers: Record<string, Answer> }

/** Answers stay in this browser until they are sent, so a refresh does not lose them. */
function readDraft(attempt: Attempt): Draft {
  try {
    const saved = JSON.parse(localStorage.getItem(`attempt-${attempt.id}`) ?? '')
    if (saved.index < attempt.scenes.length) return saved
  } catch {
    // no saved draft
  }
  return { index: 0, answers: {} }
}

function saveDraft(id: string, draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(`attempt-${id}`, JSON.stringify(draft))
    else localStorage.removeItem(`attempt-${id}`)
  } catch {
    // storage is unavailable; the attempt still works until the page is closed
  }
}

interface Props {
  attempt: Attempt
  onSubmitted: (attempt: Attempt) => void
}

export function SceneRunner({ attempt, onSubmitted }: Props) {
  const [draft, setDraft] = useState(() => readDraft(attempt))
  const { busy, error, run } = useAction()
  const heading = useRef<HTMLHeadingElement>(null)

  const scene = attempt.scenes[draft.index]
  const answer: Answer = draft.answers[scene.id] ?? { scene_id: scene.id }
  const isLast = draft.index === attempt.scenes.length - 1
  const isComplete = Boolean(answer.decision && answer.evidence && answer.confidence)
  useTitle(scene.body.title)

  useEffect(() => saveDraft(attempt.id, draft), [attempt.id, draft])
  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [draft.index])

  const change = (part: Partial<Answer>) =>
    setDraft({
      ...draft,
      answers: { ...draft.answers, [scene.id]: { ...answer, skipped: false, ...part } },
    })

  function next(current: Answer) {
    const answers = { ...draft.answers, [scene.id]: current }
    if (!isLast) {
      setDraft({ index: draft.index + 1, answers })
      return
    }
    setDraft({ ...draft, answers })
    run(async () => {
      const result = await api.submit(
        attempt.id,
        attempt.scenes.map((item) => answers[item.id]),
      )
      saveDraft(attempt.id, null)
      onSubmitted(result)
    })
  }

  return (
    <div className="runner">
      <div className="runner-progress">
        <span>
          {KIND[attempt.kind]}: сцена {draft.index + 1} из {attempt.scenes.length}
        </span>
        <progress value={draft.index + 1} max={attempt.scenes.length} aria-label="Пройдено сцен" />
      </div>

      <div className="runner-body">
        <section className="runner-scene">
          <h1 ref={heading} tabIndex={-1}>
            {scene.body.title}
          </h1>
          <p className="situation">{scene.body.situation}</p>
          <SceneView
            key={scene.id}
            scene={scene.body}
            marked={answer.evidence ? [answer.evidence] : []}
          />
        </section>

        <form
          className="decision"
          onSubmit={(event) => {
            event.preventDefault()
            if (isComplete) next(answer)
          }}
        >
          <fieldset className="choice">
            <legend>{scene.body.question}</legend>
            {(['use', 'reject'] as Decision[]).map((decision) => (
              <label key={decision}>
                <input
                  type="radio"
                  name="decision"
                  checked={answer.decision === decision}
                  onChange={() => change({ decision })}
                />
                <span>{scene.body.actions[decision]}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="evidence">
            <legend>Что решило? Выбери главное основание</legend>
            {scene.body.parts.map((part) => (
              <label key={part.id}>
                <input
                  type="radio"
                  name="evidence"
                  checked={answer.evidence === part.id}
                  onChange={() => change({ evidence: part.id })}
                />
                <span>{part.label}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="choice three">
            <legend>Оцени свою уверенность</legend>
            {(Object.keys(CONFIDENCE) as Confidence[]).map((confidence) => (
              <label key={confidence}>
                <input
                  type="radio"
                  name="confidence"
                  checked={answer.confidence === confidence}
                  onChange={() => change({ confidence })}
                />
                <span>{CONFIDENCE[confidence]}</span>
              </label>
            ))}
          </fieldset>

          <ActionError error={error} />
          <button className="button" disabled={!isComplete || busy}>
            {isLast ? 'Завершить и посмотреть разбор' : 'Дальше'}
          </button>
          <div className="runner-links">
            <button
              type="button"
              className="link"
              disabled={draft.index === 0 || busy}
              onClick={() => setDraft({ ...draft, index: draft.index - 1 })}
            >
              Назад
            </button>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => next({ scene_id: scene.id, skipped: true })}
            >
              {isLast ? 'Пропустить и завершить' : 'Пропустить сцену'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
