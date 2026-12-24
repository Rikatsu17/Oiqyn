// Shapes match backend/app/schemas.py. The full contract is at http://localhost:8000/docs

export type Kind = 'diagnostic' | 'practice' | 'recheck'
export type Decision = 'use' | 'reject'
export type Confidence = 'guess' | 'likely' | 'sure'
export type SkillStatus = 'met' | 'needs_practice' | 'unknown'

export interface User {
  id: string
  email: string
  name: string
  role: string
}

export interface Part {
  id: string
  slot: 'url' | 'lock' | 'heading' | 'text' | 'button' | 'claim' | 'source' | 'note' | 'sender' | 'link' | 'cell'
  label: string
  text: string
  detail: string
  cell?: string
}

export interface SceneBody {
  title: string
  frame: 'browser' | 'answer' | 'message' | 'sheet'
  situation: string
  question: string
  actions: Record<Decision, string>
  parts: Part[]
  prompt?: string
  grid?: string[][]
}

export interface SceneResult {
  decision: Decision | null
  evidence: string | null
  confidence: Confidence | null
  skipped: boolean
  is_correct: boolean | null
  blind_spot: boolean
  correct_decision: Decision
  correct_evidence: string[]
  explanation: string
  check_tip: string
}

export interface Scene {
  id: string
  skill_id: string
  body: SceneBody
  result: SceneResult | null
}

export interface AttemptSummary {
  id: string
  kind: Kind
  activity_id: string | null
  created_at: string
  submitted_at: string | null
  correct: number
  scored: number
  skills: { skill_id: string; correct: number; scored: number }[]
}

export interface Attempt extends AttemptSummary {
  scenes: Scene[]
}

export interface Answer {
  scene_id: string
  skipped?: boolean
  decision?: Decision
  evidence?: string
  confidence?: Confidence
}

export interface MapScene {
  attempt_id: string
  scene_id: string
  title: string
  confidence: Confidence
  is_correct: boolean
  blind_spot: boolean
}

export interface Mastery {
  model_version: string
  start: number
  probability: number
  steps: { kind: Kind; probability: number; scenes: number }[]
}

export interface Skill {
  id: string
  title: string
  area: string
  description: string
  status: SkillStatus
  correct: number | null
  scored: number | null
  evidence_at: string | null
  scenes: MapScene[]
  mastery: Mastery | null
}

export interface ActivitySummary {
  id: string
  version: number
  skill_id: string
  title: string
  objective: string
  minutes: number
  difficulty: number
  prerequisites: string[]
  completed: boolean
}

export interface Activity extends ActivitySummary {
  steps: { title: string; text: string; example: string }[]
  practised: boolean
}

export interface Recommendation {
  decision_id: string
  status: 'RECOMMENDED' | 'ASSESSMENT_REQUIRED' | 'NO_ELIGIBLE_CONTENT' | 'TARGETS_MET'
  activity: ActivitySummary | null
  is_review: boolean
  explanation: string
  gaps: string[]
  unknown: string[]
  blockers: string[]
}

export class ApiError extends Error {
  status: number
  fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

async function request<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.detail ?? 'Сервер не ответил как надо. Попробуй ещё раз.',
      data?.fields,
    )
  }
  return data as T
}

export const api = {
  me: () => request<User>('/auth/me'),
  register: (data: { email: string; name: string; password: string }) =>
    request<User>('/auth/register', data),
  login: (data: { email: string; password: string }) => request<User>('/auth/login', data),
  logout: () => request<void>('/auth/logout', undefined, 'POST'),
  profile: () => request<Skill[]>('/profile'),
  recommendation: () => request<Recommendation>('/recommendation'),
  activities: () => request<ActivitySummary[]>('/activities'),
  activity: (id: string) => request<Activity>(`/activities/${id}`),
  complete: (id: string) => request<void>(`/activities/${id}/complete`, undefined, 'POST'),
  attempts: () => request<AttemptSummary[]>('/attempts'),
  attempt: (id: string) => request<Attempt>(`/attempts/${id}`),
  start: (kind: Kind, activity_id?: string) =>
    request<Attempt>('/attempts', { kind, activity_id }),
  submit: (id: string, answers: Answer[]) =>
    request<Attempt>(`/attempts/${id}/submit`, { answers }),
}
