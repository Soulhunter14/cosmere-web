/**
 * The crew a scene founds and the contacts it gives (`banda:`, `contacto:`), on the GM screen. `BandaEscenaProvider` holds the crew sheet
 * and does it when a scene is marked as played (no button), with a discreet note at the bottom of the screen; `BandaDeEscena` is the box
 * of the scene that says beforehand what marking it will do, and what is already done.
 * Spec: docs/pantalla-director/guion-formato.md «La banda y los contactos de una escena»
 */
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Users, X } from 'lucide-react'
import { IconButton } from '../../components/ui'
import { c, eyebrow, fs, radius, shadow, tone, z } from '../../theme'
import { useCampaignStore } from '../../store/campaignStore'
import { ErrorBanda } from '../banda/operaciones'
import { useBanda } from '../banda/useBanda'
import { usePantalla } from './contexto'
import { anotar } from './estado'
import { leerEscena, type EscenaGuion } from './guion'
import {
  BandaEscenaContext, hayQueHacer, opEscena, planEscena, textosEscena, tieneEfectosBanda, useBandaEscena, type HojaEscena,
} from './bandaEscena'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }

/** The note of the last scene that wrote on the crew: what it did, or why it could not */
type Nota = { tono: 'ok' | 'error'; titulo: string; lineas: string[] }

export function BandaEscenaProvider({ children }: { children: ReactNode }) {
  const { cId, actualizar, ultimoDiario } = usePantalla()
  const b = useBanda(cId)
  const campaign = useCampaignStore((s) => s.currentCampaign)
  const [nota, setNota] = useState<Nota | null>(null)

  const hoja = useMemo<HojaEscena | null>(
    () => (b.carga === 'lista' && b.doc && b.catalogo ? { banda: b.doc.banda, existe: b.existe, catalogo: b.catalogo } : null),
    [b.carga, b.doc, b.catalogo, b.existe],
  )

  const alJugar = useCallback((md: string) => {
    const e = leerEscena(md)
    if (!tieneEfectosBanda(e)) return
    const titulo = `«${e.titulo}»`
    if (!hoja || !b.editable) {
      setNota({
        tono: 'error', titulo,
        lineas: [b.carga === 'cargando'
          ? 'La banda aún no había cargado y no se ha cambiado. Desmarca la escena y vuelve a marcarla como jugada.'
          : 'No se ha podido cambiar la banda: esta campaña no tiene una hoja de banda que puedas editar.'],
      })
      return
    }
    const plan = planEscena(e, hoja)
    const avisos = [
      ...(plan.sinBanda.length ? [`Sin banda no hay dónde añadir: ${plan.sinBanda.join(', ')}.`] : []),
      ...plan.dudas.map((d) => `Duda: ${d}.`),
    ]
    const op = opEscena(plan)
    if (!op) {
      if (avisos.length) setNota({ tono: 'error', titulo, lineas: avisos })
      return
    }
    const textos = textosEscena(plan)
    const jugadores = (campaign?.members ?? []).filter((m) => m.role === 'player').map((m) => m.userId)
    const compartir = !!plan.crear?.visibleTodos
    try {
      b.aplicar(op)
      if (compartir && jugadores.length) b.compartirEnCola(jugadores)
    } catch (err) {
      setNota({ tono: 'error', titulo, lineas: [`No se ha podido cambiar la banda: ${err instanceof ErrorBanda || err instanceof Error ? err.message : 'error'}.`] })
      return
    }
    actualizar((x) => {
      for (const t of textos) anotar(x, { tipo: 'avance', etiqueta: 'La banda', texto: t }, ultimoDiario)
    })
    setNota({
      tono: avisos.length ? 'error' : 'ok',
      titulo,
      lineas: [
        ...textos.map((t) => `${t}.`),
        ...(compartir ? [jugadores.length ? 'La ven todos los jugadores.' : 'No hay jugadores en la campaña con quien compartirla.'] : []),
        ...avisos,
      ],
    })
  }, [hoja, b, campaign, actualizar, ultimoDiario])

  // A note that went well goes away by itself; one with a problem stays until it is closed
  useEffect(() => {
    if (nota?.tono !== 'ok') return
    const t = window.setTimeout(() => setNota(null), 9000)
    return () => window.clearTimeout(t)
  }, [nota])

  const valor = useMemo(() => ({ alJugar, hoja }), [alJugar, hoja])
  const error = b.aviso?.tono === 'error' ? b.aviso.texto : null

  return (
    <BandaEscenaContext.Provider value={valor}>
      {children}
      {(nota || error) && (
        <div
          role={error || nota?.tono === 'error' ? 'alert' : 'status'}
          style={{
            position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(16px + var(--sab))', zIndex: z.fab,
            width: 'min(520px, calc(100vw - 24px))', display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 10px 10px 14px',
            borderRadius: radius.md, background: c.s1, boxShadow: shadow[2],
            border: `1px solid ${error || nota?.tono === 'error' ? tone.rubi.border : tone.esmeralda.border}`,
          }}
        >
          <Users size={16} aria-hidden style={{ color: error || nota?.tono === 'error' ? tone.rubi.fg : tone.esmeralda.fg, flexShrink: 0, marginTop: 2 }} />
          <div style={{ ...stack(4), flex: 1, minWidth: 0, fontSize: fs.sm, color: c.text, lineHeight: 1.4 }}>
            {nota && (
              <>
                <span style={{ ...eyebrow, color: c.subtle }}>La banda · {nota.titulo}</span>
                {nota.lineas.map((l) => <span key={l}>{l}</span>)}
              </>
            )}
            {b.guardando && <span style={{ fontSize: fs.xs, color: c.muted }}>Guardando la banda…</span>}
            {error && <span style={{ color: tone.rubi.fg }}>{error}</span>}
          </div>
          <IconButton label="Cerrar el aviso de la banda" size={32} onClick={() => { setNota(null); b.cerrarAviso() }}>
            <X size={15} aria-hidden />
          </IconButton>
        </div>
      )}
    </BandaEscenaContext.Provider>
  )
}

/** «La banda en esta escena»: what marking the scene as played will do on the crew sheet, and what is already done */
export function BandaDeEscena({ e }: { e: EscenaGuion }) {
  const { hoja } = useBandaEscena()
  if (!tieneEfectosBanda(e)) return null
  const plan = hoja ? planEscena(e, hoja) : null
  const filas: { texto: string; hecho: boolean }[] = []
  if (e.banda) {
    if (plan && !plan.crear) filas.push({ texto: `La banda ya existe: «${e.banda.nombre}» no se crea`, hecho: true })
    else {
      const t = plan ? textosEscena({ ...plan, contactosNuevos: [] })[0] : `Nace la banda: ${e.banda.nombre}`
      filas.push({ texto: `${t}${e.banda.visibleTodos ? ' · la ven todos los jugadores' : ' · solo la ve el director'}`, hecho: false })
    }
  }
  for (const k of e.contactos) {
    const ya = plan?.contactosYa.includes(k.nombre)
    const sin = plan?.sinBanda.includes(k.nombre)
    filas.push({ texto: ya ? `${k.nombre}: ya es contacto de la banda` : sin ? `${k.nombre}: sin banda no se añade` : `Nuevo contacto: ${k.nombre} (${k.relacion})`, hecho: !!ya })
  }
  const pendiente = plan ? hayQueHacer(plan) : true
  return (
    <section aria-labelledby="banda-escena" style={{ ...stack(10), padding: 14, borderRadius: radius.lg, background: c.s2, border: `1px solid ${tone.esmeralda.border}` }}>
      <h3 id="banda-escena" style={{ ...eyebrow, color: tone.esmeralda.fg, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Users size={14} aria-hidden />
        La banda en esta escena
      </h3>
      <p style={{ fontSize: fs.xs, color: c.muted }}>
        {!hoja ? 'Cargando la banda…' : pendiente ? 'Se hace solo al marcar la escena como jugada.' : 'Ya está todo en la banda: marcarla no cambia nada.'}
      </p>
      <ul style={{ ...listReset, ...stack(6) }}>
        {filas.map((f) => (
          <li key={f.texto} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: fs.sm, color: f.hecho ? c.muted : c.text, lineHeight: 1.4 }}>
            {f.hecho
              ? <Check size={15} aria-label="Hecho" style={{ color: tone.esmeralda.fg, flexShrink: 0, marginTop: 2 }} />
              : <span aria-hidden style={{ width: 6, height: 6, borderRadius: radius.full, background: tone.esmeralda.fg, flexShrink: 0, marginTop: 7, marginLeft: 4, marginRight: 5 }} />}
            {f.texto}
          </li>
        ))}
      </ul>
      {plan && plan.dudas.length > 0 && (
        <ul style={{ ...listReset, ...stack(4) }}>
          {plan.dudas.map((d) => <li key={d} style={{ fontSize: fs.xs, color: tone.topacio.fg }}>Duda: {d}</li>)}
        </ul>
      )}
    </section>
  )
}
