/**
 * «Calendario» tab: in-game time for the crew. Everyone with access sees the day the story is on, a grid of weeks (Monday to Sunday, or hies to cobes with the book's calendar) with
 * the published events and the deadlines the director shows (a whole book month at a time once the calendar has the book's date), and the list of what comes. The director also sees his hidden events and
 * deadlines, what overlaps, what is overdue (he decides: made, lost, changed or put off) and what only he knows of each event; he passes
 * days and writes events. Spec: docs/banda/propuesta-calendario.md.
 */
import { useState, type ReactNode } from 'react'
import {
  AlertTriangle, CalendarClock, CalendarPlus, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Lock, Pencil, Plus, Settings2, Trash2, Undo2,
} from 'lucide-react'
import { Badge, Button, Card, ConfirmDialog, Disclosure, EmptyState, ErrorMessage, IconButton, SectionTitle } from '../../components/ui'
import { buttonReset, c, eyebrow, font, fs, numeral, radius, shadow, tone } from '../../theme'
import { eventoAbierto, type BandaEstado, type BandaSecretos, type EstadoEvento } from './estado'
import type { CtxBanda, DocBanda, OpBanda } from './operaciones'
import {
  ESTADO_EVENTO, MOMENTO, borrarEvento, cambiarVisibilidadEvento, cuando, cuandoEvento, delDia, diaSemana, eventosVistos,
  fechaTexto, nombreDia, nombreEnlace, pendientes, plazosAvisos, quedaTexto, reabrirEvento, solapesDelDia, vencido,
  type EventoVisto, type PlazoAviso,
} from './calendario'
import { cortosDeSemana, diasDeSemana, fechaCorta, fechaDelDia, mesDelDia, textoMes, type CalVista } from './fechas'
import { useCalVista } from './useCalendarioMundo'
import { AjustarCalendarioSheet, CerrarEventoSheet, EventoSheet, PasarDiasSheet, PosponerSheet } from './hojasCalendario'
import { textoSuave, useEjecutar } from './etiquetas'

interface Props {
  doc: DocBanda
  /** Only the director's */
  secretos: BandaSecretos | null
  /** The director writes events and passes days */
  editable: boolean
  campaignId: number
  crearCtx: (() => CtxBanda) | null
  aplicar: (op: OpBanda) => void
}

type Hoja =
  | { tipo: 'evento'; visto: EventoVisto | null; dia: number }
  | { tipo: 'cerrar'; visto: EventoVisto; estado: Exclude<EstadoEvento, 'pendiente'> }
  | { tipo: 'posponer'; visto: EventoVisto }
  | { tipo: 'dias' }
  | { tipo: 'ajustar' }

/** Weeks the grid shows at once without the book's date */
const SEMANAS = 3

export function PanelCalendario({ doc, secretos, editable, campaignId, crearCtx, aplicar }: Props) {
  const banda = doc.banda
  const cal = useCalVista(banda.calendario)
  const hoy = cal.dia
  const conFecha = fechaDelDia(cal, hoy) !== null
  // With the book's date the grid shows a whole month and moves by months; without it, three weeks at a time
  const pasoRejilla = conFecha && cal.mundo ? cal.mundo.diasMes : 7 * SEMANAS
  const inicioDe = (dia: number) => mesDelDia(cal, dia)?.primero ?? dia - diaSemana(cal, dia)
  const [seleccionado, setSeleccionado] = useState(hoy)
  // Where the grid starts: the first day of the month shown (maybe before day 1) or, without dates, the first weekday of its first week.
  // It starts on today's month or week
  const [inicioRejilla, setInicioRejilla] = useState(() => inicioDe(hoy))
  const [hoja, setHoja] = useState<Hoja | null>(null)
  const [borrando, setBorrando] = useState<EventoVisto | null>(null)
  const { error, ejecutar } = useEjecutar(aplicar)
  // When the days pass (or the calendar or its date is adjusted, here or in another tab) the selection and the grid follow the new today
  const claveHoy = `${hoy}:${cal.inicioSemana}:${JSON.stringify(cal.fechaInicio ?? null)}:${cal.mundo ? cal.mundo.diasMes : ''}`
  const [hoyVisto, setHoyVisto] = useState(claveHoy)
  if (hoyVisto !== claveHoy) {
    setHoyVisto(claveHoy)
    setSeleccionado(hoy)
    setInicioRejilla(inicioDe(hoy))
  }
  const mes = mesDelDia(cal, inicioRejilla)

  const vistos = eventosVistos(banda, secretos)
  const plazos = plazosAvisos(banda, secretos)
  const vencidos = editable ? vistos.filter((v) => vencido(v, hoy)) : []
  const lista = pendientes(vistos, hoy).filter((v) => !vencidos.includes(v))
  const plazosQueVienen = plazos.filter((p) => p.dia >= hoy).sort((a, b) => a.dia - b.dia)
  const archivo = vistos.filter((v) => !eventoAbierto(v.evento)).sort((a, b) => (b.evento.cerradoEn ?? '').localeCompare(a.evento.cerradoEn ?? ''))
  const delSeleccionado = delDia(vistos, seleccionado)
  const plazosSeleccionado = plazos.filter((p) => p.dia === seleccionado)
  const solapesSeleccionado = solapesDelDia(vistos, seleccionado)
  const irAHoy = () => {
    setSeleccionado(hoy)
    setInicioRejilla(inicioDe(hoy))
  }

  const tarjeta = (v: EventoVisto, solapa = false) => (
    <TarjetaEvento
      key={v.evento.id}
      v={v}
      banda={banda}
      hoy={hoy}
      solapa={solapa}
      acciones={editable ? (
        eventoAbierto(v.evento) ? (
          <>
            <Button size="sm" icon={<Check size={15} aria-hidden />} onClick={() => setHoja({ tipo: 'cerrar', visto: v, estado: vencido(v, hoy) ? 'perdido' : 'cumplido' })}>Cerrar</Button>
            {v.evento.cadaDias === null && (
              <Button size="sm" variant="ghost" icon={<CalendarPlus size={15} aria-hidden />} onClick={() => setHoja({ tipo: 'posponer', visto: v })}>Aplazar</Button>
            )}
            <IconButton label={`Editar ${v.evento.titulo}`} onClick={() => setHoja({ tipo: 'evento', visto: v, dia: v.evento.desde })}><Pencil size={18} aria-hidden /></IconButton>
            <IconButton
              label={v.oculto ? `Mostrar ${v.evento.titulo} a los jugadores` : `Ocultar ${v.evento.titulo} a los jugadores`}
              onClick={() => ejecutar(cambiarVisibilidadEvento(v.evento.id, !v.oculto))}
            >
              {v.oculto ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />}
            </IconButton>
            <IconButton label={`Borrar ${v.evento.titulo}`} onClick={() => setBorrando(v)}><Trash2 size={18} aria-hidden /></IconButton>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" icon={<Undo2 size={15} aria-hidden />} onClick={() => ejecutar(reabrirEvento(v.evento.id))}>Reabrir</Button>
            <IconButton label={`Borrar ${v.evento.titulo}`} onClick={() => setBorrando(v)}><Trash2 size={18} aria-hidden /></IconButton>
          </>
        )
      ) : null}
    />
  )

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Today */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '14px 16px', borderRadius: radius.lg, background: `linear-gradient(160deg, ${tone.zafiro.bg}, ${c.s1} 70%)`, border: `1px solid ${tone.zafiro.border}`, boxShadow: shadow[1] }}>
        <div style={{ flex: '1 1 160px', minWidth: 0 }}>
          <p style={{ ...eyebrow, color: tone.zafiro.fg }}>Hoy</p>
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ ...numeral, fontSize: fs['2xl'], color: c.text }}>{conFecha ? fechaCorta(cal, hoy) : `Día ${hoy}`}</span>
            <span style={{ fontFamily: font.display, fontSize: fs.xl, color: c.muted }}>{nombreDia(cal, hoy)}{conFecha ? ` · día ${hoy}` : ''}</span>
          </p>
        </div>
        {editable && crearCtx && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <Button icon={<CalendarClock size={16} aria-hidden />} onClick={() => setHoja({ tipo: 'dias' })}>Pasar días</Button>
            <IconButton label="Ajustar el calendario" variant="surface" onClick={() => setHoja({ tipo: 'ajustar' })}><Settings2 size={18} aria-hidden /></IconButton>
          </div>
        )}
      </div>

      {vencidos.length > 0 && (
        <section>
          <SectionTitle as="h3">Vencidos</SectionTitle>
          <p style={{ ...textoSuave, marginBottom: 10 }}>Ha pasado su último día. Decide qué fue de ellos: solo tú los ves aquí.</p>
          <div style={{ display: 'grid', gap: 10 }}>{vencidos.map((v) => tarjeta(v))}</div>
        </section>
      )}

      {/* The grid */}
      <section>
        <SectionTitle
          as="h3"
          action={editable ? (
            <Button size="sm" icon={<Plus size={15} aria-hidden />} onClick={() => setHoja({ tipo: 'evento', visto: null, dia: Math.max(seleccionado, 1) })}>Nuevo evento</Button>
          ) : undefined}
        >
          Calendario
        </SectionTitle>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <IconButton label={mes ? 'Mes anterior' : 'Semanas anteriores'} size={36} onClick={() => setInicioRejilla((d) => d - pasoRejilla)} disabled={inicioRejilla <= 1}>
            <ChevronLeft size={16} aria-hidden />
          </IconButton>
          {mes && cal.mundo ? (
            <span aria-live="polite" style={{ flex: 1, minWidth: 0, textAlign: 'center', display: 'grid', gap: 1 }}>
              <span style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text, lineHeight: 1.2 }}>{textoMes(mes.fecha, cal.mundo)}</span>
              <span style={{ fontSize: fs.xs, color: c.subtle }}>Días {Math.max(1, mes.primero)} a {mes.ultimo}</span>
            </span>
          ) : (
            <span style={{ flex: 1, textAlign: 'center', fontSize: fs.sm, color: c.muted }}>
              Días {Math.max(1, inicioRejilla)} a {inicioRejilla + 7 * SEMANAS - 1}
            </span>
          )}
          {(seleccionado !== hoy || inicioRejilla !== inicioDe(hoy)) && <Button size="sm" variant="ghost" onClick={irAHoy}>Hoy</Button>}
          <IconButton label={mes ? 'Mes siguiente' : 'Semanas siguientes'} size={36} onClick={() => setInicioRejilla((d) => d + pasoRejilla)}>
            <ChevronRight size={16} aria-hidden />
          </IconButton>
        </div>
        <Rejilla
          cal={cal}
          desde={mes ? mes.desde : inicioRejilla}
          semanas={mes ? mes.semanas : SEMANAS}
          delMes={mes ? (d) => d >= mes.primero && d <= mes.ultimo : null}
          hoy={hoy}
          seleccionado={seleccionado}
          vistos={vistos}
          plazos={plazos}
          nombre={(d) => (mes ? `${fechaTexto(cal, d)} · día ${d}` : fechaTexto(cal, d))}
          onElegir={setSeleccionado}
        />
        {editable && cal.mundo && !conFecha && (
          <p style={{ ...textoSuave, fontSize: fs.xs, marginTop: 6 }}>
            Pon la fecha del calendario del libro en Ajustar (<Settings2 size={12} aria-label="el botón de ajustes" style={{ verticalAlign: '-2px' }} />) para verlo por meses.
          </p>
        )}
      </section>

      {/* The chosen day */}
      <section aria-live="polite">
        <h3 style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text, marginBottom: 8 }}>
          {fechaTexto(cal, seleccionado)}{' '}
          <span style={{ color: c.muted, fontWeight: 500 }}>{conFecha ? `· día ${seleccionado} ` : ''}· {cuando(seleccionado, hoy)}</span>
        </h3>
        {solapesSeleccionado.size > 0 && (
          <p role="status" style={{ ...textoSuave, display: 'flex', gap: 6, color: tone.rubi.fg, marginBottom: 8 }}>
            <AlertTriangle size={15} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
            Hay eventos a la misma hora: la banda no llega a todos.
          </p>
        )}
        {delSeleccionado.length === 0 && plazosSeleccionado.length === 0 ? (
          <p style={textoSuave}>Nada este día.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {delSeleccionado.map((v) => tarjeta(v, solapesSeleccionado.has(v.evento.id)))}
            {plazosSeleccionado.map((p) => <LineaPlazo key={p.aviso.id} plazo={p} />)}
          </div>
        )}
      </section>

      {/* What comes */}
      <section>
        <SectionTitle as="h3">Lo que viene</SectionTitle>
        {lista.length === 0 && plazosQueVienen.length === 0 && (vistos.length > 0 || plazos.length > 0) ? (
          <p style={textoSuave}>Nada por venir.</p>
        ) : lista.length === 0 && plazosQueVienen.length === 0 ? (
          <EmptyState
            icon={<CalendarClock size={28} aria-hidden />}
            title="El calendario está vacío"
            description={editable
              ? 'Pon en un día lo que la banda no puede perderse: una inspección, una pelea en el foso, el carro que sale cada jueves. Decide qué ven los jugadores.'
              : 'El director aún no ha puesto nada en el calendario.'}
          />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {lista.map((v) => tarjeta(v))}
            {plazosQueVienen.map((p) => <LineaPlazo key={p.aviso.id} plazo={p} conDia={fechaTexto(cal, p.dia)} />)}
          </div>
        )}
      </section>

      {archivo.length > 0 && (
        <Disclosure title={`Archivo (${archivo.length})`} summary="Lo cumplido, perdido o cambiado">
          <div style={{ display: 'grid', gap: 10 }}>{archivo.map((v) => tarjeta(v))}</div>
        </Disclosure>
      )}

      {error && <ErrorMessage message={error} />}

      {hoja?.tipo === 'evento' && (
        <EventoSheet
          key={hoja.visto?.evento.id ?? 'nuevo'}
          visto={hoja.visto}
          banda={banda}
          campaignId={campaignId}
          diaInicial={hoja.dia}
          onClose={() => setHoja(null)}
          aplicar={aplicar}
        />
      )}
      {hoja?.tipo === 'cerrar' && <CerrarEventoSheet visto={hoja.visto} estadoInicial={hoja.estado} onClose={() => setHoja(null)} aplicar={aplicar} />}
      {hoja?.tipo === 'posponer' && <PosponerSheet visto={hoja.visto} banda={banda} onClose={() => setHoja(null)} aplicar={aplicar} />}
      {hoja?.tipo === 'dias' && crearCtx && (
        <PasarDiasSheet
          doc={doc}
          crearCtx={crearCtx}
          onClose={() => setHoja(null)}
          aplicar={(op) => {
            aplicar(op)
            irAHoy()
          }}
        />
      )}
      {hoja?.tipo === 'ajustar' && <AjustarCalendarioSheet banda={banda} onClose={() => setHoja(null)} aplicar={aplicar} />}

      <ConfirmDialog
        open={!!borrando}
        title={borrando ? `¿Borrar «${borrando.evento.titulo}»?` : ''}
        message="Desaparece del calendario, también lo que solo ves tú. No se puede deshacer."
        confirmLabel="Borrar"
        icon="trash"
        onConfirm={() => {
          if (borrando) ejecutar(borrarEvento(borrando.evento.id))
          setBorrando(null)
        }}
        onCancel={() => setBorrando(null)}
      />
    </div>
  )
}

/**
 * The weeks of the grid, Monday to Sunday (hies to cobes): each day is a button with its number (the day of the month in the month view),
 * a mark per event (hidden ones with the director's colour) and per deadline, and a warning when two events overlap. Days before day 1
 * are empty; in the month view, the days of the weeks around it that are not of the month are dimmed
 */
function Rejilla({ cal, desde, semanas, delMes, hoy, seleccionado, vistos, plazos, nombre, onElegir }: {
  cal: CalVista
  desde: number
  semanas: number
  /** Month view: whether a day is of the month shown. null = the three-week view, with campaign day numbers */
  delMes: ((dia: number) => boolean) | null
  hoy: number
  seleccionado: number
  vistos: EventoVisto[]
  plazos: PlazoAviso[]
  nombre: (dia: number) => string
  onElegir: (dia: number) => void
}) {
  const dias = Array.from({ length: 7 * semanas }, (_, i) => desde + i)
  return (
    <div role="grid" aria-label="Calendario de la banda" style={{ display: 'grid', gap: 4 }}>
      <div role="row" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
        {cortosDeSemana(cal).map((d, i) => (
          <span key={d} role="columnheader" aria-label={diasDeSemana(cal)[i]} style={{ ...eyebrow, textAlign: 'center', color: c.subtle }}>{d}</span>
        ))}
      </div>
      {Array.from({ length: semanas }, (_, s) => (
        <div key={s} role="row" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
          {dias.slice(s * 7, s * 7 + 7).map((dia) => {
            if (dia < 1) return <span key={dia} role="gridcell" aria-hidden style={{ minHeight: 56 }} />
            const eventos = delDia(vistos, dia)
            const susPlazos = plazos.filter((p) => p.dia === dia)
            const solapa = solapesDelDia(vistos, dia).size > 0
            const esHoy = dia === hoy
            const elegido = dia === seleccionado
            const fuera = delMes !== null && !delMes(dia)
            const numero = delMes ? (fechaDelDia(cal, dia)?.dia ?? dia) : dia
            const marcas = [
              ...eventos.map((v) => ({ id: v.evento.id, color: v.oculto ? 'var(--gm)' : tone.zafiro.fg })),
              ...susPlazos.map((p) => ({ id: `p-${p.aviso.id}`, color: p.oculto ? 'var(--gm)' : tone.topacio.fg })),
            ]
            const resumen = [
              eventos.length ? `${eventos.length} ${eventos.length === 1 ? 'evento' : 'eventos'}` : '',
              susPlazos.length ? `${susPlazos.length} ${susPlazos.length === 1 ? 'plazo' : 'plazos'}` : '',
              solapa ? 'se solapan' : '',
            ].filter(Boolean).join(', ')
            return (
              <span key={dia} role="gridcell" style={{ minWidth: 0 }}>
                <button
                  type="button"
                  onClick={() => onElegir(dia)}
                  aria-pressed={elegido}
                  aria-current={esHoy ? 'date' : undefined}
                  aria-label={`${nombre(dia)}${esHoy ? ' (hoy)' : ''}${resumen ? `: ${resumen}` : ''}`}
                  className="ui-card--interactive"
                  style={{
                    ...buttonReset, width: '100%', minHeight: 56, padding: '6px 4px', borderRadius: radius.sm, display: 'grid', alignContent: 'start',
                    justifyItems: 'center', gap: 4, position: 'relative',
                    background: elegido ? tone.zafiro.bg : dia < hoy || fuera ? 'transparent' : c.s1,
                    border: `${esHoy || solapa ? 2 : 1}px ${fuera && !esHoy && !elegido && !solapa ? 'dashed' : 'solid'} ${solapa ? tone.rubi.border : esHoy ? tone.zafiro.fg : elegido ? tone.zafiro.border : c.border}`,
                    opacity: fuera && !elegido ? 0.4 : dia < hoy ? 0.6 : 1,
                  }}
                >
                  <span style={{ ...numeral, fontSize: fs.sm, fontWeight: esHoy ? 700 : 500, color: esHoy ? tone.zafiro.fg : fuera ? c.subtle : c.text }}>{numero}</span>
                  {marcas.length > 0 && (
                    <span aria-hidden style={{ display: 'flex', gap: 3, flexWrap: 'wrap', justifyContent: 'center' }}>
                      {marcas.slice(0, 4).map((m) => <span key={m.id} style={{ width: 7, height: 7, borderRadius: '50%', background: m.color }} />)}
                      {marcas.length > 4 && <span style={{ fontSize: 10, lineHeight: '7px', color: c.muted }}>+</span>}
                    </span>
                  )}
                  {solapa && <AlertTriangle size={12} aria-hidden style={{ color: tone.rubi.fg }} />}
                </button>
              </span>
            )
          })}
        </div>
      ))}
      <p style={{ ...textoSuave, fontSize: fs.xs, display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
        <Leyenda color={tone.zafiro.fg} texto="Evento" />
        <Leyenda color={tone.topacio.fg} texto="Plazo del cartel" />
        <Leyenda color="var(--gm)" texto="Solo el director" />
      </p>
    </div>
  )
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: '50%', background: color }} /> {texto}
    </span>
  )
}

/** A deadline of the board on the calendar */
function LineaPlazo({ plazo, conDia }: { plazo: PlazoAviso; conDia?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '10px 12px', borderRadius: radius.md, background: c.s2, border: `1px solid ${tone.topacio.border}` }}>
      <Badge tone="topacio">Último día del aviso</Badge>
      {plazo.oculto && <Badge tone="rubi"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Lock size={11} aria-hidden />Solo tú</span></Badge>}
      <span style={{ flex: '1 1 160px', minWidth: 0, fontSize: fs.sm, fontWeight: 600, color: c.text }}>{plazo.aviso.titulo}</span>
      {conDia && <span style={{ fontSize: fs.xs, color: c.muted }}>{conDia}</span>}
    </div>
  )
}

function TarjetaEvento({ v, banda, hoy, solapa, acciones }: {
  v: EventoVisto
  banda: BandaEstado
  hoy: number
  solapa: boolean
  acciones: ReactNode
}) {
  const e = v.evento
  const p = v.privado
  const queda = quedaTexto(v, hoy)
  const enlace = nombreEnlace(e.enlace, banda)
  const abierto = eventoAbierto(e)
  // The players only know the announced last day; the director sees when it really ends
  const cal = useCalVista(banda.calendario)
  const cuandoLinea = cuandoEvento(e, cal)
  return (
    <Card padding={14} style={{ display: 'grid', gap: 8, ...(solapa ? { borderColor: tone.rubi.border } : {}) }}>
      <div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
          {v.oculto && (
            <Badge tone="rubi"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Lock size={11} aria-hidden />Oculto</span></Badge>
          )}
          {!abierto && <Badge tone={ESTADO_EVENTO[e.estado].tono}>{ESTADO_EVENTO[e.estado].label}</Badge>}
          {queda && <Badge tone={queda.alerta ? 'rubi' : 'zafiro'}>{queda.texto}</Badge>}
          {e.momento && <Badge tone="cuarzo">{MOMENTO[e.momento]}</Badge>}
          {solapa && <Badge tone="rubi"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><AlertTriangle size={11} aria-hidden />Se solapa</span></Badge>}
        </div>
        <h4 style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text, lineHeight: 1.25 }}>{e.titulo}</h4>
        <p style={{ fontSize: fs.xs, color: c.muted, marginTop: 2 }}>{cuandoLinea}</p>
      </div>
      {e.texto && <p style={{ fontSize: fs.sm, color: c.text, lineHeight: 1.5, whiteSpace: 'pre-line' }}>{e.texto}</p>}
      {enlace && <p style={textoSuave}>Va con: {enlace}</p>}
      {!abierto && e.desenlace && <p style={textoSuave}><strong style={{ color: c.text }}>Desenlace:</strong> {e.desenlace}</p>}
      {p && (p.hastaReal !== null || p.notas || p.siCaduca || p.siCambia || p.mision) && (
        <div style={{ ...textoSuave, display: 'flex', gap: 6, alignItems: 'flex-start', color: 'var(--gm)' }}>
          <Lock size={14} aria-hidden style={{ flexShrink: 0, marginTop: 3 }} />
          <div style={{ display: 'grid', gap: 2 }}>
            <span className="sr-only">Solo el director: </span>
            {p.hastaReal !== null && <span>Último día real: {fechaCorta(cal, p.hastaReal)} ({nombreDia(cal, p.hastaReal)})</span>}
            {p.mision && <span>Misión de la pantalla: {p.mision}</span>}
            {p.notas && <span style={{ whiteSpace: 'pre-line' }}>{p.notas}</span>}
            {p.siCaduca && <span>Si pasa sin la banda: {p.siCaduca}</span>}
            {p.siCambia && <span>Cómo puede cambiar: {p.siCambia}</span>}
          </div>
        </div>
      )}
      {acciones && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingTop: 4, borderTop: `1px solid ${tone.cuarzo.border}` }}>
          {acciones}
        </div>
      )}
    </Card>
  )
}

