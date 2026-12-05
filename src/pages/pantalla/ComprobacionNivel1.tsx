/**
 * «Comprobar fichas de nivel 1» (Grupo panel): for the session where the players finish their sheets, each step of creation checked on
 * every sheet, green when done, red when missing and amber when the director has to look (talents, starting package). Reads the sheets
 * the panel already loaded; the rules are `lib/comprobarNivel1.ts`.
 */
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Check, ClipboardCheck, X } from 'lucide-react'
import { useWorldConfig, useWorldData } from '../../store/campaignStore'
import { Disclosure } from '../../components/ui'
import { c, font, fs, pill, radius, tone, type Tone } from '../../theme'
import type { Character } from '../../types'
import { comprobarNivel1, resumenComprobacion, type DatosComprobacion, type EstadoComprobacion } from '../../lib/comprobarNivel1'

const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }

const TONO: Record<EstadoComprobacion, Tone> = { ok: tone.esmeralda, falta: tone.rubi, revisar: tone.topacio }
const ETIQUETA: Record<EstadoComprobacion, string> = { ok: 'Hecho', falta: 'Falta', revisar: 'Revisar' }
const ICONO: Record<EstadoComprobacion, typeof Check> = { ok: Check, falta: X, revisar: AlertTriangle }

export function ComprobacionNivel1({ personajes, cId }: { personajes: Character[]; cId: number }) {
  const cfg = useWorldConfig()
  const { data } = useWorldData()
  const datos: DatosComprobacion | null = data ? { caminosHeroicos: data.caminosHeroicos, caminosInvestidos: data.talentos?.caminosInvestidos ?? [] } : null
  const fichas = personajes.map((ch) => ({ ch, lista: comprobarNivel1(ch, cfg, datos) }))
  const listas = fichas.filter((f) => resumenComprobacion(f.lista).falta === 0).length

  return (
    <Disclosure
      headingLevel={3}
      title="Comprobar fichas de nivel 1"
      summary={`${listas} de ${fichas.length} sin nada pendiente`}
      icon={<ClipboardCheck size={18} aria-hidden />}
    >
      <ul style={{ ...listReset, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
        {fichas.map(({ ch, lista }) => {
          const n = resumenComprobacion(lista)
          return (
            <li key={ch.id} style={{ padding: 12, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }}>
              <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                <h4 style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text }}>
                  <Link to={`/campaigns/${cId}/gm/characters/${ch.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{ch.name}</Link>
                </h4>
                <span style={pill(n.falta ? TONO.falta : n.revisar ? TONO.revisar : TONO.ok)}>
                  {n.falta ? `Faltan ${n.falta}` : n.revisar ? `Revisar ${n.revisar}` : 'Lista'}
                </span>
              </header>
              <ul style={{ ...listReset, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {lista.map((x) => {
                  const Icono = ICONO[x.estado]
                  const t = TONO[x.estado]
                  return (
                    <li key={x.clave} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <span
                        title={ETIQUETA[x.estado]}
                        style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, marginTop: 1, borderRadius: radius.full, background: t.bg, border: `1px solid ${t.border}`, color: t.fg }}
                      >
                        <Icono size={12} aria-hidden />
                        <span className="sr-only">{ETIQUETA[x.estado]}</span>
                      </span>
                      <span style={{ fontSize: fs.sm, lineHeight: 1.35 }}>
                        <strong style={{ color: c.text, fontWeight: 650 }}>{x.paso}</strong>
                        <span style={{ display: 'block', color: x.estado === 'ok' ? c.muted : t.fg }}>{x.detalle}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </Disclosure>
  )
}
