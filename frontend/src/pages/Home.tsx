import { Link } from 'react-router'
import { api, type Recommendation, type Skill } from '../api'
import { SkillMap } from '../components/SkillMap'
import { ActionError, ErrorState, Loading } from '../components/ui'
import { useLoad, useStartAttempt, useTitle } from '../hooks'
import { DIFFICULTY } from '../labels'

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
      <section className="next">
        <p className="next-label">{advice.is_review ? 'Следующий шаг: повторение' : 'Следующий шаг'}</p>
        <h1>{title}</h1>
        <p className="reason">{advice.explanation}</p>
        <p className="meta">
          {minutes} минут, {DIFFICULTY[difficulty].toLowerCase()}
        </p>
        <Link className="button marker-button" to={`/activities/${id}`}>
          {advice.is_review ? 'Повторить занятие' : 'Открыть занятие'}
        </Link>
      </section>
    )
  }

  const status = advice.status as keyof typeof EMPTY_TITLES
  return (
    <section className="next">
      <p className="next-label">{isNew ? 'Первый шаг' : 'Следующий шаг'}</p>
      <h1>{isNew ? 'Начни с восьми сцен' : EMPTY_TITLES[status]}</h1>
      <p className="reason">
        {isNew
          ? 'В каждой сцене реши, можно ли на это положиться, покажи основание и отметь уверенность. Надёжные сцены тоже есть, поэтому не верить всему подряд не поможет. Не знаешь ответ? Пропусти, это не считается ошибкой.'
          : advice.explanation}
      </p>
      <button
        className="button marker-button"
        disabled={busy}
        onClick={() => start('diagnostic')}
      >
        {isNew ? 'Начать диагностику' : 'Пройти диагностику ещё раз'}
      </button>
      <ActionError error={error} />
    </section>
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
      <NextStep advice={advice} isNew={isNew} />
      <section className="page">
        <h2>Карта уверенности</h2>
        <p className="lead">
          {isNew
            ? 'После диагностики здесь появятся твои сцены: чем правее точка, тем увереннее был ответ.'
            : 'Точка — одна сцена из последней проверки навыка. Чем правее, тем увереннее был ответ. Нажми, чтобы открыть разбор.'}
        </p>
        <SkillMap skills={skills} />
        <p className="hint">
          Статус строится на двух сценах, поэтому это первая оценка, а не точное измерение. Цель: 70%
          засчитанных сцен.
        </p>
      </section>
    </>
  )
}
