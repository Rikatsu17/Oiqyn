import { Link } from 'react-router'
import type { Confidence, MapScene, Skill } from '../api'
import { CONFIDENCE, formatDate } from '../labels'
import { Status } from './ui'

const LEVELS: Confidence[] = ['guess', 'likely', 'sure']

function Dot({ scene }: { scene: MapScene }) {
  const kind = scene.blind_spot ? 'blind' : scene.is_correct ? 'right' : 'wrong'
  const meaning = scene.blind_spot
    ? 'слепая зона'
    : scene.is_correct
      ? 'засчитано'
      : 'не засчитано'
  return (
    <Link
      className={`dot ${kind}`}
      to={`/attempts/${scene.attempt_id}#scene-${scene.scene_id}`}
      aria-label={`${scene.title}: ${meaning}. Открыть разбор`}
      title={`${scene.title}: ${meaning}`}
    />
  )
}

/** Confidence against the result, for the scenes behind the current skill status. */
export function SkillMap({ skills }: { skills: Skill[] }) {
  return (
    <div className="map">
      <table>
        <thead>
          <tr>
            <th scope="col">Навык</th>
            {LEVELS.map((level) => (
              <th key={level} scope="col">
                {CONFIDENCE[level]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {skills.map((skill) => (
            <tr key={skill.id}>
              <th scope="row">
                <span className="skill-name">{skill.title}</span>
                <Status status={skill.status} />
                {skill.evidence_at && (
                  <small>
                    {skill.correct} из {skill.scored}, {formatDate(skill.evidence_at)}
                  </small>
                )}
              </th>
              {LEVELS.map((level) => (
                <td key={level} data-level={level}>
                  {skill.scenes
                    .filter((scene) => scene.confidence === level)
                    .map((scene) => (
                      <Dot key={scene.scene_id} scene={scene} />
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="legend">
        <li>
          <i className="dot right" /> засчитано
        </li>
        <li>
          <i className="dot wrong" /> не засчитано
        </li>
        <li>
          <i className="dot blind" /> слепая зона: ответ «точно», но сцена не засчитана
        </li>
      </ul>
    </div>
  )
}
