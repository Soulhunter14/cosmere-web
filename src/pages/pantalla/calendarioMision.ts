/**
 * When a side mission happens, as its guion says it: up to four `clave: valor` lines under its `# Grupo` (`empieza:`, `repite:`, `acaba:`,
 * `momento:`), which the screen copies into each of its scenes on importing (`dividirGuion`). This module reads those lines, says them in
 * words for the reserve, and turns them into the event the sheet «Añadir al panel de la banda» proposes for the crew's calendar.
 * Pure functions, no React. Spec: docs/pantalla-director/guion-formato.md «El calendario de una misión»
 */
import { foldText } from '../../lib/catalogo'
import type { AlAceptar, MomentoDia } from '../banda/estado'
import { DIAS_SEMANA, diaDeFecha, diaSemana as diaSemanaDe, diaSemanaDeNombre, mesDeNombre, type CalVista } from '../banda/fechas'

export const CLAVES_CALENDARIO = ['empieza', 'repite', 'acaba', 'momento'] as const
export type ClaveCalendario = (typeof CLAVES_CALENDARIO)[number]
/** The lines as written, by key */
export type LineasCalendario = Partial<Record<ClaveCalendario, string>>

/**
 * When it starts: some days after the crew accepts it (0 = that day), on a calendar day, on a date of the book's calendar («3 de Lers»: the
 * month as written, resolved with the campaign's calendar), or on the first such weekday after the day it is accepted (0 = lunes, hies)
 */
export type InicioMision =
  | { tipo: 'aceptar'; dias: number }
  | { tipo: 'dia'; dia: number }
  | { tipo: 'fecha'; dia: number; mes: string }
  | { tipo: 'semana'; diaSemana: number }
/** Every `cada` days; `diaSemana` when it is said as a weekday («los jueves»: every 7 days, on Thursdays) */
export interface RepiteMision { cada: number; diaSemana: number | null }
/**
 * When it runs out: after some days counting the first, after some times, on a calendar day, when it is fulfilled (its notice closes),
 * or never. The last two leave the mission without an end on the calendar
 */
export type FinMision =
  | { tipo: 'dias'; dias: number }
  | { tipo: 'veces'; veces: number }
  | { tipo: 'dia'; dia: number }
  | { tipo: 'fecha'; dia: number; mes: string }
  | { tipo: 'cumplirse' }
  | { tipo: 'nunca' }

export interface CalendarioMision {
  empieza: InicioMision
  repite: RepiteMision | null
  acaba: FinMision
  momento: MomentoDia | null
  /** Lines it did not understand («acaba: pronto»): the defaults stand for them, and the sheet shows them */
  dudas: string[]
}

const MOMENTO_TEXTO: Record<MomentoDia, string> = { manana: 'por la mañana', tarde: 'por la tarde', anochecer: 'al anochecer', noche: 'de noche' }

const NUMEROS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  catorce: 14, quince: 15, veinte: 20, treinta: 30,
}
const RE_NUMERO = '(\\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|catorce|quince|veinte|treinta)'
const numero = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s] ?? NaN)

/** «martes», «el martes», «los martes», «el próximo cines», «cada estes» → the weekday (folded text; Spanish or metal names) */
function diaDeSemana(t: string): number | null {
  const m = /^(?:el |los |cada |todos los |el proximo |al proximo )?(\S+)$/.exec(t)
  return m ? diaSemanaDeNombre(m[1]) : null
}

/** «3 de Segundo Mes», «el 20 de Lers», «día 3 de Lers» → the day and the month as written (resolved later with the world's calendar) */
function leerFecha(v: string): { dia: number; mes: string } | null {
  const m = /^(?:el\s+)?(?:d[ií]a\s+)?(\d{1,2})\s+de\s+(.+?)[.;]*$/i.exec(v.trim())
  return m && Number(m[1]) >= 1 ? { dia: Number(m[1]), mes: m[2].trim() } : null
}

/** Folded, without a final dot or the words that do not change anything («de aceptarla», «después») */
const limpio = (v: string) => foldText(v).trim().replace(/[.;]+$/, '').replace(/\s+/g, ' ')

function leerInicio(v: string): InicioMision | null {
  const t = limpio(v).replace(/ (de|tras|despues de) aceptarla$/, '').replace(/ despues$/, '')
  if (/^(al aceptarla|al aceptar|aceptarla|hoy|ese (mismo )?dia|en cuanto la acepten|cuando la acepten)$/.test(t)) return { tipo: 'aceptar', dias: 0 }
  if (/^(al dia siguiente|el dia siguiente|manana|al otro dia)$/.test(t)) return { tipo: 'aceptar', dias: 1 }
  const n = new RegExp(`^(?:a los|al cabo de|en|tras) ${RE_NUMERO} dias?$`).exec(t) ?? new RegExp(`^${RE_NUMERO} dias?$`).exec(t)
  if (n && numero(n[1]) >= 0) return { tipo: 'aceptar', dias: numero(n[1]) }
  const d = /^(?:el )?dia (\d+)$/.exec(t)
  if (d && Number(d[1]) >= 1) return { tipo: 'dia', dia: Number(d[1]) }
  const f = leerFecha(v)
  if (f) return { tipo: 'fecha', ...f }
  const s = diaDeSemana(t)
  return s === null ? null : { tipo: 'semana', diaSemana: s }
}

/** null = it does not repeat; undefined = not understood */
function leerRepite(v: string): RepiteMision | null | undefined {
  const t = limpio(v)
  if (/^(no|nunca|no se repite)$/.test(t)) return null
  if (/^(cada dia|a diario|diario|todos los dias)$/.test(t)) return { cada: 1, diaSemana: null }
  if (/^(cada semana|semanal|todas las semanas)$/.test(t)) return { cada: 7, diaSemana: null }
  const n = new RegExp(`^cada ${RE_NUMERO} dias$`).exec(t)
  if (n && numero(n[1]) >= 1 && numero(n[1]) <= 365) return { cada: numero(n[1]), diaSemana: null }
  const s = diaDeSemana(t)
  return s === null ? undefined : { cada: 7, diaSemana: s }
}

function leerFin(v: string): FinMision | null {
  const t = limpio(v)
  if (/^(nunca|no se agota|no)$/.test(t)) return { tipo: 'nunca' }
  if (/^(al cumplirse|al cumplirla|cuando se cumpla|al cumplirla bien)$/.test(t)) return { tipo: 'cumplirse' }
  const dias = new RegExp(`^(?:tras|en|a los|durante) ${RE_NUMERO} dias?$`).exec(t)
  if (dias && numero(dias[1]) >= 1) return { tipo: 'dias', dias: numero(dias[1]) }
  const veces = new RegExp(`^(?:tras )?${RE_NUMERO} (?:vez|veces)$`).exec(t)
  if (veces && numero(veces[1]) >= 1) return { tipo: 'veces', veces: numero(veces[1]) }
  const d = /^(?:(?:hasta )?el )?dia (\d+)$/.exec(t)
  if (d && Number(d[1]) >= 1) return { tipo: 'dia', dia: Number(d[1]) }
  const f = leerFecha(v.trim().replace(/^hasta\s+/i, ''))
  return f ? { tipo: 'fecha', ...f } : null
}

function leerMomento(v: string): MomentoDia | null {
  const t = limpio(v).replace(/^(por la|de la|a la|al|de|la|el|a)\s+/, '')
  if (/^manana$/.test(t)) return 'manana'
  if (/^(tarde|mediodia)$/.test(t)) return 'tarde'
  if (/^(anochecer|atardecer|caer el sol|caer la tarde|ocaso)$/.test(t)) return 'anochecer'
  if (/^(noche|madrugada|medianoche)$/.test(t)) return 'noche'
  return null
}

/**
 * Reads the lines of a mission. null when it has none (it does not go on the calendar). Defaults: it starts when the crew accepts it,
 * does not repeat and runs out after one day (one that repeats, never). A line it does not understand keeps the default and is noted
 */
export function leerCalendarioMision(l: LineasCalendario): CalendarioMision | null {
  if (!CLAVES_CALENDARIO.some((k) => l[k] !== undefined)) return null
  const dudas: string[] = []
  const duda = (k: ClaveCalendario) => dudas.push(`${k}: ${l[k]}`)

  let empieza: InicioMision = { tipo: 'aceptar', dias: 0 }
  if (l.empieza?.trim()) {
    const x = leerInicio(l.empieza)
    if (x) empieza = x
    else duda('empieza')
  }
  let repite: RepiteMision | null = null
  if (l.repite?.trim()) {
    const x = leerRepite(l.repite)
    if (x === undefined) duda('repite')
    else repite = x
  }
  let acaba: FinMision = repite ? { tipo: 'nunca' } : { tipo: 'dias', dias: 1 }
  if (l.acaba?.trim()) {
    const x = leerFin(l.acaba)
    if (x) acaba = x
    else duda('acaba')
  }
  // Without repeating, «tras N veces» is a single time: one day
  if (!repite && acaba.tipo === 'veces') acaba = { tipo: 'dias', dias: 1 }
  let momento: MomentoDia | null = null
  if (l.momento?.trim()) {
    momento = leerMomento(l.momento)
    if (!momento) duda('momento')
  }
  return { empieza, repite, acaba, momento, dudas }
}

/** The defaults, for an event of a scene that says nothing of when: today, one day */
export const calendarioPorDefecto = (): CalendarioMision => ({ empieza: { tipo: 'aceptar', dias: 0 }, repite: null, acaba: { tipo: 'dias', dias: 1 }, momento: null, dudas: [] })

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

const plural = (d: string) => (d.endsWith('s') ? d : `${d}s`)

/**
 * «Al día siguiente de aceptarla · un día · al anochecer», «El primer cines tras aceptarla · los peltes · sin plazo» (with the weekday
 * names of the campaign's calendar, `semana`; lunes … domingo by default). `deEvento`: an event of a scene, which counts from today
 */
export function textoCalendarioMision(c: CalendarioMision, semana: readonly string[] = DIAS_SEMANA, deEvento = false): string {
  const e = c.empieza
  const tras = deEvento ? 'de hoy' : 'de aceptarla'
  const inicio = e.tipo === 'dia' ? `El día ${e.dia}`
    : e.tipo === 'fecha' ? `El ${e.dia} de ${e.mes}`
    : e.tipo === 'semana' ? `El primer ${semana[e.diaSemana]} ${deEvento ? 'después de hoy' : 'tras aceptarla'}`
    : e.dias === 0 ? (deEvento ? 'Hoy' : 'Al aceptarla') : e.dias === 1 ? `Al día siguiente ${tras}` : `A los ${dias(e.dias)} ${tras}`
  const r = c.repite
  const repite = !r ? '' : r.diaSemana !== null ? `los ${plural(semana[r.diaSemana])}`
    : r.cada === 1 ? 'cada día' : r.cada === 7 ? 'cada semana' : `cada ${dias(r.cada)}`
  const a = c.acaba
  const fin = a.tipo === 'dias' ? (a.dias === 1 && !r ? 'un día' : `durante ${dias(a.dias)}`)
    : a.tipo === 'veces' ? `${a.veces} ${a.veces === 1 ? 'vez' : 'veces'}`
    : a.tipo === 'dia' ? `hasta el día ${a.dia}`
    : a.tipo === 'fecha' ? `hasta el ${a.dia} de ${a.mes}`
    : a.tipo === 'cumplirse' ? (deEvento ? 'hasta cerrarlo' : 'hasta cumplirla') : 'sin plazo'
  return [inicio, repite, fin, c.momento ? MOMENTO_TEXTO[c.momento] : ''].filter(Boolean).join(' · ')
}

/** The event the sheet proposes for the crew's calendar, from the day the story is on */
export interface PropuestaEvento {
  desde: number
  /** Last day (of a window, or the last time of a repetition); null = no end */
  hasta: number | null
  cadaDias: number | null
  momento: MomentoDia | null
  /** When it counts from the acceptance of its notice (the event moves when the crew accepts it); null = fixed days */
  alAceptar: AlAceptar | null
  /** Dates it could not place («3 de Lers» without the book's calendar, or a month it does not have): the defaults stand for them */
  dudas: string[]
}

/**
 * Turns a mission's calendar into an event, counting from `hoy` (the day it is added to the board, taken as the day the crew accepts it)
 * with the crew's calendar (`cal`: weekday of day 1 and, for dates, the world's calendar and the date of day 1).
 * - «empieza: cines» is the first cines after the day of acceptance, never that same day; when the crew accepts later, it moves.
 * - A repetition by weekday starts on the first such day, counting the day it starts («repite: los peltes» alone: from the acceptance on).
 * - A repetition that ends before its second time is a single day.
 * `deAviso` false: an event of a scene with no notice, which counts from today and never moves (`alAceptar` null)
 */
export function proponerEvento(c: CalendarioMision, hoy: number, cal: CalVista, deAviso = true): PropuestaEvento {
  const dudas: string[] = []
  const primero = (base: number, ds: number) => base + ((((ds - diaSemanaDe(cal, base)) % 7) + 7) % 7)
  const fecha = (f: { dia: number; mes: string }, desde: number, que: string): number | null => {
    const mes = mesDeNombre(cal.mundo, f.mes)
    const d = mes >= 0 ? diaDeFecha(cal, desde, f.dia, mes) : null
    if (d === null) {
      dudas.push(!cal.mundo || !cal.fechaInicio
        ? `${que}: ${f.dia} de ${f.mes} (el calendario de la banda no tiene fecha: ponla en Calendario › Ajustar)`
        : `${que}: ${f.dia} de ${f.mes} (no es una fecha del calendario de esta era)`)
    }
    return d
  }
  const e = c.empieza
  let desde: number
  let alAceptar: AlAceptar | null = null
  if (e.tipo === 'dia') desde = e.dia
  else if (e.tipo === 'fecha') desde = fecha(e, hoy, 'empieza') ?? hoy
  else if (e.tipo === 'semana') {
    // The first such weekday after the day of acceptance
    desde = primero(hoy + 1, e.diaSemana)
    alAceptar = { dias: 1, diaSemana: e.diaSemana }
  } else {
    desde = hoy + e.dias
    alAceptar = { dias: e.dias, diaSemana: null }
  }
  const rs = c.repite?.diaSemana ?? null
  if (rs !== null) {
    desde = primero(desde, rs)
    // Counting from the acceptance, the repetition's weekday wins (with «empieza: cines» and «repite: los peltes», from the day after)
    if (alAceptar) alAceptar = { dias: alAceptar.dias, diaSemana: rs }
  }
  let cadaDias = c.repite?.cada ?? null
  const a = c.acaba
  let hasta = a.tipo === 'dias' ? desde + a.dias - 1
    : a.tipo === 'veces' ? desde + (a.veces - 1) * (cadaDias ?? 0)
    : a.tipo === 'dia' ? Math.max(a.dia, desde)
    : a.tipo === 'fecha' ? fecha(a, desde, 'acaba')
    : null
  // A date it cannot place: a single time stays one day, a repetition goes on
  if (a.tipo === 'fecha' && hasta === null && cadaDias === null) hasta = desde
  if (cadaDias !== null && hasta !== null && hasta < desde + cadaDias) {
    cadaDias = null
    hasta = desde
  }
  return { desde, hasta, cadaDias, momento: c.momento, alAceptar: deAviso ? alAceptar : null, dudas }
}
