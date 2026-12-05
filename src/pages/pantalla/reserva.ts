/**
 * «Reserva» of the director's screen: side missions prepared ahead and kept out of the session (`PantallaEstado.reserva`). A
 * mission is the scenes of one group (the `# …` heading of a script file, `grupo:` of each scene). When the players choose a
 * way, the director moves a whole mission or some of its scenes into the session, right after the current scene; an unplayed
 * scene of the session can go back. Pure functions, no React.
 */
import { foldText as normalizar } from '../../lib/catalogo'
import { claveEscenaPropia, quitarEscena, type EscenaPropia, type PantallaEstado } from './estado'
import { escribirGuion, leerEscena, posicionTras } from './guion'

export interface Mision {
  /** Group of its scenes as written in the first one ('' = scenes without a group) */
  grupo: string
  escenas: EscenaPropia[]
}

const claveGrupo = (md: string) => normalizar(leerEscena(md).grupo)
const claveEscena = (md: string) => {
  const e = leerEscena(md)
  return `${normalizar(e.grupo)}|${normalizar(e.titulo)}`
}

/** The missions of the reserve, in the order their first scene appears, each with its scenes in order */
export function misionesDe(reserva: EscenaPropia[]): Mision[] {
  const porGrupo = new Map<string, Mision>()
  for (const esc of reserva) {
    const k = claveGrupo(esc.md)
    const m = porGrupo.get(k)
    if (m) m.escenas.push(esc)
    else porGrupo.set(k, { grupo: leerEscena(esc.md).grupo, escenas: [esc] })
  }
  return [...porGrupo.values()]
}

export interface ResultadoReserva { nuevas: number; actualizadas: number }

/**
 * Puts scenes into the reserve. One with the same group and title as a scene already there replaces its Markdown in place (it
 * keeps its id); a new one goes after the last scene of its mission or, for a new mission, at the end. Scenes come with their
 * id (`{ id, md }`), or as bare Markdown and get one from `nuevoId`.
 */
export function meterEnReserva(
  reserva: EscenaPropia[], entrantes: (EscenaPropia | string)[], nuevoId: () => string,
): { reserva: EscenaPropia[] } & ResultadoReserva {
  const r = [...reserva]
  let nuevas = 0
  let actualizadas = 0
  for (const x of entrantes) {
    const md = typeof x === 'string' ? x : x.md
    const i = r.findIndex((e) => claveEscena(e.md) === claveEscena(md))
    if (i >= 0) {
      r[i] = { id: r[i].id, md }
      actualizadas++
      continue
    }
    const g = claveGrupo(md)
    let ultima = -1
    r.forEach((e, j) => { if (claveGrupo(e.md) === g) ultima = j })
    const esc = { id: typeof x === 'string' || r.some((e) => e.id === x.id) ? nuevoId() : x.id, md }
    r.splice(ultima >= 0 ? ultima + 1 : r.length, 0, esc)
    nuevas++
  }
  return { reserva: r, nuevas, actualizadas }
}

/**
 * Moves scenes of the reserve (by id, in the reserve's order) into the session, right after the current scene or, without one,
 * at the end. A scene of the session with the same group and title gets the new Markdown in place instead of a copy. They
 * leave the reserve. Returns the ids they have in the session, in order.
 */
export function pasarASesion(b: PantallaEstado, ids: string[], nuevoId: () => string): string[] {
  const elegidas = b.reserva.filter((e) => ids.includes(e.id))
  if (elegidas.length === 0) return []
  const actual = b.escenaActual?.origen === 'propia' ? b.escenaActual.escenaId : null
  const nuevas: EscenaPropia[] = []
  const enSesion: string[] = []
  for (const esc of elegidas) {
    const previa = b.escenasPropias.find((e) => claveEscena(e.md) === claveEscena(esc.md))
    if (previa) {
      previa.md = esc.md
      enSesion.push(previa.id)
    } else {
      // It keeps its id (a fight prepared from the reserve stays linked), unless a hand-edited document repeats it
      const id = b.escenasPropias.some((e) => e.id === esc.id) ? nuevoId() : esc.id
      nuevas.push({ id, md: esc.md })
      enSesion.push(id)
    }
  }
  b.escenasPropias.splice(posicionTras(b.escenasPropias, actual), 0, ...nuevas)
  b.reserva = b.reserva.filter((e) => !ids.includes(e.id))
  return enSesion
}

/** A scene of the session can go back to the reserve while it is not played */
export const puedeVolverAReserva = (b: PantallaEstado, id: string) =>
  b.escenasPropias.some((e) => e.id === id) && !b.marcas[claveEscenaPropia(id)]

/**
 * Sends an unplayed scene of the session back to the reserve (with its mission). What the table noted on it (tests, counters,
 * endeavour) goes, as when it is removed; what the characters decided stays in the record. Returns false when it cannot.
 */
export function devolverAReserva(b: PantallaEstado, id: string, nuevoId: () => string): boolean {
  const esc = b.escenasPropias.find((e) => e.id === id)
  if (!esc || !puedeVolverAReserva(b, id)) return false
  quitarEscena(b, id)
  b.reserva = meterEnReserva(b.reserva, [esc], nuevoId).reserva
  return true
}

/** Removes scenes from the reserve (a whole mission or one scene) */
export function quitarDeReserva(b: PantallaEstado, ids: string[]) {
  b.reserva = b.reserva.filter((e) => !ids.includes(e.id))
  for (const e of b.encuentros) if (e.escenaId && ids.includes(e.escenaId)) e.escenaId = null
}

/** The reserve (or one mission) as a script file: no `guion:` title, so importing it into the session keeps the session's title */
export const reservaEnMarkdown = (escenas: EscenaPropia[]) => escribirGuion('', escenas)

/** «Biblioteca · El hilo de Pella.md» */
export const archivoDe = (nombre: string) => `${(nombre || 'Reserva').replace(/[\\/:*?"<>|]/g, '').trim() || 'Reserva'}.md`
