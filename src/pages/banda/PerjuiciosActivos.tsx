/**
 * «Perjuicios activos»: what the crew suffers right now because of its goals (that of each active goal and those of its milestones still
 * pending). Text only: the director applies them by hand. Shown on the «Metas» tab and on the «Banda» card of the GM screen's Grupo
 * panel. Spec: docs/banda/propuesta-metas.md
 */
import { useId } from 'react'
import { TriangleAlert } from 'lucide-react'
import { c, fs, radius, tone } from '../../theme'
import type { PerjuicioActivo } from './estado'

export function PerjuiciosActivos({ perjuicios, headingLevel = 3 }: { perjuicios: PerjuicioActivo[]; headingLevel?: 3 | 4 }) {
  const tituloId = useId()
  if (perjuicios.length === 0) return null
  const Titulo = headingLevel === 4 ? 'h4' : 'h3'
  return (
    <section
      aria-labelledby={tituloId}
      style={{ display: 'grid', gap: 8, padding: '10px 12px', borderRadius: radius.md, background: tone.rubi.bg, border: `1px solid ${tone.rubi.border}` }}
    >
      <Titulo id={tituloId} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: fs.sm, fontWeight: 650, color: tone.rubi.fg }}>
        <TriangleAlert size={16} aria-hidden style={{ flexShrink: 0 }} />
        Perjuicios activos
      </Titulo>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {perjuicios.map((p) => (
          <li key={p.clave} style={{ display: 'grid', gap: 2 }}>
            <span style={{ fontSize: fs.sm, lineHeight: 1.45, color: c.text }}>{p.texto}</span>
            <span style={{ fontSize: fs.xs, color: c.muted }}>
              «{p.meta}» · {p.hito ? <>hasta cumplir «{p.hito}»</> : 'mientras siga activa'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
