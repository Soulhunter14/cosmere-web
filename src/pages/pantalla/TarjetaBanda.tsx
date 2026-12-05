/**
 * The «Banda» card of the Grupo panel: the crew's day and what comes on its calendar (overdue events first, overlaps marked), and the
 * harms the crew suffers right now because of its goals, so the director has them at hand during play. Only in worlds with a crew
 * sheet, and only when there is something to show. It reads the sheet with the same query as «La banda», so a change there updates it
 * here. The reserve uses `useBandaPantalla` to show the deadline of each mission. Specs: docs/banda/propuesta-metas.md,
 * docs/banda/propuesta-calendario.md
 */
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Lock } from 'lucide-react'
import { Badge } from '../../components/ui'
import { c, font, fs, radius, shadow, tone, type ToneName } from '../../theme'
import { perjuiciosActivos, type BandaCalendario, type BandaEstado, type BandaSecretos } from '../banda/estado'
import { useBandaPantalla } from './bandaPantalla'
import { PerjuiciosActivos } from '../banda/PerjuiciosActivos'
import {
  ESTADO_EVENTO, MOMENTO, cuandoEvento, eventoDeMision, eventosVistos, fechaTexto, pendientes, quedaTexto, solapesDelDia, vencido, type EventoVisto,
} from '../banda/calendario'

/** Events the card lists */
const MAX_EVENTOS = 4

/** The deadline of a mission of the GM screen on the crew's calendar (an event whose «Misión de la pantalla» is its group) */
export function PlazoMision({ banda, secretos, grupo }: { banda: BandaEstado; secretos: BandaSecretos; grupo: string }) {
  const v = eventoDeMision(banda, secretos, grupo)
  if (!v) return null
  const { texto, tono } = insigniaEvento(v, banda.calendario)
  return <Badge tone={tono}>{texto}</Badge>
}

/** How an event of a mission reads in a badge: when it is and what is left while open, its state and title once closed */
export function insigniaEvento(v: EventoVisto, cal: BandaCalendario): { texto: string; tono: ToneName } {
  const hoy = cal.dia
  const queda = quedaTexto(v, hoy)
  if (!queda) return { texto: `${ESTADO_EVENTO[v.evento.estado].label}: ${v.evento.titulo}`, tono: ESTADO_EVENTO[v.evento.estado].tono }
  return { texto: `${cuandoEvento(v.evento, cal)} · ${queda.texto}`, tono: vencido(v, hoy) || queda.alerta ? 'rubi' : 'zafiro' }
}

export function TarjetaBanda({ cId }: { cId: number }) {
  const datos = useBandaPantalla(cId)
  if (!datos) return null
  const { banda, secretos } = datos
  const cal = banda.calendario
  const hoy = cal.dia
  const perjuicios = perjuiciosActivos(banda)
  const vistos = eventosVistos(banda, secretos)
  const proximos = pendientes(vistos, hoy).slice(0, MAX_EVENTOS)
  const solapesHoy = solapesDelDia(vistos, hoy)
  if (perjuicios.length === 0 && proximos.length === 0) return null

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
      {proximos.length > 0 && (
        <section style={{ display: 'grid', gap: 6 }}>
          <h4 style={{ fontSize: fs.sm, fontWeight: 650, color: c.text }}>Hoy es el {fechaTexto(cal, hoy).toLowerCase()}</h4>
          {solapesHoy.size > 0 && (
            <p style={{ display: 'flex', gap: 6, fontSize: fs.sm, color: tone.rubi.fg }}>
              <AlertTriangle size={15} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} /> Hoy hay eventos a la misma hora.
            </p>
          )}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
            {proximos.map((v) => {
              const queda = quedaTexto(v, hoy)
              return (
                <li key={v.evento.id} style={{ display: 'grid', gap: 2 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: fs.sm, color: c.text }}>
                    {v.oculto && <Lock size={13} aria-label="Oculto a los jugadores" style={{ color: 'var(--gm)' }} />}
                    <span style={{ fontWeight: 600 }}>{v.evento.titulo}</span>
                    {queda && <Badge tone={queda.alerta ? 'rubi' : 'zafiro'}>{queda.texto}</Badge>}
                    {v.evento.momento && <Badge tone="cuarzo">{MOMENTO[v.evento.momento]}</Badge>}
                    {solapesHoy.has(v.evento.id) && <Badge tone="rubi">Se solapa</Badge>}
                  </span>
                  <span style={{ fontSize: fs.xs, color: c.muted }}>{cuandoEvento(v.evento, cal)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <PerjuiciosActivos perjuicios={perjuicios} headingLevel={4} />
    </article>
  )
}
