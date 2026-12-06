/**
 * When a side mission happens, as its guion says it: up to four `clave: valor` lines under its `# Grupo` (`empieza:`, `repite:`, `acaba:`,
 * `momento:`), which the screen copies into each of its scenes on importing (`dividirGuion`). This module reads those lines, says them in
 * words for the reserve, and turns them into the event the sheet «Añadir al panel de la banda» proposes for the crew's calendar.
 * Pure functions, no React. Spec: docs/pantalla-director/guion-formato.md «El calendario de una misión»
 */
import { foldText } from '../../lib/catalogo'
import type { MomentoDia } from '../banda/estado'

export const CLAVES_CALENDARIO = ['empieza', 'repite', 'acaba', 'momento'] as const
export type ClaveCalendario = (typeof CLAVES_CALENDARIO)[number]
/** The lines as written, by key */
export type LineasCalendario = Partial<Record<ClaveCalendario, string>>

/** When it starts: some days after the crew accepts it (0 = that day), on a calendar day, or on the first such weekday (0 = lunes) */
export type InicioMision = { tipo: 'aceptar'; dias: number } | { tipo: 'dia'; dia: number } | { tipo: 'semana'; diaSemana: number }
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

const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const
const MOMENTO_TEXTO: Record<MomentoDia, string> = { manana: 'por la mañana', tarde: 'por la tarde', anochecer: 'al anochecer', noche: 'de noche' }

const NUMEROS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  catorce: 14, quince: 15, veinte: 20, treinta: 30,
}
const RE_NUMERO = '(\\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|catorce|quince|veinte|treinta)'
const numero = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s] ?? NaN)

/** «martes», «el martes», «los martes», «el próximo martes», «cada martes» → 1 (folded text) */
function diaDeSemana(t: string): number | null {
  const m = /^(?:el |los |cada |todos los |el proximo )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)s?$/.exec(t)
  return m ? ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'].indexOf(m[1]) : null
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
  const d = /^(?:el )?dia (\d+)$/.exec(t)
  return d && Number(d[1]) >= 1 ? { tipo: 'dia', dia: Number(d[1]) } : null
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

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/** «Al día siguiente de aceptarla · un día · al anochecer», «Al aceptarla · cada día · hasta cumplirla · al anochecer» */
export function textoCalendarioMision(c: CalendarioMision): string {
  const e = c.empieza
  const inicio = e.tipo === 'dia' ? `El día ${e.dia}`
    : e.tipo === 'semana' ? `El primer ${DIAS_SEMANA[e.diaSemana]}`
    : e.dias === 0 ? 'Al aceptarla' : e.dias === 1 ? 'Al día siguiente de aceptarla' : `A los ${dias(e.dias)} de aceptarla`
  const r = c.repite
  const repite = !r ? '' : r.diaSemana !== null ? `los ${DIAS_SEMANA[r.diaSemana].replace(/^(sábado|domingo)$/, '$1s')}`
    : r.cada === 1 ? 'cada día' : r.cada === 7 ? 'cada semana' : `cada ${dias(r.cada)}`
  const a = c.acaba
  const fin = a.tipo === 'dias' ? (a.dias === 1 && !r ? 'un día' : `durante ${dias(a.dias)}`)
    : a.tipo === 'veces' ? `${a.veces} ${a.veces === 1 ? 'vez' : 'veces'}`
    : a.tipo === 'dia' ? `hasta el día ${a.dia}`
    : a.tipo === 'cumplirse' ? 'hasta cumplirla' : 'sin plazo'
  return [inicio, repite, fin, c.momento ? MOMENTO_TEXTO[c.momento] : ''].filter(Boolean).join(' · ')
}

/** The event the sheet proposes for the crew's calendar, from the day the story is on */
export interface PropuestaEvento {
  desde: number
  /** Last day (of a window, or the last time of a repetition); null = no end */
  hasta: number | null
  cadaDias: number | null
  momento: MomentoDia | null
  /** Days after the acceptance it starts, when it counts from it (the event moves when the crew accepts the notice); null = fixed */
  alAceptar: number | null
}

/**
 * Turns a mission's calendar into an event, counting from `hoy` (the day it is added to the board) with the weekday of day 1 of the crew's
 * calendar (`inicioSemana`, 0 = lunes). A repetition by weekday starts on the first such day; one that ends before its second time is a
 * single day
 */
export function proponerEvento(c: CalendarioMision, hoy: number, inicioSemana: number): PropuestaEvento {
  const diaSemana = (d: number) => (((inicioSemana + d - 1) % 7) + 7) % 7
  const primero = (base: number, ds: number) => base + ((((ds - diaSemana(base)) % 7) + 7) % 7)
  const e = c.empieza
  let desde = e.tipo === 'aceptar' ? hoy + e.dias : e.tipo === 'dia' ? e.dia : primero(hoy, e.diaSemana)
  const alAceptar = e.tipo === 'aceptar' ? e.dias : null
  if (c.repite?.diaSemana != null) desde = primero(desde, c.repite.diaSemana)
  let cadaDias = c.repite?.cada ?? null
  const a = c.acaba
  let hasta = a.tipo === 'dias' ? desde + a.dias - 1
    : a.tipo === 'veces' ? desde + (a.veces - 1) * (cadaDias ?? 0)
    : a.tipo === 'dia' ? Math.max(a.dia, desde)
    : null
  if (cadaDias !== null && hasta !== null && hasta < desde + cadaDias) {
    cadaDias = null
    hasta = desde
  }
  return { desde, hasta, cadaDias, momento: c.momento, alAceptar }
}
