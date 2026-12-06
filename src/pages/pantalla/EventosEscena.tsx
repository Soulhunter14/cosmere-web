/**
 * «Eventos de esta escena»: the events a scene can put on the crew's calendar (`evento:` lines). Each one says when it happens, the contact
 * it goes with and «Añadir al calendario»: a sheet with the proposed event, which the director checks and changes before saving (hidden from
 * the players by default, linked with the contact). An event with the same title still open on the calendar is not added again. It never
 * touches the session's scenes; the screen only gets the log note.
 * Spec: docs/pantalla-director/guion-formato.md «Eventos de una escena»
 */
import { useState, type CSSProperties } from 'react'
import { CalendarDays, CalendarPlus, Check } from 'lucide-react'
import { Button, ErrorMessage, Field, Input, Select, Sheet, Textarea } from '../../components/ui'
import { c, eyebrow, font, fs, radius, tone } from '../../theme'
import { foldText } from '../../lib/catalogo'
import { usePantalla } from './contexto'
import { anotar } from './estado'
import type { EventoEscena } from './guion'
import { proponerEvento, textoCalendarioMision } from './calendarioMision'
import { useBandaPantalla } from './bandaPantalla'
import { CalendarioPropuesto } from './CalendarioPropuesto'
import { camposDe, datosEvento, eventoDe, type CamposCalendario } from './camposCalendario'
import { useBanda } from '../banda/useBanda'
import { eventoAbierto, type BandaCalendario, type BandaEstado, type BandaSecretos } from '../banda/estado'
import { cuandoEvento, eventosVistos, guardarEvento, minuscula, nuevoIdEvento, privadoVacio } from '../banda/calendario'
import { diasDeSemana } from '../banda/fechas'
import { useCalendarioMundo, useCalVista } from '../banda/useCalendarioMundo'
import { useEjecutar } from '../banda/etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
/** Hooks need a calendar while the crew sheet loads */
const CALENDARIO_VACIO: BandaCalendario = { dia: 1, inicioSemana: 0, fechaInicio: null, eventos: [] }

/** Open events of the calendar with the same title: the event is already there */
const yaEnCalendario = (banda: BandaEstado, secretos: BandaSecretos | null, titulo: string) =>
  eventosVistos(banda, secretos).filter((v) => eventoAbierto(v.evento) && foldText(v.evento.titulo) === foldText(titulo))

/** The crew's contact a guion names (same name, folded); null = none matches */
const contactoDe = (banda: BandaEstado, nombre: string) => {
  const n = foldText(nombre)
  return n ? banda.contactos.find((k) => foldText(k.nombre) === n) ?? null : null
}

export function EventosEscena({ eventos }: { eventos: EventoEscena[] }) {
  const { cId } = usePantalla()
  const banda = useBandaPantalla(cId)
  const mundo = useCalendarioMundo()
  const semana = diasDeSemana({ inicioSemana: 0, mundo })
  const [abierto, setAbierto] = useState<EventoEscena | null>(null)
  if (!banda) return null

  return (
    <section aria-labelledby="eventos-escena" style={{ ...stack(10), padding: 14, borderRadius: radius.lg, background: c.s2, border: `1px solid ${tone.zafiro.border}` }}>
      <h3 id="eventos-escena" style={{ ...eyebrow, color: tone.zafiro.fg, display: 'flex', alignItems: 'center', gap: 6 }}>
        <CalendarDays size={14} aria-hidden />
        Eventos de esta escena
      </h3>
      <ul style={{ ...listReset, ...stack(8) }}>
        {eventos.map((ev) => {
          const ya = yaEnCalendario(banda.banda, banda.secretos, ev.titulo)
          return (
            <li key={ev.titulo} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0, ...stack(4) }}>
                <span style={{ fontFamily: font.display, fontSize: fs.md, fontWeight: 600, lineHeight: 1.25, color: c.text }}>{ev.titulo}</span>
                <span style={{ fontSize: fs.xs, color: c.muted }}>
                  {ya.length > 0 ? cuandoEvento(ya[0].evento, banda.cal) : textoCalendarioMision(ev.calendario, semana, true)}
                  {ev.contacto ? ` · va con ${ev.contacto}` : ''}
                </span>
              </div>
              <Button
                size="sm"
                variant={ya.length > 0 ? 'secondary' : 'gold'}
                icon={ya.length > 0 ? <Check size={15} aria-hidden /> : <CalendarPlus size={15} aria-hidden />}
                onClick={() => setAbierto(ev)}
              >
                {ya.length > 0 ? 'En el calendario' : 'Añadir al calendario'}
              </Button>
            </li>
          )
        })}
      </ul>
      {abierto && <HojaEvento key={abierto.titulo} ev={abierto} onClose={() => setAbierto(null)} />}
    </section>
  )
}

/** Puts an event of the scene on the crew's calendar. Only the crew sheet changes; the screen gets the log note */
function HojaEvento({ ev, onClose }: { ev: EventoEscena; onClose: () => void }) {
  const { actualizar, ultimoDiario, cId } = usePantalla()
  const b = useBanda(cId)
  const { error, ejecutar } = useEjecutar(b.aplicar)
  const doc = b.carga === 'lista' && b.existe && b.editable ? b.doc : null
  const calendario = useCalVista(doc?.banda.calendario ?? CALENDARIO_VACIO)
  const propuesta = doc ? proponerEvento(ev.calendario, calendario.dia, calendario, false) : null
  const ya = doc ? yaEnCalendario(doc.banda, doc.secretos, ev.titulo) : []

  const [id] = useState(() => nuevoIdEvento())
  const [titulo, setTitulo] = useState(ev.titulo)
  const [texto, setTexto] = useState('')
  const [campos, setCampos] = useState<CamposCalendario | null>(null)
  const [contacto, setContacto] = useState<string | null>(null)
  const [hecho, setHecho] = useState<string | null>(null)
  const cal = campos ?? (propuesta ? { ...camposDe(propuesta), anadir: true } : null)
  const sugerido = doc ? contactoDe(doc.banda, ev.contacto) : null
  const idContacto = contacto ?? sugerido?.id ?? ''

  const guardar = () => {
    if (!doc || !cal || ya.length > 0) return
    const datos = datosEvento(cal, titulo, idContacto ? { tipo: 'contacto', id: idContacto } : null, texto)
    let ok = false
    ejecutar(guardarEvento(datos, privadoVacio(), id, !cal.visible), () => { ok = true })
    if (!ok) return
    actualizar((x) => {
      anotar(x, { tipo: 'avance', etiqueta: 'En el calendario', texto: titulo.trim() }, ultimoDiario)
    })
    setHecho(`«${titulo.trim()}» está en el calendario de la banda: ${minuscula(cuandoEvento(eventoDe(datos), calendario))}.${cal.visible ? '' : ' Los jugadores aún no lo ven.'} Anotado en la bitácora.`)
  }

  const valido = !!cal && Number.isInteger(Number(cal.desde)) && Number(cal.desde) >= 1 && !!titulo.trim()
  return (
    <Sheet
      open
      onClose={onClose}
      title={hecho ? 'Calendario de la banda' : `Añadir «${ev.titulo}» al calendario`}
      description={hecho || !doc || ya.length > 0 ? undefined : 'Se guarda en el Calendario de La banda y se anota en la bitácora. La escena no cambia.'}
      maxWidth={560}
      footer={hecho || !doc || ya.length > 0 ? (
        <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>
      ) : (
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button variant="gold" size="lg" style={{ flex: 1 }} icon={<CalendarPlus size={16} aria-hidden />} onClick={guardar} disabled={!valido}>
            Añadir al calendario
          </Button>
        </>
      )}
    >
      {hecho ? (
        <div style={stack(10)}>
          <p role="status" style={{ padding: '10px 12px', borderRadius: radius.md, background: tone.esmeralda.bg, border: `1px solid ${tone.esmeralda.border}`, fontSize: fs.sm, color: c.text }}>
            {hecho}
          </p>
          {b.guardando && <p style={{ fontSize: fs.xs, color: c.muted }}>Guardando la banda…</p>}
          {b.aviso && <ErrorMessage message={b.aviso.texto} />}
        </div>
      ) : !doc ? (
        <p style={{ fontSize: fs.sm, color: c.muted }}>
          {b.carga === 'cargando' ? 'Cargando la banda…' : 'Esta campaña no tiene una banda que puedas editar: no hay calendario donde añadir el evento.'}
        </p>
      ) : (
        <div style={stack(14)}>
          {ya.length === 0 && (
            <>
              <Field label="Título">
                <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} />
              </Field>
              <Field label="Qué se sabe" hint="Lo leen los jugadores cuando lo ven.">
                <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} />
              </Field>
            </>
          )}
          {cal && (
            <CalendarioPropuesto
              textoGuion={textoCalendarioMision(ev.calendario, diasDeSemana(calendario), true)}
              dudas={[...ev.calendario.dudas, ...(propuesta?.dudas ?? [])]}
              cal={cal}
              cambiar={(x) => setCampos({ ...cal, ...x })}
              calendario={calendario}
              yaEnCalendario={ya}
              puedeContarAlAceptar={false}
              textoAnadir={null}
              deAviso={false}
            />
          )}
          {ya.length === 0 && (
            <Field
              label="Va con"
              hint={ev.contacto && !sugerido ? `El guion dice «${ev.contacto}», que no es ningún contacto de la banda: elige uno o déjalo sin contacto.` : 'Un contacto de la banda (lo ven los jugadores que vean el evento).'}
            >
              <Select value={idContacto} onChange={(e) => setContacto(e.target.value)}>
                <option value="">Ningún contacto</option>
                {doc.banda.contactos.map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
              </Select>
            </Field>
          )}
          {error && <ErrorMessage message={error} />}
        </div>
      )}
    </Sheet>
  )
}
