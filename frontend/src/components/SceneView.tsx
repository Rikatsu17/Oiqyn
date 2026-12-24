import { useState } from 'react'
import type { Part, SceneBody } from '../api'

interface Props {
  scene: SceneBody
  /** Parts marked with the highlighter: the chosen evidence, or the deciding sign in feedback. */
  marked: string[]
}

/** The material of a scene. Every part can be opened to see what is behind it. */
export function SceneView({ scene, marked }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = scene.parts.find((part) => part.id === openId)

  const part = (item: Part) => (
    <button
      key={item.id}
      type="button"
      className={`part ${item.slot}`}
      aria-expanded={openId === item.id}
      onClick={() => setOpenId(openId === item.id ? null : item.id)}
    >
      <span className={marked.includes(item.id) ? 'marker' : undefined}>{item.text}</span>
    </button>
  )
  const parts = (...slots: Part['slot'][]) =>
    scene.parts.filter((item) => slots.includes(item.slot)).map(part)

  return (
    <div className="material">
      {scene.frame === 'browser' && (
        <div className="frame browser">
          <div className="address">
            {parts('lock')}
            {parts('url')}
          </div>
          <div className="webpage">{parts('heading', 'text', 'button')}</div>
        </div>
      )}

      {scene.frame === 'message' && (
        <div className="frame message">
          <div className="from">{parts('sender')}</div>
          <div className="bubble">{parts('text', 'link')}</div>
        </div>
      )}

      {scene.frame === 'answer' && (
        <div className="frame answer">
          <p className="prompt">{scene.prompt}</p>
          {parts('claim')}
          <div className="sources">{parts('source')}</div>
          {parts('note')}
        </div>
      )}

      {scene.frame === 'sheet' && (
        <div className="frame sheet">
          <div className="grid-scroll">
            <table>
              <thead>
                <tr>
                  <td />
                  {scene.grid![0].map((_, column) => (
                    <th key={column} scope="col">
                      {String.fromCharCode(65 + column)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {scene.grid!.map((row, r) => (
                  <tr key={r}>
                    <th scope="row">{r + 1}</th>
                    {row.map((value, c) => {
                      const name = String.fromCharCode(65 + c) + (r + 1)
                      const cell = scene.parts.find((item) => item.cell === name)
                      return <td key={c}>{cell ? part(cell) : value}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="inspector" aria-live="polite">
        {open ? (
          <>
            <strong>{open.label}</strong>
            <span>{open.detail}</span>
          </>
        ) : (
          'Нажми на любую подчёркнутую часть, чтобы посмотреть, что за ней.'
        )}
      </p>
    </div>
  )
}
