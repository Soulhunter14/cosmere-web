/**
 * The side missions of the GM screen as the crew sheet knows them: a mission is the `# Grupo` of its scenes (compared with `foldText`),
 * and a notice of the board belongs to one through its private `mision`. The calendar links its events the same way
 * (`EventoPrivado.mision`). Pure functions. Spec: docs/pantalla-director/misiones-activar.md
 */
import { foldText } from '../../lib/catalogo'
import { avisoCerrado, type Aviso, type BandaEstado, type BandaSecretos, type EnlaceHito, type HitoMeta, type MetaBanda } from './estado'

/** The key a mission is compared by ('' = none) */
export const claveMision = (grupo: string) => foldText(grupo).trim()

/** Both name the same mission (an empty one is never the same) */
export const mismaMision = (a: string, b: string) => {
  const k = claveMision(a)
  return !!k && k === claveMision(b)
}

/** A notice of a mission, and whether it is still the director's draft */
export interface AvisoMision {
  aviso: Aviso
  borrador: boolean
}

/** Every notice linked with a mission: drafts first, then the board's in its order */
export function avisosDeMision(banda: BandaEstado, secretos: BandaSecretos, grupo: string): AvisoMision[] {
  const suyo = (a: Aviso) => mismaMision(secretos.cartel[a.id]?.mision ?? '', grupo)
  return [
    ...secretos.borradores.filter(suyo).map((aviso) => ({ aviso, borrador: true })),
    ...banda.cartel.filter(suyo).map((aviso) => ({ aviso, borrador: false })),
  ]
}

/**
 * The notice that speaks for a mission: the one open on the board, else a draft, else the one closed last (a mission may have had an
 * earlier notice that expired)
 */
export function avisoDeMision(banda: BandaEstado, secretos: BandaSecretos, grupo: string): AvisoMision | null {
  const todos = avisosDeMision(banda, secretos, grupo)
  return todos.find((x) => !x.borrador && !avisoCerrado(x.aviso))
    ?? todos.find((x) => x.borrador)
    ?? [...todos].sort((a, b) => (b.aviso.cerradoEn ?? '').localeCompare(a.aviso.cerradoEn ?? ''))[0]
    ?? null
}

/** The goal and milestone of a link, while both exist */
export function hitoDe(metas: MetaBanda[], enlace: EnlaceHito | null): { meta: MetaBanda; hito: HitoMeta } | null {
  if (!enlace) return null
  const meta = metas.find((m) => m.id === enlace.metaId)
  const hito = meta?.hitos.find((h) => h.id === enlace.hitoId)
  return meta && hito ? { meta, hito } : null
}

/** «Reparar · Una nueva banda, un nuevo escondrijo» */
export function textoHito(metas: MetaBanda[], enlace: EnlaceHito | null): string {
  const x = hitoDe(metas, enlace)
  return x ? `${x.hito.texto || 'Hito sin nombre'} · ${x.meta.titulo}` : ''
}

/** The milestones a notice can serve: those of the active goals, plus the one it already has (a concluded goal keeps its link) */
export function hitosElegibles(metas: MetaBanda[], actual: EnlaceHito | null): { meta: MetaBanda; hitos: HitoMeta[] }[] {
  return metas
    .filter((m) => m.estado === 'activa' || m.id === actual?.metaId)
    .map((meta) => ({ meta, hitos: meta.hitos.filter((h) => !h.hecho || (meta.id === actual?.metaId && h.id === actual.hitoId)) }))
    .filter((g) => g.hitos.length > 0)
}

/** «metaId:hitoId» for a select, '' = none */
export const valorHito = (e: EnlaceHito | null) => (e ? `${e.metaId}:${e.hitoId}` : '')
export const enlaceDeValor = (v: string): EnlaceHito | null => {
  const [metaId, hitoId] = v.split(':')
  return metaId && hitoId ? { metaId, hitoId } : null
}
