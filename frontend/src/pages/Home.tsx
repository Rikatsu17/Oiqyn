import { Link } from 'react-router'
import { api, type MapScene, type Recommendation, type Skill } from '../api'
import { Icon } from '../components/icons'
import { ActionError, ErrorState, Loading, Status } from '../components/ui'
import { VisionMap } from '../components/VisionMap'
import { useLoad, useStartAttempt, useTitle } from '../hooks'
import { CONFIDENCE, DIFFICULTY, formatDate } from '../labels'
import { toSectors } from '../vision'

const EMPTY_TITLES = {
  ASSESSMENT_REQUIRED: 'Не хватает данных для следующего шага',
  NO_ELIGIBLE_CONTENT: 'Сначала нужна ещё одна проверка',
  TARGETS_MET: 'Цель достигнута по всем навыкам',
}

function NextStep({ advice, isNew }: { advice: Recommendation; isNew: boolean }) {
  const { busy, error, start } = useStartAttempt()

  if (advice.status === 'RECOMMENDED' && advice.activity) {
    const { id, title, minutes, difficulty } = advice.activity
    return (
      <div className="next">
        <p>{advice.is_review ? 'Следующий шаг: повторение' : 'Следующий шаг'}</p>
        <h1>{title}</h1>
        <p className="reason">{advice.explanation}</p>
        <Link className="button light" to={`/activities/${id}`}>
          {advice.is_review ? 'Повторить занятие' : 'Открыть занятие'} <Icon name="arrow" />
        </Link>
        <small>
          {minutes} минут, {DIFFICULTY[difficulty].toLowerCase()}
        </small>
      </div>
    )
  }

  const status = advice.status as keyof typeof EMPTY_TITLES
  return (
    <div className="next">
      <p>{isNew ? 'Первый шаг' : 'Следующий шаг'}</p>
      <h1>{isNew ? 'Начни с\u00a0восьми сцен' : EMPTY_TITLES[status]}</h1>
      <p className="reason">
        {isNew
          ? 'Реши, можно ли на это положиться, назови причину и отметь уверенность. Часть сцен надёжна, так что не верить всему подряд не поможет. Не знаешь? Пропусти, это не ошибка.'
          : advice.explanation}
      </p>
      <button className="button light" disabled={busy} onClick={() => start('diagnostic')}>
        {isNew ? 'Начать диагностику' : 'Пройти диагностику ещё раз'} <Icon name="arrow" />
      </button>
      <ActionError error={error} />
    </div>
  )
}

function SceneLink({ scene }: { scene: MapScene }) {
  const state = scene.blind_spot ? 'blind' : scene.is_correct ? 'right' : 'wrong'
  const meaning = { blind: 'слепая зона', right: 'засчитано', wrong: 'не засчитано' }[state]
  return (
    <Link className={`scene-link ${state}`} to={`/attempts/${scene.attempt_id}#scene-${scene.scene_id}`}>
      <i aria-hidden="true" />
      <b>{scene.title}</b>
      <span>
        {CONFIDENCE[scene.confidence]}, {meaning}
      </span>
    </Link>
  )
}

function SkillRow({ skill }: { skill: Skill }) {
  return (
    <li className="skill-row">
      <div>
        <h3>{skill.title}</h3>
        <p>{skill.description}</p>
        <Status status={skill.status} />
        {skill.evidence_at && (
          <small>
            {skill.correct} из {skill.scored}, {formatDate(skill.evidence_at)}
          </small>
        )}
      </div>
      <div className="scene-links">
        {skill.scenes.map((scene) => (
          <SceneLink key={scene.scene_id} scene={scene} />
        ))}
      </div>
    </li>
  )
}

export function Home() {
  useTitle('Мой шаг')
  const { data, error, reload } = useLoad<[Recommendation, Skill[]]>(() =>
    Promise.all([api.recommendation(), api.profile()]),
  )
  if (error) return <ErrorState error={error} retry={reload} />
  if (!data) return <Loading />

  const [advice, skills] = data
  const isNew = skills.every((skill) => skill.status === 'unknown')
  return (
    <>
      <section className="now on-blue" aria-label="Следующий шаг и карта">
        <NextStep advice={advice} isNew={isNew} />
        <VisionMap sectors={toSectors(skills)} />
      </section>
      <section className="page">
        <h2>{isNew ? 'Что проверит диагностика' : 'Твои навыки'}</h2>
        <ul className="skill-rows">
          {skills.map((skill) => (
            <SkillRow key={skill.id} skill={skill} />
          ))}
        </ul>
        <p className="hint">
          Цель: 70% засчитанных сцен. Статус строится на двух сценах, поэтому это первая оценка, а не
          точное измерение.
        </p>
      </section>
    </>
  )
}
