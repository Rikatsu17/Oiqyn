import type { ApiError, SkillStatus } from '../api'
import { STATUS } from '../labels'

export function Loading() {
  return (
    <div className="loading" role="status">
      <i />
      <span className="sr">Загружаем</span>
    </div>
  )
}

export function ErrorState({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <div className="page narrow">
      <h1>Не получилось загрузить</h1>
      <p>{error.message}</p>
      <button className="button" onClick={retry}>
        Попробовать ещё раз
      </button>
    </div>
  )
}

export function ActionError({ error }: { error: ApiError | null }) {
  return (
    <p className="error" role="alert">
      {error?.message}
    </p>
  )
}

export function Status({ status }: { status: SkillStatus }) {
  return <span className={`status ${status}`}>{STATUS[status]}</span>
}
