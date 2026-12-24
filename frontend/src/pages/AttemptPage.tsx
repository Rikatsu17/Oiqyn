import { useState } from 'react'
import { useParams } from 'react-router'
import { api, type Attempt } from '../api'
import { ErrorState, Loading } from '../components/ui'
import { useLoad } from '../hooks'
import { Results } from './Results'
import { SceneRunner } from './SceneRunner'

export function AttemptPage() {
  const id = useParams().id!
  const { data, error, reload } = useLoad(() => api.attempt(id), id)
  const [submitted, setSubmitted] = useState<Attempt | null>(null)

  if (error) return <ErrorState error={error} retry={reload} />
  if (!data) return <Loading />

  const attempt = submitted?.id === id ? submitted : data
  return attempt.submitted_at ? (
    <Results key={id} attempt={attempt} />
  ) : (
    <SceneRunner key={id} attempt={attempt} onSubmitted={setSubmitted} />
  )
}
