/**
 * The form of an event a guion proposes for the crew's calendar (CalendarioPropuesto.tsx): its fields, the event they make and how it counts
 * from the acceptance of its notice. Pure functions, no React
 */
import type { AlAceptar, BandaCalendario, EnlaceEvento, EventoCalendario, MomentoDia } from '../banda/estado'
import type { DatosEvento } from '../banda/calendario'
import { diaSemana, type CalVista } from '../banda/fechas'
import type { PropuestaEvento } from './calendarioMision'

/** The crew's calendar with the world's names, as the screen reads it */
export type CalPantalla = BandaCalendario & CalVista

/** What the director can change of the proposed event, as the form holds it ('' = empty) */
export interface CamposCalendario {
  anadir: boolean
  desde: string
  /** '' = no end */
  hasta: string
  /** Days between times; '' = it does not repeat */
  cada: string
  momento: MomentoDia | 'sin'
  visible: boolean
  /** It moves to count from the day the crew accepts the notice */
  alAceptar: boolean
}

export const camposDe = (p: PropuestaEvento): CamposCalendario => ({
  anadir: true,
  desde: String(p.desde),
  hasta: p.hasta === null ? '' : String(p.hasta),
  cada: p.cadaDias === null ? '' : String(p.cadaDias),
  momento: p.momento ?? 'sin',
  visible: false,
  alAceptar: p.alAceptar !== null,
})

export const datosEvento = (cal: CamposCalendario, titulo: string, enlace: EnlaceEvento | null, texto = ''): DatosEvento => ({
  titulo,
  texto,
  desde: Number(cal.desde),
  hasta: cal.hasta.trim() ? Number(cal.hasta) : null,
  momento: cal.momento === 'sin' ? null : cal.momento,
  cadaDias: cal.cada.trim() ? Number(cal.cada) : null,
  enlace,
})

/** An event only to say it in words */
export const eventoDe = (d: DatosEvento): EventoCalendario => ({
  id: '', ...d, enlace: null, estado: 'pendiente', desenlace: '', creadoEn: '', cerradoEn: null,
})

/**
 * How the saved event counts from the acceptance: the proposal's, moved by as many days as the director moved its first day. One that keeps
 * a weekday («the first cines», «los peltes») keeps the weekday of the first day as the director left it
 */
export function alAceptarDe(p: PropuestaEvento, datos: DatosEvento, cal: CalVista): AlAceptar | null {
  if (!p.alAceptar) return null
  const dias = Math.max(0, p.alAceptar.dias + (datos.desde - p.desde))
  return { dias, diaSemana: p.alAceptar.diaSemana === null ? null : diaSemana(cal, datos.desde) }
}
