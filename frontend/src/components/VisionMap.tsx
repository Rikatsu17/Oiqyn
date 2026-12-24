import type { CSSProperties } from 'react'
import type { Confidence } from '../api'
import { plural, STATUS } from '../labels'
import type { Sector } from '../vision'

const C = 200
const R = 194
const GAP = 5
// The surer the answer, the closer to the centre, where sight is sharpest.
const RING: Record<Confidence, number> = { sure: 70, likely: 118, guess: 162 }
// Quarters in reading order: top left, top right, bottom left, bottom right.
const QUARTERS = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
]

function quarterPath({ x, y }: { x: number; y: number }) {
  const near = C
  const edge = Math.sqrt(R * R - GAP * GAP)
  const sweep = x * y > 0 ? 1 : 0
  return [
    `M${near + x * GAP} ${near + y * GAP}`,
    `L${near + x * edge} ${near + y * GAP}`,
    `A${R} ${R} 0 0 ${sweep} ${near + x * GAP} ${near + y * edge}Z`,
  ].join('')
}

function place(quarter: { x: number; y: number }, radius: number, index: number, count: number) {
  // Scenes of one skill spread over the quarter, so two of them never cover each other.
  const angle = ((90 * (index + 1)) / (count + 1) + (count === 1 ? 0 : index ? 5 : -5)) * (Math.PI / 180)
  return { x: C + quarter.x * radius * Math.cos(angle), y: C + quarter.y * radius * Math.sin(angle) }
}

function summary(sectors: Sector[]) {
  const blind = sectors.flatMap((s) => s.dots).filter((dot) => dot.state === 'blind').length
  const list = sectors.map((s) => `${s.title}: ${STATUS[s.status].toLowerCase()}`).join('; ')
  return `Карта навыков. ${list}. ${plural(blind, 'слепая зона', 'слепые зоны', 'слепых зон')}.`
}

/**
 * The field of vision. Each quarter is a skill and lights up when the skill reaches its target.
 * An orange dot is a blind spot: the answer was "sure" and did not count.
 */
export function VisionMap({ sectors }: { sectors: Sector[] }) {
  return (
    <div className="vision">
      <svg viewBox="0 0 400 400" role="img" aria-label={summary(sectors)}>
        {sectors.slice(0, 4).map((sector, i) => {
          const path = quarterPath(QUARTERS[i])
          return (
            <g key={sector.id} className={`quarter ${sector.status}`} style={{ '--i': i } as CSSProperties}>
              <path className="dim" d={path} />
              <path className="lit" d={path} />
              {sector.dots.map((dot, n) => {
                const { x, y } = place(QUARTERS[i], RING[dot.confidence], n, sector.dots.length)
                return (
                  <g key={dot.id} className={`dot ${dot.state}`} style={{ translate: `${x}px ${y}px`, '--n': n } as CSSProperties}>
                    <circle className="ping" r="24" />
                    <circle className="core" r="24" />
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      {sectors.slice(0, 4).map((sector) => (
        <p key={sector.id} className={`vision-label ${sector.status}`} aria-hidden="true">
          <b>{sector.title}</b>
          <span>{STATUS[sector.status]}</span>
        </p>
      ))}
    </div>
  )
}
