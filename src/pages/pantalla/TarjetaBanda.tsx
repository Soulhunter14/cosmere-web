/**
 * The «Banda» card of the Grupo panel: the harms the crew suffers right now because of its goals (of each active goal and of its
 * milestones still pending), so the director has them at hand during play. Only in worlds with a crew sheet, and only when there is
 * some harm in force. It reads the sheet with the same query as «La banda», so marking a milestone there updates it here.
 * Spec: docs/banda/propuesta-metas.md
 */
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { crewApi } from '../../api/crew'
import { c, font, fs, radius, shadow } from '../../theme'
import { normalizarBanda, perjuiciosActivos } from '../banda/estado'
import { claveBanda } from '../banda/useBanda'
import { PerjuiciosActivos } from '../banda/PerjuiciosActivos'

export function TarjetaBanda({ cId }: { cId: number }) {
  const { data } = useQuery({ queryKey: claveBanda(cId), queryFn: () => crewApi.get(cId), retry: false })
  if (!data) return null
  const banda = normalizarBanda(data.state)
  const perjuicios = perjuiciosActivos(banda)
  if (perjuicios.length === 0) return null

  return (
    <article style={{ display: 'grid', gap: 10, padding: 14, borderRadius: radius.lg, background: c.s1, border: `1px solid ${c.border}`, boxShadow: shadow[1] }}>
      <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ fontFamily: font.display, fontSize: fs.xl, fontWeight: 600, lineHeight: 1.2, color: c.text }}>
          Banda{banda.nombre ? <span style={{ color: c.muted, fontWeight: 500 }}> · {banda.nombre}</span> : null}
        </h3>
        <Link
          to={`/campaigns/${cId}/banda`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: fs.sm, fontWeight: 600, color: c.brand, minHeight: 44 }}
        >
          Ver en la banda <ArrowRight size={15} aria-hidden />
        </Link>
      </header>
      <PerjuiciosActivos perjuicios={perjuicios} headingLevel={4} />
    </article>
  )
}
