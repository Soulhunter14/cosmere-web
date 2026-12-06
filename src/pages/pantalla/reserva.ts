/**
 * «Reserva» of the director's screen: side missions prepared ahead and kept out of the session (`PantallaEstado.reserva`). A
 * mission is the scenes of one group (the `# …` heading of a script file, `grupo:` of each scene). When the players choose a
 * way, the director moves a whole mission into the session, right after the current scene; a mission of the session nobody
 * started yet can go back whole (a scene without a group goes back alone). Pure functions, no React.
 */
import { foldText as normalizar } from '../../lib/catalogo'
import { claveEscenaPropia, esOmitida, quitarEscena, type EscenaArchivada, type EscenaPropia, type PantallaEstado } from './estado'
import { escribirGuion, leerEscena, marcasDeMesa, posicionTras } from './guion'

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

/** The scenes of the reserve that belong to a mission (by its group) */
export const escenasDeMision = (reserva: EscenaPropia[], grupo: string) => reserva.filter((e) => claveGrupo(e.md) === normalizar(grupo))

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

/** Titles of the scenes that keep a mission of the session from going back to the reserve, by reason */
export interface BloqueoDevolver {
  jugadas: string[]
  omitidas: string[]
  /** Not closed, but with tests, counters or an endeavour marked (they would be lost) */
  conMarcas: string[]
  /** The current scene of the table, when it is one of them */
  actual: string | null
}

export interface MisionEnSesion {
  /** Group as written in the scene ('' = a scene without a group, which is a mission on its own) */
  grupo: string
  /** Its scenes in the session, in the session's order */
  escenas: EscenaPropia[]
  /** Why it cannot go back (null = it can) */
  bloqueo: BloqueoDevolver | null
}

/** The mission of the session a scene belongs to (the scenes with its group) and whether it can go back to the reserve */
export function misionEnSesion(b: PantallaEstado, id: string): MisionEnSesion | null {
  const esc = b.escenasPropias.find((e) => e.id === id)
  if (!esc) return null
  const g = claveGrupo(esc.md)
  const escenas = g ? b.escenasPropias.filter((e) => claveGrupo(e.md) === g) : [esc]
  const actual = b.escenaActual?.origen === 'propia' ? b.escenaActual.escenaId : null
  const bloqueo: BloqueoDevolver = { jugadas: [], omitidas: [], conMarcas: [], actual: null }
  for (const e of escenas) {
    const titulo = leerEscena(e.md).titulo
    if (b.marcas[claveEscenaPropia(e.id)]) (esOmitida(b, e.id) ? bloqueo.omitidas : bloqueo.jugadas).push(titulo)
    else if (marcasDeMesa(b, e).length > 0) bloqueo.conMarcas.push(titulo)
    if (e.id === actual) bloqueo.actual = titulo
  }
  const bloqueada = bloqueo.jugadas.length + bloqueo.omitidas.length + bloqueo.conMarcas.length > 0 || bloqueo.actual !== null
  return { grupo: leerEscena(esc.md).grupo, escenas, bloqueo: bloqueada ? bloqueo : null }
}

/**
 * Sends the mission of a scene back to the reserve: all its scenes leave the session and go into the reserve together, in their
 * order, joined with any scene of that mission already there. Only a mission nobody started (no scene played, skipped, marked
 * or current); what the characters decided stays in the record. Returns how many scenes went back (0 = it cannot).
 */
export function devolverAReserva(b: PantallaEstado, id: string, nuevoId: () => string): number {
  const m = misionEnSesion(b, id)
  if (!m || m.bloqueo) return 0
  for (const e of m.escenas) quitarEscena(b, e.id)
  b.reserva = meterEnReserva(b.reserva, m.escenas, nuevoId).reserva
  return m.escenas.length
}

/** Where the scenes of a mission are now (by its group): what «Añadir al panel de la banda» and the reserve show about it */
export interface SituacionMision {
  /** In the reserve, in its order */
  enReserva: EscenaPropia[]
  /** In the session, in the session's order (played and skipped ones too, until the session ends) */
  enSesion: EscenaPropia[]
  /** Already gone with a closed session (or the open one), most recent session first */
  archivadas: EscenaArchivada[]
}

/** The scenes of a mission in the reserve, the session and the log. A mission nobody prepared has none anywhere */
export function situacionMision(b: PantallaEstado, grupo: string): SituacionMision {
  const g = normalizar(grupo)
  if (!g) return { enReserva: [], enSesion: [], archivadas: [] }
  const delGrupo = (e: EscenaPropia) => claveGrupo(e.md) === g
  return {
    enReserva: b.reserva.filter(delGrupo),
    enSesion: b.escenasPropias.filter(delGrupo),
    archivadas: [...(b.sesion?.escenas ?? []), ...b.historial.flatMap((s) => s.escenas)].filter((e) => normalizar(e.grupo) === g),
  }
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
