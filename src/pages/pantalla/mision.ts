/**
 * The state of a side mission, worked out (never stored) from where its scenes are and from the crew's notice linked with it. Pure.
 * Spec: docs/pantalla-director/misiones-activar.md §3
 */
import type { ToneName } from '../../theme'
import type { BandaEstado, BandaSecretos } from '../banda/estado'
import { claveMision, type AvisoMision } from '../banda/misiones'
import { ESTADO_AVISO } from '../banda/etiquetas'
import type { SituacionMision } from './reserva'
import { leerEscena } from './guion'
import type { CalendarioMision } from './calendarioMision'

export type EstadoMision = 'cumplida' | 'fallida' | 'caducada' | 'jugada' | 'omitida' | 'en-sesion' | 'en-curso' | 'en-cartel' | 'en-reserva' | 'sin-preparar'

export const ESTADO_MISION: Record<EstadoMision, { label: string; tono: ToneName }> = {
  cumplida: { label: 'Cumplida', tono: 'esmeralda' },
  fallida: { label: 'Fallida', tono: 'rubi' },
  caducada: { label: 'Caducada', tono: 'cuarzo' },
  jugada: { label: 'Jugada', tono: 'esmeralda' },
  omitida: { label: 'Omitida', tono: 'cuarzo' },
  'en-sesion': { label: 'En la sesión', tono: 'zafiro' },
  'en-curso': { label: 'Aceptada', tono: 'amatista' },
  'en-cartel': { label: 'Pendiente de aceptar', tono: 'topacio' },
  'en-reserva': { label: 'En la reserva', tono: 'gold' },
  'sin-preparar': { label: 'Sin preparar', tono: 'cuarzo' },
}

/** The first rule that holds: a closed notice, then the scenes (all played, some in the session), then the open notice, then the reserve */
export function estadoMision(s: SituacionMision, aviso: AvisoMision | null): EstadoMision {
  const a = aviso && !aviso.borrador ? aviso.aviso : null
  if (a?.estado === 'cumplido') return 'cumplida'
  if (a?.estado === 'fallido') return 'fallida'
  if (a && (a.estado === 'rechazado' || a.estado === 'caducado' || a.estado === 'descartado')) return 'caducada'
  if (s.archivadas.length > 0 && s.enSesion.length === 0 && s.enReserva.length === 0) {
    return s.archivadas.every((e) => e.omitida) ? 'omitida' : 'jugada'
  }
  if (s.enSesion.length > 0) return 'en-sesion'
  if (a?.estado === 'aceptado') return 'en-curso'
  if (a?.estado === 'publicado') return 'en-cartel'
  if (s.enReserva.length > 0 || aviso?.borrador) return 'en-reserva'
  return 'sin-preparar'
}

/**
 * Where a mission stands on the crew's board («el panel de la banda»), apart from where its scenes are: accepted, waiting for the crew
 * to accept it, a draft not yet published, not there, or how its notice closed
 */
export function estadoEnPanel(am: AvisoMision | null): { label: string; tono: ToneName } {
  if (!am) return { label: 'No está en el panel', tono: 'cuarzo' }
  if (am.borrador) return { label: 'Borrador sin publicar', tono: 'cuarzo' }
  if (am.aviso.estado === 'aceptado') return ESTADO_MISION['en-curso']
  if (am.aviso.estado === 'publicado') return ESTADO_MISION['en-cartel']
  return ESTADO_AVISO[am.aviso.estado]
}

/** «Barcaza · Reparar» → «Reparar»: the title a new notice starts with */
export const tituloAvisoDe = (grupo: string) => grupo.split('·').pop()?.trim() || grupo.trim()

export type DatosBanda = { banda: BandaEstado; secretos: BandaSecretos }

/**
 * Missions the crew sheet knows (a notice or an event linked with them) whose scenes are no longer in the reserve: the reserve lists them
 * under «Activas y cerradas». In the order the board and the calendar have them, without repeats
 */
export function misionesFueraDeReserva(d: DatosBanda, gruposReserva: string[]): string[] {
  const vistas = new Set(gruposReserva.map(claveMision).filter(Boolean))
  const fuera: string[] = []
  const anadir = (m: string) => {
    const k = claveMision(m)
    if (!k || vistas.has(k)) return
    vistas.add(k)
    fuera.push(m.trim())
  }
  for (const a of [...d.secretos.borradores, ...d.banda.cartel]) anadir(d.secretos.cartel[a.id]?.mision ?? '')
  for (const p of Object.values(d.secretos.calendario.privados)) anadir(p.mision)
  return fuera
}

/**
 * When a mission happens, as its guion says it (the `empieza:`/`repite:`/`acaba:`/`momento:` lines of its `# Grupo`, copied into each
 * scene): from the first of its scenes that has them, in the reserve, the session or the history; null = it does not say
 */
export function calendarioDeMision(s: SituacionMision): CalendarioMision | null {
  for (const e of [...s.enReserva, ...s.enSesion, ...s.archivadas]) {
    const c = leerEscena(e.md).calendario
    if (c) return c
  }
  return null
}

/** What the guion says the mission's notice tells (`aviso:` under its `# Grupo`), from the first of its scenes that has it; '' = nothing */
export function avisoDeGuion(s: SituacionMision): string {
  for (const e of [...s.enReserva, ...s.enSesion, ...s.archivadas]) {
    const a = leerEscena(e.md).aviso
    if (a) return a
  }
  return ''
}
