import { useState, type CSSProperties, type ReactNode } from 'react'
import { Archive, ChevronDown, ChevronUp, Download, Hand, ListPlus, Trash2, Undo2, Upload } from 'lucide-react'
import { Badge, Button, ConfirmDialog, EmptyState, IconButton, Segmented, Sheet } from '../../components/ui'
import { c, eyebrow, font, fs, pill, radius, shadow, tone } from '../../theme'
import { usePantalla } from './contexto'
import { nuevoId, type EscenaPropia } from './estado'
import { leerEscena, tituloDe } from './guion'
import { descargarTexto } from './exportar'
import { ESCENA_META } from './meta'
import { archivoDe, misionesDe, pasarASesion, quitarDeReserva, reservaEnMarkdown, type Mision } from './reserva'
import { useBandaPantalla } from './bandaPantalla'
import { RelacionMision } from './RelacionMision'
import { marcadaPorDirector, marcarMision, misionesActivas, misionesFueraDeReserva, type MisionActiva } from './mision'
import { claveMision } from '../banda/misiones'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
const tarjeta: CSSProperties = { padding: 14, borderRadius: radius.lg, background: c.s1, border: `1px solid ${c.border}`, boxShadow: shadow[1] }
/** A mission the crew has taken on stands out from the pool */
const tarjetaActiva: CSSProperties = { ...tarjeta, border: `1px solid ${tone.amatista.border}`, borderLeft: `4px solid ${tone.amatista.fg}` }
const titulo: CSSProperties = { fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, lineHeight: 1.25, color: c.text }
const explica: CSSProperties = { fontSize: fs.sm, color: c.muted, marginTop: -4 }

const nombreMision = (m: Mision) => m.grupo || 'Escenas sin misión'
const escenas = (n: number) => `${n} escena${n === 1 ? '' : 's'}`

/** The lists of the reserve, one at a time */
type Pestana = 'activas' | 'preparadas' | 'fuera'

/** What a removal asks to confirm: a whole mission or one scene */
type Quitar = { tipo: 'mision'; mision: Mision } | { tipo: 'escena'; escena: EscenaPropia }

/** The missions the crew has taken on that wait for a session, with the crew sheet (null while it loads or without a crew) */
export function useMisionesActivas(): MisionActiva[] {
  const { estado, cId } = usePantalla()
  return misionesActivas(estado, useBandaPantalla(cId))
}

/** «Reserva · 37 · 2 activas»: the text of the buttons that open the reserve */
export function textoBotonReserva(escenasEnReserva: number, activas: number) {
  return `Reserva${escenasEnReserva > 0 ? ` · ${escenasEnReserva}` : ''}${activas > 0 ? ` · ${activas} activa${activas === 1 ? '' : 's'}` : ''}`
}

/**
 * «Reserva»: the side missions prepared out of the session, in two lists (tabs, with a third for those already out of it). «Activas» are those the crew has taken on (its notice accepted on
 * the board, or the director's mark when it fell on them) and the director still has to bring to a session, even with no scene written
 * yet; «Preparadas» is the pool, all the crew has not taken on. The director adds a whole mission or one scene right after the current
 * scene (or at the end) when the table goes that way; they leave the reserve, and the mission leaves «Activas». It also imports,
 * downloads and removes. Spec: docs/pantalla-director/misiones-activar.md §«Activas y preparadas»
 */
export function HojaReserva({ onClose, onImportar, onVer, vista }: {
  onClose: () => void
  /** Opens «Importar» with «A la reserva» chosen */
  onImportar: () => void
  /** Shows a scene of the session (after adding it) and closes the sheet */
  onVer: (id: string) => void
  /** The scene read only, for «Ver» */
  vista: (esc: EscenaPropia) => ReactNode
}) {
  const { estado, actualizar, cId } = usePantalla()
  const banda = useBandaPantalla(cId)
  const [abierta, setAbierta] = useState<string | null>(null)
  const [quitando, setQuitando] = useState<Quitar | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; id: string | null } | null>(null)
  /** The list chosen (null = the first with something to do: «Activas» when there is one) */
  const [elegida, setElegida] = useState<Pestana | null>(null)
  const misiones = misionesDe(estado.reserva)
  const activas = misionesActivas(estado, banda)
  const activa = (grupo: string) => activas.find((a) => a.grupo && claveMision(a.grupo) === claveMision(grupo)) ?? null
  const preparadas = misiones.filter((m) => !activa(m.grupo))
  const conEscenas = misiones.filter((m) => activa(m.grupo))
  const sinEscenas = activas.filter((a) => a.enReserva === 0)
  /** Missions the crew sheet links to (or the director marked) that are neither in the reserve nor waiting (in the session, played or closed) */
  const vistos = [...misiones.map((m) => m.grupo), ...sinEscenas.map((a) => a.grupo)]
  const fuera = [...(banda ? misionesFueraDeReserva(banda, vistos) : []), ...estado.misionesMarcadas]
    .filter((g, i, todas) => !vistos.some((v) => claveMision(v) === claveMision(g)) && todas.findIndex((h) => claveMision(h) === claveMision(g)) === i)
  const pestana: Pestana = elegida === 'fuera' && fuera.length === 0 ? 'preparadas' : elegida ?? (activas.length > 0 ? 'activas' : 'preparadas')
  const pestanas: { value: Pestana; label: string; ariaLabel: string }[] = [
    { value: 'activas', label: `Activas · ${activas.length}`, ariaLabel: `Activas, pendientes de llevar a la sesión: ${activas.length}` },
    { value: 'preparadas', label: `Preparadas · ${preparadas.length}`, ariaLabel: `Preparadas: ${preparadas.length}` },
    ...(fuera.length > 0 ? [{ value: 'fuera' as const, label: `Fuera · ${fuera.length}`, ariaLabel: `Fuera de la reserva: ${fuera.length}` }] : []),
  ]
  const actualId = estado.escenaActual?.origen === 'propia' && estado.escenasPropias.some((e) => e.id === estado.escenaActual?.escenaId)
    ? estado.escenaActual.escenaId
    : null
  const actual = actualId ? estado.escenasPropias.find((e) => e.id === actualId) : undefined
  const donde = actual ? `tras «${tituloDe(actual)}»` : 'al final de la sesión'

  const anadir = (ids: string[], que: string) => {
    let primera: string | null = null
    actualizar((b) => { primera = pasarASesion(b, ids, nuevoId)[0] ?? null })
    const s = ids.length === 1 ? '' : 's'
    setAviso({ texto: actual ? `${que} añadida${s} a la sesión ${donde}.` : `${que} añadida${s} al final de la sesión.`, id: primera })
  }

  const marcar = (grupo: string, si: boolean) => {
    actualizar((b) => marcarMision(b, grupo, si))
    setAviso({
      texto: si ? `«${grupo}» pasa a activas: la banda ya la tiene entre manos.` : `«${grupo}» ya no está marcada como activa.`,
      id: null,
    })
  }

  const confirmarQuitar = () => {
    if (!quitando) return
    const ids = quitando.tipo === 'mision' ? quitando.mision.escenas.map((e) => e.id) : [quitando.escena.id]
    actualizar((b) => quitarDeReserva(b, ids))
    setAviso({ texto: quitando.tipo === 'mision' ? `«${nombreMision(quitando.mision)}» quitada de la reserva.` : `«${tituloDe(quitando.escena)}» quitada de la reserva.`, id: null })
    setQuitando(null)
  }

  /** Under an active mission: how the crew took it on, and the director's way back when it was his mark */
  const comoActiva = (a: MisionActiva, sinEscenasAqui: boolean) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      {a.aceptacion === 'marca' && <Badge tone="amatista">Entre manos · marcada por ti</Badge>}
      {a.aceptacion === 'marca' && (
        <Button size="sm" variant="ghost" icon={<Undo2 size={14} aria-hidden />} onClick={() => marcar(a.grupo, false)}>
          {sinEscenasAqui ? 'Quitar la marca' : 'Devolver a preparadas'}
        </Button>
      )}
    </div>
  )

  const tarjetaMision = (m: Mision) => {
    const a = activa(m.grupo)
    return (
      <li key={m.grupo || '-'} style={{ ...(a ? tarjetaActiva : tarjeta), ...stack(10) }}>
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <p style={{ ...eyebrow, color: a ? tone.amatista.fg : tone.gold.fg }}>Misión · {escenas(m.escenas.length)}</p>
            <h4 style={titulo}>{nombreMision(m)}</h4>
            {m.grupo && (
              <div style={{ ...stack(6), marginTop: 6 }}>
                <RelacionMision grupo={m.grupo} datos={banda} />
                {a ? comoActiva(a, false) : (
                  <div>
                    <Button size="sm" variant="ghost" icon={<Hand size={14} aria-hidden />} onClick={() => marcar(m.grupo, true)}>
                      La banda ya la tiene entre manos
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <Button size="sm" variant="gold" icon={<ListPlus size={15} aria-hidden />} onClick={() => anadir(m.escenas.map((e) => e.id), `«${nombreMision(m)}» (${escenas(m.escenas.length)})`)}>
              Añadir misión
            </Button>
            <IconButton label={`Descargar «${nombreMision(m)}» en .md`} variant="surface" size={36} onClick={() => descargarTexto(archivoDe(m.grupo), reservaEnMarkdown(m.escenas))}>
              <Download size={15} aria-hidden />
            </IconButton>
            <IconButton label={`Quitar «${nombreMision(m)}» de la reserva`} variant="danger" size={36} onClick={() => setQuitando({ tipo: 'mision', mision: m })}>
              <Trash2 size={15} aria-hidden />
            </IconButton>
          </div>
        </header>
        <ol style={{ ...listReset, ...stack(6) }}>
          {m.escenas.map((esc, i) => {
            const e = leerEscena(esc.md)
            const meta = ESCENA_META[e.tipo]
            const Icono = meta.icon
            const viendo = abierta === esc.id
            return (
              <li key={esc.id} style={{ ...stack(8), padding: '8px 10px', borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ ...numeralPeq, color: c.subtle }}>{i + 1}</span>
                  <span style={{ ...pill(meta.tone), fontSize: fs.xs }}><Icono size={13} aria-hidden />{meta.label}</span>
                  <span style={{ flex: '1 1 160px', minWidth: 0, fontWeight: 600, color: c.text }}>{e.titulo}</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={viendo ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />}
                      aria-expanded={viendo}
                      onClick={() => setAbierta(viendo ? null : esc.id)}
                    >
                      Ver
                    </Button>
                    <IconButton label={`Quitar «${e.titulo}» de la reserva`} variant="danger" size={36} onClick={() => setQuitando({ tipo: 'escena', escena: esc })}>
                      <Trash2 size={15} aria-hidden />
                    </IconButton>
                  </div>
                </div>
                {viendo && vista(esc)}
              </li>
            )
          })}
        </ol>
      </li>
    )
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Reserva de misiones"
      description={`Misiones secundarias preparadas fuera de la sesión: no cuentan como pendientes ni se archivan al terminar. Lo que añadas entra ${donde}.`}
      maxWidth={860}
      footer={<Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>}
    >
      <div style={stack(14)}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary" icon={<Upload size={15} aria-hidden />} onClick={onImportar}>Importar a la reserva</Button>
          {estado.reserva.length > 0 && (
            <Button size="sm" variant="ghost" icon={<Download size={15} aria-hidden />} onClick={() => descargarTexto('Reserva.md', reservaEnMarkdown(estado.reserva))}>
              Descargar .md
            </Button>
          )}
        </div>

        <div role="status" className={aviso ? undefined : 'sr-only'}>
          {aviso && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 12px', borderRadius: radius.md, background: tone.esmeralda.bg, border: `1px solid ${tone.esmeralda.border}` }}>
              <p style={{ flex: '1 1 220px', fontSize: fs.sm, color: c.text }}>{aviso.texto}</p>
              {aviso.id && estado.escenasPropias.some((e) => e.id === aviso.id) && (
                <Button size="sm" variant="ghost" onClick={() => aviso.id && onVer(aviso.id)}>Ir a la escena</Button>
              )}
            </div>
          )}
        </div>

        {misiones.length === 0 && activas.length === 0 && fuera.length === 0 ? (
          <EmptyState
            icon={<Archive size={22} aria-hidden />}
            title="La reserva está vacía"
            description="Importa aquí las misiones secundarias (un .md con un «# Misión» y sus «## Escena») para tenerlas a mano sin cargarlas en la sesión."
            action={<Button icon={<Upload size={16} aria-hidden />} onClick={onImportar}>Importar a la reserva</Button>}
          />
        ) : (
          <>
            {/* Stays on top while a long list scrolls, so changing list never needs going back up */}
            <div style={{ position: 'sticky', top: 0, zIndex: 1, background: c.s1, paddingBlock: 4 }}>
              <Segmented<Pestana> ariaLabel="Lista de la reserva" value={pestana} onChange={setElegida} options={pestanas} />
            </div>

            {pestana === 'activas' && (
              <section aria-labelledby="reserva-activas" style={stack(10)}>
                <h3 id="reserva-activas" style={{ ...eyebrow, color: tone.amatista.fg }}>Activas · pendientes de llevar a la sesión</h3>
                <p style={explica}>
                  {activas.length > 0
                    ? 'La banda ya las ha aceptado: en el Cartel o porque las has marcado tú. Pasa sus escenas a la sesión cuando toque.'
                    : 'Ninguna. Una misión llega aquí cuando la banda acepta su aviso en el Cartel o cuando marcas que la banda ya la tiene entre manos.'}
                </p>
                {activas.length > 0 && (
                  <ul style={{ ...listReset, ...stack(12) }}>
                    {conEscenas.map(tarjetaMision)}
                    {sinEscenas.map((a) => (
                      <li key={a.grupo} style={{ ...tarjetaActiva, ...stack(8) }}>
                        <p style={{ ...eyebrow, color: tone.amatista.fg }}>Misión · sin escenas</p>
                        <h4 style={titulo}>{a.grupo}</h4>
                        <p style={{ fontSize: fs.sm, color: c.text }}>Sin escenas en la reserva: prepáralas e impórtalas aquí para llevarla a la sesión.</p>
                        <RelacionMision grupo={a.grupo} datos={banda} />
                        {comoActiva(a, true)}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {pestana === 'preparadas' && (
              <section aria-labelledby="reserva-preparadas" style={stack(10)}>
                <h3 id="reserva-preparadas" style={{ ...eyebrow, color: tone.gold.fg }}>Preparadas</h3>
                <p style={explica}>
                  {preparadas.length > 0
                    ? 'El pool: lo que la banda aún no ha aceptado.'
                    : misiones.length > 0 ? 'Ninguna: todas las misiones de la reserva están activas.' : 'Ninguna: importa aquí las misiones que prepares.'}
                </p>
                {preparadas.length > 0 && <ul style={{ ...listReset, ...stack(12) }}>{preparadas.map(tarjetaMision)}</ul>}
              </section>
            )}

            {pestana === 'fuera' && (
              <section aria-labelledby="reserva-fuera" style={stack(10)}>
                <h3 id="reserva-fuera" style={{ ...eyebrow, color: c.subtle }}>Fuera de la reserva</h3>
                <p style={explica}>Misiones con aviso o evento en la banda, o marcadas por ti, cuyas escenas ya no están en la reserva: en la sesión, jugadas o cerradas.</p>
                <ul style={{ ...listReset, ...stack(10) }}>
                  {fuera.map((g) => (
                    <li key={g} style={{ ...tarjeta, ...stack(8) }}>
                      <h4 style={titulo}>{g}</h4>
                      <RelacionMision grupo={g} datos={banda} />
                      {marcadaPorDirector(estado, g) && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Badge tone="amatista">Entre manos · marcada por ti</Badge>
                          <Button size="sm" variant="ghost" icon={<Undo2 size={14} aria-hidden />} onClick={() => marcar(g, false)}>Quitar la marca</Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        open={!!quitando}
        title={`¿Quitar «${!quitando ? '' : quitando.tipo === 'mision' ? nombreMision(quitando.mision) : tituloDe(quitando.escena)}» de la reserva?`}
        message={quitando?.tipo === 'mision'
          ? `Se borran sus ${escenas(quitando.mision.escenas.length)} de la reserva. La sesión no cambia. Esta acción no se puede deshacer (descárgala antes si la quieres guardar).`
          : 'Se borra la escena de la reserva. La sesión no cambia. Esta acción no se puede deshacer.'}
        confirmLabel="Quitar"
        icon="trash"
        onConfirm={confirmarQuitar}
        onCancel={() => setQuitando(null)}
      />
    </Sheet>
  )
}

const numeralPeq: CSSProperties = { fontFamily: font.mono, fontSize: fs.xs, minWidth: 16, textAlign: 'right' }
