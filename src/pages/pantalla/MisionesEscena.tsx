/**
 * «Misiones de esta escena»: the side missions a scene of the session can open (`mision:` lines). Each one says where its scenes are
 * (in the reserve, in the session, played, or not prepared) and has «Activar misión»: a confirmation sheet that adds the mission's
 * scenes from the reserve right after the current scene and notes it in the log. Spec: docs/pantalla-director/misiones-activar.md
 */
import { useState, type CSSProperties } from 'react'
import { Flag, ListPlus } from 'lucide-react'
import { Button, Sheet } from '../../components/ui'
import { c, eyebrow, font, fs, pill, radius, tone, type Tone } from '../../theme'
import { usePantalla } from './contexto'
import { anotar, nuevoId } from './estado'
import { leerEscena, tituloDe } from './guion'
import { pasarASesion, situacionMision, type SituacionMision } from './reserva'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
const escenas = (n: number) => `${n} escena${n === 1 ? '' : 's'}`

/** What the row says about a mission, from where its scenes are */
function etiqueta(s: SituacionMision): { texto: string; tono: Tone } {
  if (s.enSesion.length > 0) return { texto: `En la sesión · ${escenas(s.enSesion.length)}`, tono: tone.zafiro }
  if (s.enReserva.length > 0) return { texto: `En la reserva · ${escenas(s.enReserva.length)}`, tono: tone.gold }
  if (s.archivadas.length > 0) return { texto: 'Jugada', tono: tone.esmeralda }
  return { texto: 'Sin preparar', tono: tone.cuarzo }
}

export function MisionesEscena({ misiones, onVer }: {
  /** Groups of the missions, as the scene writes them */
  misiones: string[]
  /** Shows a scene of the session (the first one added) */
  onVer: (id: string) => void
}) {
  const { estado } = usePantalla()
  const [activando, setActivando] = useState<string | null>(null)

  return (
    <section aria-labelledby="misiones-escena" style={{ ...stack(10), padding: 14, borderRadius: radius.lg, background: c.s2, border: `1px solid ${tone.gold.border}` }}>
      <h3 id="misiones-escena" style={{ ...eyebrow, color: tone.gold.fg, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Flag size={14} aria-hidden />
        Misiones de esta escena
      </h3>
      <ul style={{ ...listReset, ...stack(8) }}>
        {misiones.map((grupo) => {
          const s = situacionMision(estado, grupo)
          const et = etiqueta(s)
          return (
            <li key={grupo} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0, ...stack(4) }}>
                <span style={{ fontFamily: font.display, fontSize: fs.md, fontWeight: 600, lineHeight: 1.25, color: c.text }}>{grupo}</span>
                <span style={{ ...pill(et.tono), fontSize: fs.xs, alignSelf: 'flex-start' }}>{et.texto}</span>
              </div>
              <Button size="sm" variant="gold" icon={<Flag size={15} aria-hidden />} onClick={() => setActivando(grupo)}>
                Activar misión
              </Button>
            </li>
          )
        })}
      </ul>
      {activando && <HojaActivarMision grupo={activando} onClose={() => setActivando(null)} onVer={onVer} />}
    </section>
  )
}

/**
 * Confirms that the heroes take a side mission on: its scenes in the reserve (if any) go into the session after the current scene, and
 * the log notes «Misión activada». Pressing it again for a mission already in the session only notes it again.
 */
function HojaActivarMision({ grupo, onClose, onVer }: { grupo: string; onClose: () => void; onVer: (id: string) => void }) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const s = situacionMision(estado, grupo)
  const [conEscenas, setConEscenas] = useState(true)
  const [hecho, setHecho] = useState<{ texto: string; id: string | null } | null>(null)
  const actualId = estado.escenaActual?.origen === 'propia' ? estado.escenaActual.escenaId : null
  const actual = actualId ? estado.escenasPropias.find((e) => e.id === actualId) : undefined
  const donde = actual ? `tras «${tituloDe(actual)}»` : 'al final de la sesión'
  const anadir = conEscenas && s.enReserva.length > 0

  const activar = () => {
    let primera: string | null = null
    const ids = s.enReserva.map((e) => e.id)
    actualizar((b) => {
      if (anadir) primera = pasarASesion(b, ids, nuevoId)[0] ?? null
      anotar(b, { tipo: 'avance', etiqueta: 'Misión activada', texto: grupo }, ultimoDiario)
    })
    setHecho({
      texto: anadir ? `«${grupo}» activada: ${escenas(ids.length)} ${ids.length === 1 ? 'añadida' : 'añadidas'} a la sesión ${donde}.` : `«${grupo}» activada y anotada en la bitácora.`,
      id: primera,
    })
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={hecho ? 'Misión activada' : `Activar «${grupo}»`}
      description={hecho ? undefined : 'Los héroes se meten en esta misión secundaria. Queda anotado en la bitácora.'}
      footer={hecho ? (
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>
          {hecho.id && (
            <Button size="lg" style={{ flex: 1 }} onClick={() => { const id = hecho.id; onClose(); if (id) onVer(id) }}>Ir a la escena</Button>
          )}
        </>
      ) : (
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button variant="gold" size="lg" style={{ flex: 1 }} icon={<Flag size={16} aria-hidden />} onClick={activar}>Activar misión</Button>
        </>
      )}
    >
      {hecho ? (
        <p role="status" style={{ padding: '10px 12px', borderRadius: radius.md, background: tone.esmeralda.bg, border: `1px solid ${tone.esmeralda.border}`, fontSize: fs.sm, color: c.text }}>
          {hecho.texto}
        </p>
      ) : (
        <div style={stack(12)}>
          {s.enReserva.length > 0 ? (
            <div style={stack(8)}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minHeight: 44, fontSize: fs.sm, color: c.text, cursor: 'pointer' }}>
                <input type="checkbox" checked={conEscenas} onChange={(ev) => setConEscenas(ev.target.checked)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--brand)' }} />
                <span>
                  <ListPlus size={15} aria-hidden style={{ verticalAlign: '-2px', marginRight: 6, color: tone.gold.fg }} />
                  Añadir sus {escenas(s.enReserva.length)} de la reserva a la sesión, {donde}.
                </span>
              </label>
              <ol style={{ ...stack(4), margin: 0, paddingLeft: 40, fontSize: fs.sm, color: c.muted }}>
                {s.enReserva.map((e) => <li key={e.id}>{leerEscena(e.md).titulo}</li>)}
              </ol>
            </div>
          ) : (
            <p style={{ fontSize: fs.sm, color: c.muted }}>
              {s.enSesion.length > 0
                ? `Sus escenas ya están en la sesión (${escenas(s.enSesion.length)}).`
                : s.archivadas.length > 0
                  ? 'Sus escenas ya se jugaron en una sesión anterior.'
                  : 'No hay escenas de esta misión en la reserva: solo se anota en la bitácora.'}
            </p>
          )}
        </div>
      )}
    </Sheet>
  )
}
