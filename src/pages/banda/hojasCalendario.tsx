/**
 * Sheets of the «Calendario» tab (the director): write an event, close it, put it off, pass days and adjust the calendar.
 * Spec: docs/banda/propuesta-calendario.md.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, Lock } from 'lucide-react'
import { Badge, Button, ErrorMessage, Field, Input, Segmented, Select, Sheet, Stepper, Switch, Textarea } from '../../components/ui'
import { c, font, fs, numeral, radius, tone } from '../../theme'
import { eventoAbierto, type BandaEstado, type EstadoEvento, type EventoCalendario, type EventoPrivado, type MomentoDia } from './estado'
import type { CtxBanda, DocBanda, OpBanda } from './operaciones'
import {
  MOMENTO, MOMENTO_CORTO, ajustarCalendario, cerrarEvento, cuando, cuandoEvento, diasTexto, fechaTexto, guardarEvento, minuscula, nombreDia,
  nuevoIdEvento, pasarDias, posponerEvento, privadoVacio, simularDias, textoAlAceptar, type DatosEvento, type EventoVisto,
} from './calendario'
import { diasDeSemana, fechaDelDia, type CalVista } from './fechas'
import { useCalVista } from './useCalendarioMundo'
import { textoSuave, useEjecutar } from './etiquetas'
import { useMisionesPantalla } from './useMisionesPantalla'

const titulo = { fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text } as const
const etiqueta = { fontSize: fs.sm, fontWeight: 650, color: c.text, marginBottom: 6 } as const
const lista = { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 } as const

type Cuando = 'dia' | 'ventana' | 'repite'
type Momento = MomentoDia | 'sin'

/** A day field: digits only, with the weekday and how far it is under it */
export function CampoDia({ label, valor, onCambio, hoy, cal, hint }: {
  label: string
  valor: string
  onCambio: (v: string) => void
  hoy: number
  cal: CalVista
  hint?: string
}) {
  const n = Number(valor)
  return (
    <div>
      <Field label={label} hint={hint}>
        <Input inputMode="numeric" value={valor} onChange={(e) => onCambio(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder={String(hoy)} />
      </Field>
      {valor.trim() && n >= 1 && (
        <span style={{ display: 'block', fontSize: fs.xs, color: c.muted, marginTop: 4 }}>
          {fechaTexto(cal, n).replace(/^Día \d+ · /, '').replace(/^./, (x) => x.toUpperCase())}, {cuando(n, hoy)}
        </span>
      )}
    </div>
  )
}

/** Writes an event: when it is, what the players read and what only the director knows. `visto` null = new (on `diaInicial`) */
export function EventoSheet({ visto, banda, campaignId, diaInicial, onClose, aplicar }: {
  visto: EventoVisto | null
  banda: BandaEstado
  campaignId: number
  diaInicial: number
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const cal = useCalVista(banda.calendario)
  const e = visto?.evento ?? null
  const p = visto?.privado ?? privadoVacio()
  const [id] = useState(() => e?.id ?? nuevoIdEvento())
  const [tituloEv, setTitulo] = useState(e?.titulo ?? '')
  const [texto, setTexto] = useState(e?.texto ?? '')
  const [modo, setModo] = useState<Cuando>(e?.cadaDias != null ? 'repite' : e && (e.hasta === null || e.hasta > e.desde) ? 'ventana' : 'dia')
  const [desde, setDesde] = useState(String(e?.desde ?? diaInicial))
  // A window's last day ('' = no deadline) and a repetition's ('' = for ever) are kept apart: switching mode does not carry one to the other
  const [hasta, setHasta] = useState(e ? (e.cadaDias === null && e.hasta !== null ? String(e.hasta) : '') : String(diaInicial))
  const [fin, setFin] = useState(e?.cadaDias != null && e.hasta !== null ? String(e.hasta) : '')
  const [cada, setCada] = useState(e?.cadaDias ?? 7)
  const [momento, setMomento] = useState<Momento>(e?.momento ?? 'sin')
  const [enlace, setEnlace] = useState(e?.enlace ? `${e.enlace.tipo}:${e.enlace.id}` : '')
  const [visible, setVisible] = useState(visto ? !visto.oculto : false)
  const [mision, setMision] = useState(p.mision)
  const [hastaReal, setHastaReal] = useState(p.hastaReal != null ? String(p.hastaReal) : '')
  const [notas, setNotas] = useState(p.notas)
  const [siCaduca, setSiCaduca] = useState(p.siCaduca)
  const [siCambia, setSiCambia] = useState(p.siCambia)
  const { error, ejecutar } = useEjecutar(aplicar)
  const misiones = useMisionesPantalla(campaignId)

  const avisos = banda.cartel.filter((a) => a.estado === 'publicado' || a.estado === 'aceptado' || (e?.enlace?.tipo === 'aviso' && e.enlace.id === a.id))
  const metas = banda.metas.filter((m) => m.estado === 'activa' || (e?.enlace?.tipo === 'meta' && e.enlace.id === m.id))
  const contactos = banda.contactos

  const guardar = () => {
    const [tipoEnlace, idEnlace] = enlace.split(':')
    const datos: DatosEvento = {
      titulo: tituloEv,
      texto,
      desde: Number(desde),
      hasta: modo === 'ventana' ? (hasta.trim() ? Number(hasta) : null) : modo === 'repite' ? (fin.trim() ? Number(fin) : null) : Number(desde),
      momento: momento === 'sin' ? null : momento,
      cadaDias: modo === 'repite' ? cada : null,
      enlace: (tipoEnlace === 'aviso' || tipoEnlace === 'meta' || tipoEnlace === 'contacto') && idEnlace ? { tipo: tipoEnlace, id: idEnlace } : null,
    }
    const privado: EventoPrivado = {
      notas, siCaduca, siCambia, mision, hastaReal: modo !== 'repite' && hastaReal.trim() ? Number(hastaReal) : null,
      alAceptar: p.alAceptar,
    }
    ejecutar(guardarEvento(datos, privado, id, !visible), onClose)
  }

  const fijarDia = (d: number) => {
    setDesde(String(d))
    if (hasta.trim() && Number(hasta) < d) setHasta(String(d))
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={e ? `Editar: ${e.titulo}` : 'Nuevo evento'}
      description={`Hoy es el ${minuscula(fechaTexto(cal, cal.dia))}.`}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={!tituloEv.trim() || !desde.trim()}>Guardar</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Título">
          <Input value={tituloEv} onChange={(ev) => setTitulo(ev.target.value)} placeholder="Inspección del Registro de Canales" autoFocus maxLength={80} />
        </Field>
        <Field label="Qué se sabe" hint="Lo leen los jugadores cuando lo ven.">
          <Textarea value={texto} onChange={(ev) => setTexto(ev.target.value)} rows={2} placeholder="Vash vuelve con dos soldados de la guarnición" />
        </Field>

        <div>
          <p style={etiqueta}>Cuándo</p>
          <Segmented<Cuando>
            size="sm"
            ariaLabel="Cuándo es"
            value={modo}
            onChange={setModo}
            options={[{ value: 'dia', label: 'Un día' }, { value: 'ventana', label: 'Varios días' }, { value: 'repite', label: 'Se repite' }]}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: modo === 'dia' ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12, alignItems: 'start' }}>
          <CampoDia label={modo === 'dia' ? 'Día' : modo === 'ventana' ? 'Primer día' : 'Primera vez'} valor={desde} onCambio={setDesde} hoy={cal.dia} cal={cal} />
          {modo === 'ventana' && <CampoDia label="Último día" hint="Vacío: sin plazo, hasta que lo cierres." valor={hasta} onCambio={setHasta} hoy={cal.dia} cal={cal} />}
          {modo === 'repite' && (
            <div>
              <p style={etiqueta}>Cada</p>
              <Stepper label="Se repite cada tantos días" value={cada} onChange={setCada} min={1} max={365} format={(v) => diasTexto(v)} />
              {cada === 7 && Number(desde) >= 1 && <span style={{ display: 'block', fontSize: fs.xs, color: c.muted, marginTop: 4 }}>Cada {nombreDia(cal, Number(desde))}</span>}
            </div>
          )}
          {modo === 'repite' && (
            <CampoDia label="Último día" hint="Vacío: se repite siempre." valor={fin} onCambio={setFin} hoy={cal.dia} cal={cal} />
          )}
        </div>
        {p.alAceptar !== null && (
          <p style={{ ...textoSuave, fontSize: fs.xs, marginTop: -6 }}>
            Cuenta desde que la banda acepte su aviso: entonces empieza {textoAlAceptar(p.alAceptar, cal)} y sus días se mueven solos.
          </p>
        )}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: -6 }}>
          <Button size="sm" variant="ghost" onClick={() => fijarDia(cal.dia)}>Hoy</Button>
          <Button size="sm" variant="ghost" onClick={() => fijarDia(cal.dia + 1)}>Mañana</Button>
          <Button size="sm" variant="ghost" onClick={() => fijarDia(cal.dia + 7)}>En una semana</Button>
        </div>
        <div>
          <p style={etiqueta}>Momento del día</p>
          <Segmented<Momento>
            size="sm"
            ariaLabel="Momento del día"
            value={momento}
            onChange={setMomento}
            options={[{ value: 'sin', label: 'Cualquiera' }, ...(Object.keys(MOMENTO_CORTO) as MomentoDia[]).map((m) => ({ value: m, label: MOMENTO_CORTO[m] }))]}
          />
          <p style={{ ...textoSuave, fontSize: fs.xs, marginTop: 4 }}>Dos eventos de un día, el mismo día y en el mismo momento, se solapan.</p>
        </div>
        {(avisos.length > 0 || metas.length > 0 || contactos.length > 0) && (
          <Field label="Va con" hint="Un aviso del cartel, una meta o un contacto de la banda (lo ven los jugadores que vean el evento).">
            <Select value={enlace} onChange={(ev) => setEnlace(ev.target.value)}>
              <option value="">Nada</option>
              {avisos.length > 0 && (
                <optgroup label="Cartel">
                  {avisos.map((a) => <option key={a.id} value={`aviso:${a.id}`}>{a.titulo}</option>)}
                </optgroup>
              )}
              {metas.length > 0 && (
                <optgroup label="Metas">
                  {metas.map((m) => <option key={m.id} value={`meta:${m.id}`}>{m.titulo}</option>)}
                </optgroup>
              )}
              {contactos.length > 0 && (
                <optgroup label="Contactos">
                  {contactos.map((k) => <option key={k.id} value={`contacto:${k.id}`}>{k.nombre}</option>)}
                </optgroup>
              )}
            </Select>
          </Field>
        )}
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ display: 'grid', gap: 2 }}>
            <span style={{ fontSize: fs.base, color: c.text }}>Los jugadores lo ven</span>
            <span style={{ fontSize: fs.xs, color: c.muted }}>Si no, queda oculto: solo lo ves tú hasta que lo muestres.</span>
          </span>
          <Switch checked={visible} onChange={() => setVisible((v) => !v)} label="Los jugadores ven el evento" />
        </label>

        <div style={{ display: 'grid', gap: 14, paddingTop: 12, borderTop: `1px solid ${c.border}` }}>
          <p style={{ fontSize: fs.sm, color: c.muted, display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} aria-hidden /> Solo tú (nunca llega a los jugadores):</p>
          <Field label="Misión de la pantalla" hint="El «# Grupo» de la misión: la Reserva de la pantalla mostrará el plazo en ella.">
            <Input value={mision} onChange={(ev) => setMision(ev.target.value)} list={`misiones-${id}`} placeholder="Barcaza · Licencia" maxLength={120} />
          </Field>
          <datalist id={`misiones-${id}`}>
            {misiones.map((m) => <option key={m} value={m} />)}
          </datalist>
          {modo !== 'repite' && (modo === 'dia' || hasta.trim()) && (
            <CampoDia
              label="Último día real"
              hint="Si no es el que saben los jugadores (vacío: el mismo). Vence con él."
              valor={hastaReal}
              onCambio={setHastaReal}
              hoy={cal.dia}
              cal={cal}
            />
          )}
          <Field label="Notas">
            <Textarea value={notas} onChange={(ev) => setNotas(ev.target.value)} rows={2} />
          </Field>
          <Field label="Si pasa sin la banda" hint="Te lo recuerda la app cuando venza.">
            <Textarea value={siCaduca} onChange={(ev) => setSiCaduca(ev.target.value)} rows={2} placeholder="La guarnición se queda la barcaza: escena «Si no tienen papeles»" />
          </Field>
          <Field label="Cómo puede cambiar">
            <Textarea value={siCambia} onChange={(ev) => setSiCambia(ev.target.value)} rows={2} placeholder="Vash acepta un soborno y vuelve en tres días" />
          </Field>
        </div>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** The director closes an event: made, lost or changed, with how it ended and what he had written for that */
export function CerrarEventoSheet({ visto, estadoInicial, onClose, aplicar }: {
  visto: EventoVisto
  estadoInicial: Exclude<EstadoEvento, 'pendiente'>
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [estado, setEstado] = useState<Exclude<EstadoEvento, 'pendiente'>>(estadoInicial)
  const [desenlace, setDesenlace] = useState('')
  const { error, ejecutar } = useEjecutar(aplicar)
  const p = visto.privado
  const recordatorio = estado === 'perdido' ? p?.siCaduca : estado === 'cambiado' ? p?.siCambia : ''
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Cerrar: ${visto.evento.titulo}`}
      description={visto.oculto ? 'Está oculto: los jugadores no verán el desenlace.' : 'Los jugadores verán el desenlace en el archivo del calendario.'}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(cerrarEvento(visto.evento.id, estado, desenlace), onClose)}>Cerrar el evento</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Segmented<Exclude<EstadoEvento, 'pendiente'>>
          ariaLabel="Cómo acabó"
          value={estado}
          onChange={setEstado}
          options={[{ value: 'cumplido', label: 'Cumplido' }, { value: 'perdido', label: 'Perdido' }, { value: 'cambiado', label: 'Cambiado' }]}
        />
        <p style={textoSuave}>
          {estado === 'cumplido' ? 'Pasó, o la banda llegó a tiempo.' : estado === 'perdido' ? 'Pasó sin la banda: la oportunidad se pierde.' : 'Se convierte en otra cosa: escríbela abajo (y, si sigue, crea el evento nuevo).'}
        </p>
        {recordatorio && (
          <p style={{ ...textoSuave, display: 'flex', gap: 6, alignItems: 'flex-start', color: 'var(--gm)' }}>
            <Lock size={14} aria-hidden style={{ flexShrink: 0, marginTop: 3 }} />
            <span><span className="sr-only">Solo el director: </span>{estado === 'perdido' ? 'Si pasa sin la banda' : 'Cómo puede cambiar'}: {recordatorio}</span>
          </p>
        )}
        <Field label="Desenlace">
          <Textarea value={desenlace} onChange={(ev) => setDesenlace(ev.target.value)} rows={3} placeholder="Vash se llevó un soborno y volverá dentro de tres días" />
        </Field>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** The event moves some days later */
export function PosponerSheet({ visto, banda, onClose, aplicar }: { visto: EventoVisto; banda: BandaEstado; onClose: () => void; aplicar: (op: OpBanda) => void }) {
  const [dias, setDias] = useState(1)
  const { error, ejecutar } = useEjecutar(aplicar)
  const e = visto.evento
  const movido: EventoCalendario = { ...e, desde: e.desde + dias, hasta: e.hasta === null ? null : e.hasta + dias }
  const cal = useCalVista(banda.calendario)
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Aplazar: ${e.titulo}`}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(posponerEvento(e.id, dias), onClose)}>Aplazar {diasTexto(dias)}</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <div>
          <p style={etiqueta}>Días</p>
          <Stepper label="Días que se aplaza" value={dias} onChange={setDias} min={1} max={365} />
        </div>
        <p style={{ ...textoSuave, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {cuandoEvento(e, cal)} <ArrowRight size={14} aria-hidden /> <strong style={{ color: c.text }}>{cuandoEvento(movido, cal)}</strong>
        </p>
        {visto.privado?.hastaReal != null && <p style={textoSuave}>El último día real también se mueve: día {visto.privado.hastaReal + dias}.</p>}
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** One line of the summary: an event with its badges */
function LineaEvento({ v, cal, extra }: { v: EventoVisto; cal: CalVista; extra?: ReactNode }) {
  return (
    <li style={{ display: 'grid', gap: 2 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: fs.sm, color: c.text }}>
        {v.oculto && <Lock size={13} aria-label="Oculto" style={{ color: 'var(--gm)' }} />}
        <span style={{ fontWeight: 600 }}>{v.evento.titulo}</span>
        {v.evento.momento && <Badge tone="cuarzo">{MOMENTO[v.evento.momento]}</Badge>}
      </span>
      <span style={{ fontSize: fs.xs, color: c.muted }}>{cuandoEvento(v.evento, cal)}</span>
      {extra}
    </li>
  )
}

/**
 * «Pasar días» (the director): only the calendar moves (wages, works and the market move with «Pasar semanas»). The summary says what
 * happens on the days passed over, what becomes overdue (the director decides on it afterwards) and what the board loses
 */
export function PasarDiasSheet({ doc, crearCtx, onClose, aplicar }: {
  doc: DocBanda
  crearCtx: () => CtxBanda
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [dias, setDias] = useState(1)
  const { error, ejecutar } = useEjecutar(aplicar)
  const r = useMemo(() => simularDias(doc, crearCtx(), dias), [doc, crearCtx, dias])
  const cal = useCalVista(doc.banda.calendario)
  return (
    <Sheet
      open
      onClose={onClose}
      title="Pasar días"
      description="Solo se mueve el calendario: sueldos, obras y mercado negro van con «Pasar semanas»."
      maxWidth={600}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(pasarDias(dias), onClose)}>Pasar {diasTexto(dias)}</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <div>
          <p style={etiqueta}>Días</p>
          <Stepper label="Días que pasan" value={dias} onChange={setDias} min={1} max={365} />
        </div>
        <div style={{ padding: 14, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ ...numeral, fontSize: fs.lg, color: c.text }}>{fechaTexto(cal, r.antes)}</span>
          <ArrowRight size={18} aria-hidden style={{ color: c.subtle }} />
          <span style={{ ...numeral, fontSize: fs.lg, color: c.text }}>{fechaTexto(cal, r.despues)}</span>
        </div>

        {r.vencen.length > 0 && (
          <section style={{ display: 'grid', gap: 6 }}>
            <h3 style={titulo}>Vencen</h3>
            <p style={textoSuave}>Pasa su último día: después decides en el calendario si se pierden, cambian o se aplazan.</p>
            <ul style={lista}>
              {r.vencen.map((v) => (
                <LineaEvento
                  key={v.evento.id}
                  v={v}
                  cal={cal}
                  extra={v.privado?.siCaduca ? <span style={{ fontSize: fs.xs, color: 'var(--gm)' }}>Si pasa sin la banda (solo tú): {v.privado.siCaduca}</span> : undefined}
                />
              ))}
            </ul>
          </section>
        )}

        {(r.caducan.length > 0 || r.fueraDePlazo.length > 0) && (
          <section style={{ display: 'grid', gap: 6 }}>
            <h3 style={titulo}>Cartel</h3>
            <ul style={lista}>
              {r.caducan.map((a) => (
                <li key={`caduca-${a.nombre}`} style={{ fontSize: fs.sm, color: c.text }}>
                  <Badge tone="rubi">Caduca</Badge> {a.nombre}
                  {a.siCaduca && <span style={{ display: 'block', color: c.muted, marginTop: 2 }}>Si caduca (solo tú): {a.siCaduca}</span>}
                </li>
              ))}
              {r.fueraDePlazo.map((n) => (
                <li key={`plazo-${n}`} style={{ fontSize: fs.sm, color: c.text }}><Badge tone="topacio">Fuera de plazo</Badge> {n}</li>
              ))}
            </ul>
          </section>
        )}

        {r.enMedio.length > 0 && (
          <section style={{ display: 'grid', gap: 8 }}>
            <h3 style={titulo}>{dias === 1 ? 'Hoy' : 'Los días que pasan'}</h3>
            {r.enMedio.map(({ dia, eventos }) => (
              <div key={dia} style={{ display: 'grid', gap: 4 }}>
                <span style={{ fontSize: fs.xs, fontWeight: 650, color: c.muted }}>{fechaTexto(cal, dia)}</span>
                <ul style={lista}>{eventos.map((v) => <LineaEvento key={v.evento.id} v={v} cal={cal} />)}</ul>
              </div>
            ))}
          </section>
        )}

        <section style={{ display: 'grid', gap: 6 }}>
          <h3 style={titulo}>{fechaTexto(cal, r.despues)}</h3>
          {r.nuevoDia.length === 0
            ? <p style={textoSuave}>No hay nada en el calendario.</p>
            : <ul style={lista}>{r.nuevoDia.map((v) => <LineaEvento key={v.evento.id} v={v} cal={cal} />)}</ul>}
        </section>

        {r.enMedio.some((d) => d.eventos.some((v) => v.evento.cadaDias === null && eventoAbierto(v.evento))) && (
          <p style={{ ...textoSuave, display: 'flex', gap: 6, color: tone.topacio.fg }}>
            <AlertTriangle size={15} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
            Hay eventos en los días que pasan: si la banda no estuvo, márcalos después.
          </p>
        )}
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/**
 * The director corrects the day the story is on, which weekday it is and, with the book's calendar of the world, its date (the date of
 * day 1 follows from it)
 */
export function AjustarCalendarioSheet({ banda, onClose, aplicar }: { banda: BandaEstado; onClose: () => void; aplicar: (op: OpBanda) => void }) {
  const cal = useCalVista(banda.calendario)
  const mundo = cal.mundo
  const [dia, setDia] = useState(String(cal.dia))
  // The weekday of today is what the director knows: day 1's weekday follows from it
  const [hoySemana, setHoySemana] = useState((((cal.inicioSemana + cal.dia - 1) % 7) + 7) % 7)
  const fechaHoy = fechaDelDia(cal, cal.dia)
  const [conFecha, setConFecha] = useState(!!fechaHoy)
  const [diaMes, setDiaMes] = useState(String(fechaHoy?.dia ?? 1))
  const [mes, setMes] = useState(fechaHoy?.mes ?? 0)
  const [anio, setAnio] = useState(fechaHoy ? String(fechaHoy.anio) : '')
  const { error, ejecutar } = useEjecutar(aplicar)
  const n = Math.max(1, Number(dia) || 1)
  const inicio = (((hoySemana - (n - 1)) % 7) + 7) % 7
  const semana = diasDeSemana(cal)
  const fechaNueva = mundo && conFecha && anio.trim() ? { anio: Number(anio), mes, dia: Number(diaMes) || 1 } : null
  return (
    <Sheet
      open
      onClose={onClose}
      title="Ajustar el calendario"
      description="Para corregir el día en que está la historia. No caduca nada: los eventos pendientes y los plazos del cartel se mueven con el día. Para que pase el tiempo, usa «Pasar días»."
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(ajustarCalendario(n, inicio, fechaNueva), onClose)} disabled={!dia.trim() || (!!mundo && conFecha && !anio.trim())}>Guardar</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Hoy es el día">
          <Input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        </Field>
        <Field label="Y es">
          <Select value={hoySemana} onChange={(e) => setHoySemana(Number(e.target.value))}>
            {semana.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </Select>
        </Field>
        {mundo && (
          <div style={{ display: 'grid', gap: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ display: 'grid', gap: 2 }}>
                <span style={{ fontSize: fs.base, color: c.text }}>Fecha del calendario del libro</span>
                <span style={{ fontSize: fs.xs, color: c.muted }}>{mundo.meses.length} meses de {mundo.diasMes} días; los años, {mundo.sufijoAnio} ({mundo.fuente}).</span>
              </span>
              <Switch checked={conFecha} onChange={() => setConFecha((v) => !v)} label="Usar la fecha del libro" />
            </label>
            {conFecha && (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1.2fr)', gap: 8, alignItems: 'end' }}>
                <Field label="Día">
                  <Input inputMode="numeric" value={diaMes} onChange={(e) => setDiaMes(e.target.value.replace(/\D/g, '').slice(0, 2))} />
                </Field>
                <Field label="Mes">
                  <Select value={mes} onChange={(e) => setMes(Number(e.target.value))}>
                    {mundo.meses.map((m, i) => <option key={m} value={i}>{m}</option>)}
                  </Select>
                </Field>
                <Field label={`Año (${mundo.sufijoAnio})`}>
                  <Input inputMode="numeric" value={anio} onChange={(e) => setAnio(e.target.value.replace(/\D/g, '').slice(0, 5))} />
                </Field>
              </div>
            )}
          </div>
        )}
        <p style={textoSuave}>El día 1 fue {semana[inicio]}. «Pasar semanas» siempre termina en {semana[0]}.</p>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}
