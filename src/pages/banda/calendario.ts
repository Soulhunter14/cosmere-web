/**
 * The crew's calendar: in-game days, and the events and deadlines on them (docs/banda/propuesta-calendario.md). Only the director moves
 * time and writes events; the players with access read the published ones. What only the director knows (drafts, the real last day,
 * notes, what happens if it passes, the mission of the GM screen it belongs to) lives in his private part. Nothing changes on its own
 * when an event passes: the calendar marks it «Vencido» for the director, who decides (lost, changed, put off). Pure functions.
 */
import type { ToneName } from '../../theme'
import { foldText } from '../../lib/catalogo'
import {
  avisoCerrado, eventoAbierto, nuevoId, recortarEventos,
  type Aviso, type BandaCalendario, type BandaEstado, type BandaSecretos, type EnlaceEvento, type EstadoEvento, type EventoCalendario,
  type AlAceptar, type EventoPrivado, type FechaLibro, type MomentoDia,
} from './estado'
import { ErrorBanda, anotar, caducarCartel, nombreAviso, type CtxBanda, type DocBanda, type OpBanda } from './operaciones'
import { diaSemana, diasDeSemana, fechaCorta, fechaMas, fechaTexto, minuscula, nombreDia, type CalVista } from './fechas'

// ─── Days ──────────────────────────────────────────────────────────────────

// Weekday names and dates (with the book's calendar of the world, when it has one) live in fechas.ts
export {
  DIAS_CORTOS, DIAS_SEMANA, cortosDeSemana, diaSemana, diasDeSemana, fechaCorta, fechaLarga, fechaTexto, minuscula, nombreDia, primerDiaSemana,
  type CalVista,
} from './fechas'

/** «hoy», «mañana», «ayer», «en 3 días», «hace 2 días» */
export function cuando(dia: number, hoy: number): string {
  const d = dia - hoy
  if (d === 0) return 'hoy'
  if (d === 1) return 'mañana'
  if (d === -1) return 'ayer'
  return d > 0 ? `en ${d} días` : `hace ${-d} días`
}

/** «1 día», «3 días» */
export const diasTexto = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/** Days from today to the Monday after `semanas` weeks: «Pasar semanas» always ends on a Monday (from a Monday, a whole week) */
export const diasHastaLunes = (cal: Pick<BandaCalendario, 'inicioSemana' | 'dia'>, semanas: number) => 7 - diaSemana(cal, cal.dia) + 7 * (Math.max(1, semanas) - 1)

/** The part of the day as a badge or in a date («Por la mañana»: «Mañana» alone reads as «tomorrow» next to the days) */
export const MOMENTO: Record<MomentoDia, string> = { manana: 'Por la mañana', tarde: 'Por la tarde', anochecer: 'Al anochecer', noche: 'De noche' }
/** The part of the day in the form's picker, whose label already says it is a part of the day */
export const MOMENTO_CORTO: Record<MomentoDia, string> = { manana: 'Mañana', tarde: 'Tarde', anochecer: 'Anochecer', noche: 'Noche' }
const ORDEN_MOMENTO: Record<MomentoDia, number> = { manana: 0, tarde: 1, anochecer: 2, noche: 3 }
const ordenMomento = (m: MomentoDia | null) => (m === null ? 4 : ORDEN_MOMENTO[m])

export const ESTADO_EVENTO: Record<EstadoEvento, { label: string; tono: ToneName }> = {
  pendiente: { label: 'Pendiente', tono: 'zafiro' },
  cumplido: { label: 'Cumplido', tono: 'esmeralda' },
  perdido: { label: 'Perdido', tono: 'rubi' },
  cambiado: { label: 'Cambiado', tono: 'topacio' },
}

// ─── Events on the days ────────────────────────────────────────────────────

/** An event as someone sees it: whether only the director sees it, and its private part (director) */
export interface EventoVisto {
  evento: EventoCalendario
  /** A draft: the players do not see it */
  oculto: boolean
  privado: EventoPrivado | null
}

/** Every event the viewer sees: the published ones and, for the director, his drafts */
export const eventosVistos = (banda: BandaEstado, secretos: BandaSecretos | null): EventoVisto[] => [
  ...banda.calendario.eventos.map((evento) => ({ evento, oculto: false, privado: secretos?.calendario.privados[evento.id] ?? null })),
  ...(secretos?.calendario.borradores ?? []).map((evento) => ({ evento, oculto: true, privado: secretos?.calendario.privados[evento.id] ?? null })),
]

/** A one-day event or a repeating one: what can overlap with another on the same day and part of the day */
const esDeUnDia = (e: EventoCalendario) => e.cadaDias !== null || e.desde === e.hasta

/** A window without an end: open from `desde` until the director closes it */
export const sinFin = (e: EventoCalendario) => e.cadaDias === null && e.hasta === null

/**
 * It happens on that day (a window: any of its days; a repeating one: every `cadaDias` from `desde` until `hasta`). A window without an
 * end is only on its first day, so it does not fill every day of the grid
 */
export const ocurreEl = (e: EventoCalendario, dia: number) => {
  if (dia < e.desde || (e.hasta !== null && dia > e.hasta)) return false
  if (e.cadaDias !== null) return (dia - e.desde) % e.cadaDias === 0
  return e.hasta !== null || dia === e.desde
}

/** Next day a repeating event happens, from `hoy` on (it may be past its last day: then it is overdue) */
export const proximaVez = (e: EventoCalendario, hoy: number) =>
  e.cadaDias === null || hoy <= e.desde ? e.desde : e.desde + Math.ceil((hoy - e.desde) / e.cadaDias) * e.cadaDias

/** The last day of an event: the real one for whoever knows it (the director), the announced one otherwise; null = no end */
export const ultimoDia = (v: Pick<EventoVisto, 'evento' | 'privado'>) => v.privado?.hastaReal ?? v.evento.hasta

/** A pending event whose last day is behind (a repetition: its last day): it waits for the director to decide */
export const vencido = (v: EventoVisto, hoy: number) => {
  const fin = ultimoDia(v)
  return eventoAbierto(v.evento) && fin !== null && fin < hoy
}

/** The day that orders the agenda: its next day, or its last one while it is on (today for a window without an end) */
const diaOrden = (v: EventoVisto, hoy: number) =>
  v.evento.cadaDias !== null ? proximaVez(v.evento, hoy) : v.evento.desde >= hoy ? v.evento.desde : ultimoDia(v) ?? hoy

/** Pending events, in the order they come (the overdue ones first) */
export const pendientes = (vistos: EventoVisto[], hoy: number) =>
  vistos.filter((v) => eventoAbierto(v.evento)).sort((a, b) =>
    diaOrden(a, hoy) - diaOrden(b, hoy) || ordenMomento(a.evento.momento) - ordenMomento(b.evento.momento) || a.evento.titulo.localeCompare(b.evento.titulo))

/** Pending events on a day, by part of the day */
export const delDia = (vistos: EventoVisto[], dia: number) =>
  vistos.filter((v) => eventoAbierto(v.evento) && ocurreEl(v.evento, dia))
    .sort((a, b) => ordenMomento(a.evento.momento) - ordenMomento(b.evento.momento) || a.evento.titulo.localeCompare(b.evento.titulo))

/**
 * Ids of the pending events that overlap on a day: one-day (or repeating) events on the same part of the day. A window of days never
 * overlaps (the crew chooses when), nor an event without a part of the day
 */
export function solapesDelDia(vistos: EventoVisto[], dia: number): Set<string> {
  const porMomento = new Map<MomentoDia, string[]>()
  for (const v of delDia(vistos, dia)) {
    if (!v.evento.momento || !esDeUnDia(v.evento)) continue
    porMomento.set(v.evento.momento, [...(porMomento.get(v.evento.momento) ?? []), v.evento.id])
  }
  return new Set([...porMomento.values()].filter((ids) => ids.length > 1).flat())
}

/** A deadline of the board on the calendar: the director sees every one; a player, the ones the director shows */
export interface PlazoAviso {
  aviso: Aviso
  dia: number
  /** Only the director knows it */
  oculto: boolean
}

/** Deadlines of the open notices the viewer may see */
export function plazosAvisos(banda: BandaEstado, secretos: BandaSecretos | null): PlazoAviso[] {
  return banda.cartel.filter((a) => !avisoCerrado(a)).flatMap((a): PlazoAviso[] => {
    const privado = secretos?.cartel[a.id]?.diaLimite ?? null
    const dia = privado ?? a.diaLimite
    return dia === null ? [] : [{ aviso: a, dia, oculto: a.diaLimite === null }]
  })
}

/** Name of what an event belongs to, as the viewer can read it (a notice or goal that no longer exists: null) */
export function nombreEnlace(enlace: EnlaceEvento | null, banda: BandaEstado): string | null {
  if (!enlace) return null
  if (enlace.tipo === 'aviso') {
    const a = banda.cartel.find((x) => x.id === enlace.id)
    return a ? nombreAviso(a) : null
  }
  if (enlace.tipo === 'contacto') {
    const k = banda.contactos.find((x) => x.id === enlace.id)
    return k ? k.nombre : null
  }
  const m = banda.metas.find((x) => x.id === enlace.id)
  return m ? `Meta: ${m.titulo}` : null
}

/**
 * «Día 7 · domingo», «Del día 3 al día 7», «Desde el día 4 · jueves, sin plazo», «Cada jueves desde el día 4 hasta el día 25» (and the part
 * of the day); with the book's dates, «estes, 12 de Primer Mes», «Del 3 de Lers al 7 de Lers»…
 */
export function cuandoEvento(e: EventoCalendario, cal: CalVista, hasta: number | null = e.hasta): string {
  const parte = e.momento ? ` · ${MOMENTO[e.momento].toLowerCase()}` : ''
  if (e.cadaDias !== null) {
    const cada = e.cadaDias === 7 ? `Cada ${nombreDia(cal, e.desde)}` : `Cada ${diasTexto(e.cadaDias)}`
    return `${cada} desde el ${fechaCorta(cal, e.desde)}${hasta !== null ? ` hasta el ${fechaCorta(cal, hasta)}` : ''}${parte}`
  }
  if (hasta === null) return `Desde el ${minuscula(fechaTexto(cal, e.desde))}, sin plazo${parte}`
  return (e.desde === hasta ? fechaTexto(cal, e.desde) : `Del ${fechaCorta(cal, e.desde)} al ${fechaCorta(cal, hasta)}`) + parte
}

/** What is left of an event, from `hoy`: «Hoy», «Mañana», «En 3 días», «Quedan 2 días», «Último día», «Vencido» */
export function quedaTexto(v: EventoVisto, hoy: number): { texto: string; alerta: boolean } | null {
  const e = v.evento
  if (!eventoAbierto(e)) return null
  const fin = ultimoDia(v)
  if (fin !== null && fin < hoy) return { texto: 'Vencido', alerta: true }
  if (e.cadaDias !== null) {
    const p = proximaVez(e, hoy)
    if (fin !== null && p > fin) return { texto: 'Ya no se repite', alerta: true }
    return { texto: p === hoy ? 'Hoy' : `Próximo: ${cuando(p, hoy)}`, alerta: p === hoy }
  }
  if (e.desde > hoy) return { texto: cuando(e.desde, hoy).replace(/^./, (x) => x.toUpperCase()), alerta: e.desde - hoy <= 1 }
  if (fin === null) return { texto: 'Sin plazo', alerta: false }
  if (fin === hoy) return { texto: e.desde === fin ? 'Hoy' : 'Último día', alerta: true }
  return { texto: `Quedan ${diasTexto(fin - hoy + 1)}`, alerta: fin - hoy <= 1 }
}

// ─── The GM screen: the deadline of a mission ─────────────────────────────

/** Every event of a mission of the GM screen (by its group), published or draft, in the calendar's order */
export function eventosDeMision(banda: BandaEstado, secretos: BandaSecretos, grupo: string): EventoVisto[] {
  const clave = foldText(grupo).trim()
  if (!clave) return []
  return eventosVistos(banda, secretos).filter((v) => v.privado && foldText(v.privado.mision).trim() === clave)
}

/** The event of a mission of the GM screen (by its group): the pending one that comes first, or else the one closed last */
export function eventoDeMision(banda: BandaEstado, secretos: BandaSecretos, grupo: string): EventoVisto | null {
  const suyos = eventosDeMision(banda, secretos, grupo)
  const abiertos = pendientes(suyos, banda.calendario.dia)
  if (abiertos.length) return abiertos[0]
  return suyos.sort((a, b) => (b.evento.cerradoEn ?? '').localeCompare(a.evento.cerradoEn ?? ''))[0] ?? null
}

// ─── Moving time ───────────────────────────────────────────────────────────

/** What passing days does, for the director's summary before confirming */
export interface ResumenDias {
  antes: number
  despues: number
  /** Events on the days that pass over (from today to the day before the new one), by day */
  enMedio: { dia: number; eventos: EventoVisto[] }[]
  /** Events that will be overdue on the new day (their last day is passed): the director decides on each */
  vencen: EventoVisto[]
  /** What there is on the new day */
  nuevoDia: EventoVisto[]
  /** Notices that expire, with what the director wrote would happen, and notices in progress that run out of time */
  caducan: { nombre: string; siCaduca: string }[]
  fueraDePlazo: string[]
}

export function simularDias(doc: DocBanda, ctx: CtxBanda, dias: number): ResumenDias {
  const antes = doc.banda.calendario.dia
  const despues = antes + dias
  const vistos = eventosVistos(doc.banda, doc.secretos)
  const enMedio: ResumenDias['enMedio'] = []
  for (let d = antes; d < despues && enMedio.length < 60; d++) {
    const eventos = delDia(vistos, d)
    if (eventos.length) enMedio.push({ dia: d, eventos })
  }
  const cartel = caducarCartel(doc, despues, ctx)
  return {
    antes, despues, enMedio,
    vencen: vistos.filter((v) => !vencido(v, antes) && vencido(v, despues)),
    nuevoDia: delDia(vistos, despues),
    caducan: cartel.caducados.map((a) => ({ nombre: nombreAviso(a), siCaduca: doc.secretos.cartel[a.id]?.siCaduca ?? '' })),
    fueraDePlazo: cartel.fueraDePlazo.map(nombreAviso),
  }
}

/** The calendar reaches `nuevoDia`: the board's deadlines run out (the events wait for the director). It writes nothing else in the ledger */
export function llevarCalendarioA(doc: DocBanda, nuevoDia: number, ctx: CtxBanda): DocBanda {
  const r = caducarCartel(doc, nuevoDia, ctx).doc
  return { ...r, banda: { ...r.banda, calendario: { ...r.banda.calendario, dia: nuevoDia } } }
}

/** «día 4 (jueves) → día 7 (domingo)» */
export const tramoTexto = (cal: CalVista, antes: number, despues: number) =>
  `${minuscula(fechaTexto(cal, antes))} → ${minuscula(fechaTexto(cal, despues))}`

/** Days pass (the director): only the calendar and the board's deadlines; wages, works and the market move with «Pasar semanas» */
export const pasarDias = (dias: number): OpBanda => (doc, ctx) => {
  if (!Number.isInteger(dias) || dias < 1 || dias > 365) throw new ErrorBanda('Indica cuántos días pasan (de 1 a 365).')
  const cal = doc.banda.calendario
  const despues = llevarCalendarioA(doc, cal.dia + dias, ctx)
  return {
    ...despues,
    banda: anotar(despues.banda, ctx, {
      tipo: 'calendario', actor: { tipo: 'director', nombre: ctx.autor },
      motivo: `${dias === 1 ? 'Pasa 1 día' : `Pasan ${dias} días`}: ${tramoTexto({ ...cal, mundo: ctx.mundo }, cal.dia, cal.dia + dias)}`,
    }),
  }
}

/**
 * Moves by `delta` days everything still open: pending events (published and hidden, with their real last day) and the deadlines of the
 * notices on the board and of the drafts. Closed things keep their days
 */
function moverAbierto(doc: DocBanda, delta: number): DocBanda {
  const dia = (n: number) => Math.max(1, n + delta)
  const limite = (n: number | null) => (n === null ? null : Math.max(0, n + delta))
  const evento = (e: EventoCalendario): EventoCalendario =>
    (eventoAbierto(e) ? { ...e, desde: dia(e.desde), hasta: e.hasta === null ? null : Math.max(dia(e.desde), dia(e.hasta)) } : e)
  const eventos = doc.banda.calendario.eventos.map(evento)
  const borradoresEv = doc.secretos.calendario.borradores.map(evento)
  const abiertos = new Set([...eventos, ...borradoresEv].filter(eventoAbierto).map((e) => e.id))
  const privados: Record<string, EventoPrivado> = {}
  for (const [id, p] of Object.entries(doc.secretos.calendario.privados)) {
    privados[id] = abiertos.has(id) && p.hastaReal !== null ? { ...p, hastaReal: dia(p.hastaReal) } : p
  }
  const aviso = (a: Aviso): Aviso => (avisoCerrado(a) ? a : { ...a, diaLimite: limite(a.diaLimite) })
  const cartel = doc.banda.cartel.map(aviso)
  const borradores = doc.secretos.borradores.map(aviso)
  const conPlazo = new Set([...cartel, ...borradores].filter((a) => !avisoCerrado(a)).map((a) => a.id))
  const secretosCartel = Object.fromEntries(
    Object.entries(doc.secretos.cartel).map(([id, p]) => [id, conPlazo.has(id) ? { ...p, diaLimite: limite(p.diaLimite) } : p]),
  )
  return {
    banda: { ...doc.banda, cartel, calendario: { ...doc.banda.calendario, eventos } },
    secretos: {
      ...doc.secretos, borradores, cartel: secretosCartel,
      calendario: { ...doc.secretos.calendario, borradores: borradoresEv, privados },
    },
  }
}

/**
 * The director sets the day the story is on and which weekday day 1 was. It is a correction, not time passing: nothing expires, so
 * what is still open (pending events, deadlines of notices and drafts) moves with the day and keeps the days it had left
 */
export const ajustarCalendario = (dia: number, inicioSemana: number, fechaHoy: FechaLibro | null = null): OpBanda => (doc, ctx) => {
  if (!Number.isInteger(dia) || dia < 1) throw new ErrorBanda('El día es un número del 1 en adelante.')
  if (!Number.isInteger(inicioSemana) || inicioSemana < 0 || inicioSemana > 6) throw new ErrorBanda('Elige el día de la semana.')
  const m = ctx.mundo
  if (fechaHoy && (!m || !Number.isInteger(fechaHoy.anio) || fechaHoy.mes < 0 || fechaHoy.mes >= m.meses.length || fechaHoy.dia < 1 || fechaHoy.dia > m.diasMes)) {
    throw new ErrorBanda('Esa fecha no existe en el calendario de esta era.')
  }
  const delta = dia - doc.banda.calendario.dia
  const movido = delta === 0 ? doc : moverAbierto(doc, delta)
  // The book's date of today gives the date of day 1
  const fechaInicio = fechaHoy && m ? fechaMas(fechaHoy, -(dia - 1), m) : null
  const cal: BandaCalendario = { ...movido.banda.calendario, dia, inicioSemana, fechaInicio }
  return {
    ...movido,
    banda: anotar({ ...movido.banda, calendario: cal }, ctx, { tipo: 'calendario', motivo: `Calendario ajustado: hoy es el ${minuscula(fechaTexto({ ...cal, mundo: ctx.mundo }, dia))}` }),
  }
}

// ─── Writing events ────────────────────────────────────────────────────────

/** What the director writes in an event */
export interface DatosEvento {
  titulo: string
  texto: string
  desde: number
  /** null = no end (a window open until the director closes it, or a repetition for ever) */
  hasta: number | null
  momento: MomentoDia | null
  cadaDias: number | null
  enlace: EnlaceEvento | null
}

const limpiarEvento = (d: DatosEvento) => {
  const titulo = d.titulo.trim()
  if (!titulo) throw new ErrorBanda('Falta el título.')
  if (!Number.isInteger(d.desde) || d.desde < 1) throw new ErrorBanda('El primer día es un día del calendario, del 1 en adelante.')
  if (d.cadaDias !== null && (!Number.isInteger(d.cadaDias) || d.cadaDias < 1 || d.cadaDias > 365)) {
    throw new ErrorBanda('Se repite cada 1 a 365 días.')
  }
  if (d.hasta !== null && (!Number.isInteger(d.hasta) || d.hasta < d.desde)) throw new ErrorBanda('El último día no puede ir antes del primero.')
  // A repetition that ends before its second time is a one-day event
  const unaVez = d.cadaDias !== null && d.hasta !== null && d.hasta < d.desde + d.cadaDias
  const cadaDias = unaVez ? null : d.cadaDias
  const hasta = unaVez ? d.desde : d.hasta
  return { titulo, texto: d.texto.trim(), desde: d.desde, hasta, momento: d.momento, cadaDias, enlace: d.enlace }
}

const limpiarPrivadoEvento = (p: EventoPrivado, d: ReturnType<typeof limpiarEvento>): EventoPrivado => {
  if (p.hastaReal !== null && (!Number.isInteger(p.hastaReal) || p.hastaReal < 1)) throw new ErrorBanda('El último día real es un día del calendario.')
  const a = p.alAceptar
  if (a !== null && (!Number.isInteger(a.dias) || a.dias < 0 || (a.diaSemana !== null && (!Number.isInteger(a.diaSemana) || a.diaSemana < 0 || a.diaSemana > 6)))) {
    throw new ErrorBanda('Los días tras aceptar el aviso van del 0 en adelante.')
  }
  return {
    notas: p.notas.trim(), siCaduca: p.siCaduca.trim(), siCambia: p.siCambia.trim(), mision: p.mision.trim(),
    // A real last day only makes sense for an event that does not repeat and has an end, and when it differs from the announced one
    hastaReal: d.cadaDias !== null || d.hasta === null || p.hastaReal === d.hasta ? null : p.hastaReal,
    // Counting from the acceptance needs a notice to accept
    alAceptar: d.enlace?.tipo === 'aviso' ? p.alAceptar : null,
  }
}

/** Where an event is: published, a draft, or nowhere */
const buscar = (doc: DocBanda, id: string): { evento: EventoCalendario; oculto: boolean } | null => {
  const publico = doc.banda.calendario.eventos.find((e) => e.id === id)
  if (publico) return { evento: publico, oculto: false }
  const borrador = doc.secretos.calendario.borradores.find((e) => e.id === id)
  return borrador ? { evento: borrador, oculto: true } : null
}

/** The event with that id replaced (or removed, with `nuevo` null), wherever it is, and then put where `oculto` says */
function colocar(doc: DocBanda, id: string, nuevo: EventoCalendario | null, oculto: boolean): DocBanda {
  const fuera = <T extends { id: string }>(l: T[]) => l.filter((e) => e.id !== id)
  const eventos = fuera(doc.banda.calendario.eventos)
  const borradores = fuera(doc.secretos.calendario.borradores)
  const previoPublico = doc.banda.calendario.eventos.findIndex((e) => e.id === id)
  const previoBorrador = doc.secretos.calendario.borradores.findIndex((e) => e.id === id)
  // It keeps its place in the list it stays in
  const meter = (l: EventoCalendario[], i: number) => (nuevo ? (i >= 0 ? [...l.slice(0, i), nuevo, ...l.slice(i)] : [...l, nuevo]) : l)
  return {
    banda: { ...doc.banda, calendario: { ...doc.banda.calendario, eventos: recortarEventos(oculto ? eventos : meter(eventos, previoPublico)) } },
    secretos: {
      ...doc.secretos,
      calendario: { ...doc.secretos.calendario, borradores: oculto ? meter(borradores, previoBorrador) : borradores },
    },
  }
}

const conPrivado = (doc: DocBanda, id: string, p: EventoPrivado | null): DocBanda => {
  const privados = { ...doc.secretos.calendario.privados }
  if (p) privados[id] = p
  else delete privados[id]
  return { ...doc, secretos: { ...doc.secretos, calendario: { ...doc.secretos.calendario, privados } } }
}

/** «Inspección del Registro (día 7)» */
const nombreEvento = (e: EventoCalendario, cal: CalVista) => `${e.titulo} (${minuscula(cuandoEvento(e, cal))})`

/**
 * Saves an event and its private part (the director): a new one when no event has that id (the sheet fixes the id when it opens, so
 * applying it again after a 409 saves the same event), or the one with that id edited. `oculto` puts it among the drafts (the players
 * stop seeing it) or publishes it; the public ledger says when one appears for the players
 */
export const guardarEvento = (datos: DatosEvento, privado: EventoPrivado, id: string, oculto: boolean): OpBanda => (doc, ctx) => {
  const d = limpiarEvento(datos)
  const previo = buscar(doc, id)
  const evento: EventoCalendario = previo
    ? { ...previo.evento, ...d }
    : { id, ...d, estado: 'pendiente', desenlace: '', creadoEn: ctx.ahora, cerradoEn: null }
  let r = conPrivado(colocar(doc, id, evento, oculto), id, limpiarPrivadoEvento(privado, d))
  if (!oculto && (!previo || previo.oculto)) {
    r = { ...r, banda: anotar(r.banda, ctx, { tipo: 'calendario', objetivo: evento.titulo, motivo: `En el calendario: ${nombreEvento(evento, { ...r.banda.calendario, mundo: ctx.mundo })}` }) }
  }
  return r
}

/** Shows a draft to the players, or hides a published event again */
export const cambiarVisibilidadEvento = (id: string, oculto: boolean): OpBanda => (doc, ctx) => {
  const previo = buscar(doc, id)
  if (!previo) throw new ErrorBanda('Ese evento ya no existe.')
  if (previo.oculto === oculto) return doc
  // A closed event that is hidden goes back to pending: a draft never has a public outcome
  const evento: EventoCalendario = oculto ? { ...previo.evento, estado: 'pendiente', desenlace: '', cerradoEn: null } : previo.evento
  const r = colocar(doc, id, evento, oculto)
  if (oculto) return r
  return { ...r, banda: anotar(r.banda, ctx, { tipo: 'calendario', objetivo: evento.titulo, motivo: `En el calendario: ${nombreEvento(evento, { ...r.banda.calendario, mundo: ctx.mundo })}` }) }
}

/** The director closes an event: it happened or the crew made it, it was lost, or it became something else */
export const cerrarEvento = (id: string, estado: Exclude<EstadoEvento, 'pendiente'>, desenlace: string): OpBanda => (doc, ctx) => {
  const previo = buscar(doc, id)
  if (!previo) throw new ErrorBanda('Ese evento ya no existe.')
  if (!eventoAbierto(previo.evento)) throw new ErrorBanda('Ese evento ya está cerrado.')
  const evento: EventoCalendario = { ...previo.evento, estado, desenlace: desenlace.trim(), cerradoEn: ctx.ahora }
  const r = colocar(doc, id, evento, previo.oculto)
  if (previo.oculto) return r
  const que = estado === 'cumplido' ? 'Cumplido' : estado === 'perdido' ? 'Perdido' : 'Cambia'
  return { ...r, banda: anotar(r.banda, ctx, { tipo: 'calendario', objetivo: evento.titulo, motivo: `${que}: ${evento.titulo}${evento.desenlace ? ` (${evento.desenlace})` : ''}` }) }
}

/** A closed event goes back to pending (a mistake when closing it) */
export const reabrirEvento = (id: string): OpBanda => (doc) => {
  const previo = buscar(doc, id)
  if (!previo) throw new ErrorBanda('Ese evento ya no existe.')
  if (eventoAbierto(previo.evento)) return doc
  return colocar(doc, id, { ...previo.evento, estado: 'pendiente', desenlace: '', cerradoEn: null }, previo.oculto)
}

/** The event moves `dias` days later (its days, and the real last day when it has one) */
export const posponerEvento = (id: string, dias: number): OpBanda => (doc, ctx) => {
  if (!Number.isInteger(dias) || dias < 1 || dias > 365) throw new ErrorBanda('Indica cuántos días se aplaza (de 1 a 365).')
  const previo = buscar(doc, id)
  if (!previo) throw new ErrorBanda('Ese evento ya no existe.')
  if (!eventoAbierto(previo.evento)) throw new ErrorBanda('Ese evento ya está cerrado.')
  const e = previo.evento
  const evento: EventoCalendario = { ...e, desde: e.desde + dias, hasta: e.hasta === null ? null : e.hasta + dias }
  const p = doc.secretos.calendario.privados[id]
  let r = colocar(doc, id, evento, previo.oculto)
  if (p && p.hastaReal !== null) r = conPrivado(r, id, { ...p, hastaReal: p.hastaReal + dias })
  if (previo.oculto) return r
  return { ...r, banda: anotar(r.banda, ctx, { tipo: 'calendario', objetivo: e.titulo, motivo: `Se aplaza ${diasTexto(dias)}: ${nombreEvento(evento, { ...r.banda.calendario, mundo: ctx.mundo })}` }) }
}

/** An event (published or a draft) disappears with its private part */
export const borrarEvento = (id: string): OpBanda => (doc, ctx) => {
  const previo = buscar(doc, id)
  if (!previo) return doc
  const r = conPrivado(colocar(doc, id, null, previo.oculto), id, null)
  if (previo.oculto) return r
  return { ...r, banda: anotar(r.banda, ctx, { tipo: 'calendario', objetivo: previo.evento.titulo, motivo: `Quitado del calendario: ${previo.evento.titulo}` }) }
}

/** «al día siguiente», «3 días después», «el primer cines después»: when an event that counts from the acceptance starts */
export function textoAlAceptar(a: AlAceptar, cal: CalVista): string {
  if (a.diaSemana !== null) return `el primer ${diasDeSemana(cal)[a.diaSemana]} ${a.dias === 0 ? 'desde ese día' : 'después'}`
  return a.dias === 0 ? 'ese mismo día' : a.dias === 1 ? 'al día siguiente' : `${diasTexto(a.dias)} después`
}

/** An empty private part, for a new event */
export const privadoVacio = (): EventoPrivado => ({ notas: '', siCaduca: '', siCambia: '', hastaReal: null, mision: '', alAceptar: null })

/** A new id for an event (the sheet fixes it when it opens) */
export const nuevoIdEvento = nuevoId
