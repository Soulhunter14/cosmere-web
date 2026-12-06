/**
 * Days of the crew's calendar as someone reads them: weekday names and dates. The crew counts days from 1 and knows the weekday of day 1
 * (`inicioSemana`); with the book's calendar of the campaign's era (`WorldConfig.calendario`) and the date of day 1 (`fechaInicio`) every
 * day also has a date («estes, 12 de Primer Mes»). Without them, weeks go from lunes to domingo and days only have numbers.
 * Pure functions with no dependencies, shared by the crew sheet and the GM screen. Spec: docs/banda/propuesta-calendario.md
 */
import { foldText } from '../../lib/catalogo'
import type { CalendarioMundo } from '../../worlds/types'
import type { FechaLibro } from './estado'

export const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const
export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const

/** The calendar as it is read: the crew's weekday and date of day 1, and the world's calendar when it has one */
export interface CalVista {
  inicioSemana: number
  fechaInicio?: FechaLibro | null
  mundo?: CalendarioMundo | null
}

/** Weekday of a calendar day: 0 = the first weekday (lunes, hies) … 6 = the last */
export const diaSemana = (cal: Pick<CalVista, 'inicioSemana'>, dia: number) => (((cal.inicioSemana + dia - 1) % 7) + 7) % 7

/** The seven weekday names of the calendar */
export const diasDeSemana = (cal: CalVista): readonly string[] => cal.mundo?.diasSemana ?? DIAS_SEMANA
export const cortosDeSemana = (cal: CalVista): readonly string[] => cal.mundo?.cortos ?? DIAS_CORTOS

/** «estes», «jueves» */
export const nombreDia = (cal: CalVista, dia: number) => diasDeSemana(cal)[diaSemana(cal, dia)]

/** The first weekday, where «Pasar semanas» ends («hies», «lunes») */
export const primerDiaSemana = (cal: CalVista) => diasDeSemana(cal)[0]

/** «día 12 · estes» → as it goes inside a sentence: only the first letter changes («Lers» keeps its capital) */
export const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

const diasAnio = (m: CalendarioMundo) => m.meses.length * m.diasMes
const ordinal = (f: FechaLibro, m: CalendarioMundo) => f.anio * diasAnio(m) + f.mes * m.diasMes + (f.dia - 1)

/** The date `n` days after (or before, with a negative `n`) */
export function fechaMas(f: FechaLibro, n: number, m: CalendarioMundo): FechaLibro {
  const t = ordinal(f, m) + n
  const da = diasAnio(m)
  const anio = Math.floor(t / da)
  const r = t - anio * da
  return { anio, mes: Math.floor(r / m.diasMes), dia: (r % m.diasMes) + 1 }
}

/** The date of a calendar day; null without the world's calendar or the date of day 1 */
export const fechaDelDia = (cal: CalVista, dia: number): FechaLibro | null =>
  (cal.mundo && cal.fechaInicio ? fechaMas(cal.fechaInicio, dia - 1, cal.mundo) : null)

/** The first calendar day from `desde` on whose date is that day of that month (any year); null without dates */
export function diaDeFecha(cal: CalVista, desde: number, dia: number, mes: number): number | null {
  const hoy = fechaDelDia(cal, desde)
  const m = cal.mundo
  if (!hoy || !m || mes < 0 || mes >= m.meses.length || dia < 1 || dia > m.diasMes) return null
  let d = ordinal({ anio: hoy.anio, mes, dia }, m) - ordinal(hoy, m)
  if (d < 0) d += diasAnio(m)
  return desde + d
}

/** The month a text names («segundo mes», «Lers»), by the world's calendar; -1 = none */
export const mesDeNombre = (m: CalendarioMundo | null | undefined, texto: string) =>
  (m ? m.meses.findIndex((x) => foldText(x) === foldText(texto)) : -1)

/** «12 de Primer Mes» */
export const textoFecha = (f: FechaLibro, m: CalendarioMundo) => `${f.dia} de ${m.meses[f.mes] ?? '?'}`

/** «Primer Mes del 1023 IF» */
export const textoMes = (f: FechaLibro, m: CalendarioMundo) => `${m.meses[f.mes] ?? '?'} del ${f.anio} ${m.sufijoAnio}`

/** The book month a day falls in, as the calendar's month view shows it */
export interface MesVista {
  /** Its date on the 1st of the month */
  fecha: FechaLibro
  /** Calendar days of its first and last day (the first may be before day 1) */
  primero: number
  ultimo: number
  /** First and last day of the grid: whole weeks, from the first weekday to the last */
  desde: number
  hasta: number
  semanas: number
}

/** The book month of a calendar day; null without the world's calendar or the date of day 1 */
export function mesDelDia(cal: CalVista, dia: number): MesVista | null {
  const f = fechaDelDia(cal, dia)
  const m = cal.mundo
  if (!f || !m) return null
  const primero = dia - (f.dia - 1)
  const ultimo = primero + m.diasMes - 1
  const desde = primero - diaSemana(cal, primero)
  const hasta = ultimo + (6 - diaSemana(cal, ultimo))
  return { fecha: { ...f, dia: 1 }, primero, ultimo, desde, hasta, semanas: (hasta - desde + 1) / 7 }
}

/** «12 de Primer Mes» or «día 5»: a day inside a sentence */
export function fechaCorta(cal: CalVista, dia: number): string {
  const f = fechaDelDia(cal, dia)
  return f && cal.mundo ? textoFecha(f, cal.mundo) : `día ${dia}`
}

/** «estes, 12 de Primer Mes» or «Día 5 · jueves» */
export function fechaTexto(cal: CalVista, dia: number): string {
  const f = fechaDelDia(cal, dia)
  return f && cal.mundo ? `${nombreDia(cal, dia)}, ${textoFecha(f, cal.mundo)}` : `Día ${dia} · ${nombreDia(cal, dia)}`
}

/** «estes, 12 de Primer Mes del 1023 IF · día 5», for the header of the calendar */
export function fechaLarga(cal: CalVista, dia: number): string {
  const f = fechaDelDia(cal, dia)
  return f && cal.mundo ? `${fechaTexto(cal, dia)} del ${f.anio} ${cal.mundo.sufijoAnio} · día ${dia}` : fechaTexto(cal, dia)
}

const SEMANA_PLANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']
const METALES = ['hies', 'aces', 'estes', 'peltes', 'cines', 'lates', 'cobes']

/**
 * The weekday a word names, in Spanish or with the metal names of Scadrial (hies = lunes … cobes = domingo [inferido]: the book only
 * gives their order); plurals too («los sábados»). Folded text; null = it is not a weekday
 */
export function diaSemanaDeNombre(t: string): number | null {
  const w = foldText(t)
  const plano = SEMANA_PLANA.findIndex((d) => w === d || w === `${d}s`)
  if (plano >= 0) return plano
  const metal = METALES.indexOf(w)
  return metal >= 0 ? metal : null
}
