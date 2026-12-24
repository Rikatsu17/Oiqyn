import type { Confidence, Skill, SkillStatus } from './api'

/** What one scene looks like on the map. "pending" is used only by the landing page. */
export type DotState = 'right' | 'wrong' | 'blind' | 'pending'

export interface Sector {
  id: string
  title: string
  status: SkillStatus
  dots: { id: string; confidence: Confidence; state: DotState }[]
}

export const toSectors = (skills: Skill[]): Sector[] =>
  skills.map(({ id, title, status, scenes }) => ({
    id,
    title,
    status,
    dots: scenes.map((scene) => ({
      id: scene.scene_id,
      confidence: scene.confidence,
      state: scene.blind_spot ? 'blind' : scene.is_correct ? 'right' : 'wrong',
    })),
  }))
