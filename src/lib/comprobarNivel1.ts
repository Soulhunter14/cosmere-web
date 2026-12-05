/**
 * «Comprobar fichas de nivel 1»: each step of character creation (Mistborn handbook, chapter 1, L.18-26 / PDF 24-32) checked on a sheet,
 * for the session where the players finish their sheets and the director checks them at the end. Pure functions, no React.
 * Everything world-specific comes from the world's configuration and data (ancestry points and caps, starting skill of each path):
 * this file never compares world ids. What the sheet cannot tell (which talent, which starting package) comes back as «revisar».
 */
import type { Character } from '../types'
import type { AttrField, CaminoInvestidoDef, WorldConfig } from '../worlds/types'
import type { HeroicPath } from '../data/heroicPaths'
import { foldText } from './catalogo'

export type EstadoComprobacion = 'ok' | 'falta' | 'revisar'

export interface Comprobacion {
  /** Stable key of the step */
  clave: string
  /** The step, as the session names it */
  paso: string
  estado: EstadoComprobacion
  /** What the sheet holds now, or what is missing */
  detalle: string
}

/** The world's data the check needs: the heroic paths and the Investida paths, with their starting skill */
export interface DatosComprobacion {
  caminosHeroicos: HeroicPath[]
  caminosInvestidos: CaminoInvestidoDef[]
}

const ATRIBUTOS: AttrField[] = ['fuerza', 'velocidad', 'intelecto', 'voluntad', 'discernimiento', 'presencia']
const NOMBRE_ATRIBUTO: Record<AttrField, string> = {
  fuerza: 'Fuerza', velocidad: 'Velocidad', intelecto: 'Intelecto', voluntad: 'Voluntad', discernimiento: 'Discernimiento', presencia: 'Presencia',
}
/** Skill ranks the player hands out at creation, on top of the free one of the starting path (L.21 / PDF 27) */
const GRADOS_A_REPARTIR = 4
/** Most ranks one skill takes at creation (L.21 / PDF 27) */
const TOPE_GRADOS_CREACION = 2
/** Cultural expertises every character starts with; one more per point of Intelecto (L.18 / PDF 24; L.21 / PDF 27) */
const PERICIAS_CULTURALES = 2

const igual = (a: string, b: string) => foldText(a) === foldText(b)
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
/** «Falta 1 punto» / «Faltan 2 puntos»: the verb agrees with the number */
const faltan = (n: number, uno: string, varios: string) => `${n === 1 ? 'Falta' : 'Faltan'} ${plural(n, uno, varios)}`
const sobran = (n: number, uno: string, varios: string) => `${n === 1 ? 'Sobra' : 'Sobran'} ${plural(n, uno, varios)}`

function leerTalentos(raw: string): string[] {
  try {
    const v: unknown = JSON.parse(raw || '[]')
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string' && t.trim() !== '') : []
  } catch {
    return []
  }
}

/** Custom skill slots in use (Alomancia, Feruquimia…): name and ranks */
function personalizadas(ch: Character): { nombre: string; valor: number }[] {
  return ([1, 2, 3, 4, 5, 6] as const)
    .map((i) => ({ nombre: ch[`habilidadPersonalizada${i}`] ?? '', valor: ch[`habilidadPersonalizada${i}Valor`] ?? 0 }))
    .filter((h) => h.nombre.trim() !== '')
}

/** Name of the starting skill of the character's starting path; null = the path gives none or there is no path yet */
function habilidadInicial(ch: Character, cfg: WorldConfig, datos: DatosComprobacion | null): string | null {
  if (!datos) return null
  if (ch.caminoInicial === 'heroico') {
    const camino = datos.caminosHeroicos.find((p) => igual(p.id, ch.caminoHeroico) || igual(p.name, ch.caminoHeroico))
    return camino?.initialSkill || null
  }
  if (ch.caminoInicial === 'metal' && cfg.caminoInvestido) {
    const valor = ch[cfg.caminoInvestido.field]
    const camino = datos.caminosInvestidos.find((p) => igual(p.id, valor))
    return camino && 'habilidadInicial' in camino ? camino.habilidadInicial : null
  }
  return null
}

function nombreCamino(ch: Character, cfg: WorldConfig, datos: DatosComprobacion | null): string {
  if (ch.caminoInicial === 'heroico') {
    return datos?.caminosHeroicos.find((p) => igual(p.id, ch.caminoHeroico) || igual(p.name, ch.caminoHeroico))?.name ?? ch.caminoHeroico
  }
  if (ch.caminoInicial === 'metal' && cfg.caminoInvestido) {
    const valor = ch[cfg.caminoInvestido.field]
    return cfg.caminoInvestido.caminos.find((p) => igual(p.id, valor))?.nombre ?? valor
  }
  return ''
}

/**
 * Every step of creation checked on one sheet, in the order of the session. `datos` is the world's lazy data (null while it loads:
 * the skill step then waits with «revisar»).
 */
export function comprobarNivel1(ch: Character, cfg: WorldConfig, datos: DatosComprobacion | null): Comprobacion[] {
  const r: Comprobacion[] = []
  const add = (clave: string, paso: string, estado: EstadoComprobacion, detalle: string) => r.push({ clave, paso, estado, detalle })

  // 1. Name, legacy and ancestry
  const ascendencia = cfg.ascendencias.find((a) => igual(a.id, ch.ascendencia) || igual(a.label, ch.ascendencia))
  const preguntas = (cfg.creacion?.pasos ?? []).filter((p) => p.id.startsWith('legadoRespuestas:')).length
  const respondidas = (ch.legadoRespuestas ?? []).filter((t) => t.trim() !== '').length
  const faltasIdentidad = [
    !ch.name.trim() && 'nombre',
    cfg.features.legados && !ch.legado && 'trasfondo',
    !ascendencia && 'ascendencia',
    cfg.features.legados && respondidas < preguntas && `${preguntas - respondidas} de ${preguntas} respuestas del trasfondo`,
  ].filter((x): x is string => !!x)
  add('identidad', 'Nombre, trasfondo y ascendencia', faltasIdentidad.length ? 'falta' : 'ok',
    faltasIdentidad.length ? `Falta: ${faltasIdentidad.join(', ')}` : `${ch.name} · ${ascendencia?.label ?? ch.ascendencia}`)

  // 2. Attributes: the ancestry's points, none above the creation cap (L.20 / PDF 26)
  const puntos = ascendencia?.puntosAtributoBase ?? 12
  const suma = ATRIBUTOS.reduce((s, a) => s + (ch[a] ?? 0), 0)
  const tope = (a: AttrField) => ascendencia?.topeCreacion?.[a] ?? cfg.topeCreacionAtributo
  const pasados = ATRIBUTOS.filter((a) => { const t = tope(a); return t !== undefined && (ch[a] ?? 0) > t })
  const atributosOk = suma === puntos && pasados.length === 0
  add('atributos', `Atributos (${puntos} puntos)`, atributosOk ? 'ok' : 'falta', [
    suma < puntos ? `${faltan(puntos - suma, 'punto', 'puntos')} (tiene ${suma})` : suma > puntos ? `${sobran(suma - puntos, 'punto', 'puntos')} (tiene ${suma})` : `${suma} de ${puntos}`,
    ...pasados.map((a) => `${NOMBRE_ATRIBUTO[a]} pasa de ${tope(a)}`),
  ].join(' · '))

  // 3. Starting path (L.18 / PDF 24)
  const camino = nombreCamino(ch, cfg, datos)
  if (cfg.features.caminoInicial) {
    add('camino', 'Camino inicial', ch.caminoInicial && camino ? 'ok' : 'falta',
      ch.caminoInicial && camino ? camino : ch.caminoInicial ? 'Marcado, pero sin camino elegido' : 'Sin camino inicial')
  }

  // 4. Skills: 4 ranks, at most 2 in one, plus the free rank of the starting skill (L.21 / PDF 27)
  const inicial = habilidadInicial(ch, cfg, datos)
  const estandar = cfg.habilidades.find((h) => inicial && igual(h.label, inicial))
  const investida = inicial && !estandar ? personalizadas(ch).find((h) => igual(h.nombre, inicial)) : undefined
  const grados = cfg.habilidades.reduce((s, h) => s + (ch[h.field] ?? 0), 0)
  const esperados = GRADOS_A_REPARTIR + (estandar ? 1 : 0)
  const sobreTope = cfg.habilidades.filter((h) => (ch[h.field] ?? 0) > TOPE_GRADOS_CREACION).map((h) => h.label)
  const sinInicial = inicial ? (estandar ? (ch[estandar.field] ?? 0) < 1 : (investida?.valor ?? 0) < 1) : false
  const habilidadesOk = grados === esperados && sobreTope.length === 0 && !sinInicial
  add('habilidades', 'Habilidades', !datos ? 'revisar' : habilidadesOk ? 'ok' : 'falta', [
    grados < esperados ? `${faltan(esperados - grados, 'grado', 'grados')} (tiene ${grados} de ${esperados})`
      : grados > esperados ? `${sobran(grados - esperados, 'grado', 'grados')} (tiene ${grados} de ${esperados})` : `${grados} de ${esperados} grados`,
    ...sobreTope.map((n) => `${n} pasa de ${TOPE_GRADOS_CREACION}`),
    inicial && sinInicial && `Falta el grado gratuito en ${inicial}`,
    inicial && !sinInicial && investida && `${inicial} ${investida.valor}`,
  ].filter((x): x is string => !!x).join(' · '))

  // 5. Expertises: two cultural ones and one per point of Intelecto
  if (cfg.features.pericias) {
    const tiene = (ch.pericias ?? []).length
    const deben = PERICIAS_CULTURALES + Math.max(0, ch.intelecto ?? 0)
    add('pericias', 'Pericias', tiene >= deben ? 'ok' : 'falta', tiene >= deben ? `${tiene} de ${deben}` : `${faltan(deben - tiene, 'pericia', 'pericias')} (tiene ${tiene} de ${deben})`)
  }

  // 6. Talents: the main one of the starting path is granted by the app (not stored); the ancestry's extra talent must be on the sheet
  const talentos = leerTalentos(ch.talentos)
  add('talentos', 'Talentos', talentos.length ? 'revisar' : 'falta',
    talentos.length ? `Principal del camino (automático) + ${talentos.join(', ')}` : 'Falta el talento de ascendencia')

  // 7. Equipment: the sheet does not say which starting package was taken, so the director looks at it
  const objetos = (ch.weapons?.length ?? 0) + (ch.armor?.length ?? 0) + (ch.equipment?.length ?? 0)
  const dinero = cfg.features.arquillas ? Number(ch.recursos?.arquillas ?? 0) : 0
  const equipoDetalle = `${plural(objetos, 'objeto', 'objetos')}${cfg.features.arquillas ? ` · ${dinero} ${cfg.moneda.simbolo}` : ''}`
  add('equipo', 'Equipo inicial', objetos > 1 || dinero > 0 ? 'revisar' : 'falta', objetos > 1 || dinero > 0 ? equipoDetalle : `Sin equipo inicial (${equipoDetalle})`)

  // 8. Story: purpose, obstacle, one or two goals (L.23-24 / PDF 29-30); the appearance is optional, so it only asks to look
  const metas = (ch.metas ?? []).filter((m) => m.estado === 'activa').length
  const faltasHistoria = [!ch.proposito?.trim() && 'propósito', !ch.obstaculo?.trim() && 'obstáculo', metas === 0 && 'una meta'].filter((x): x is string => !!x)
  add('historia', 'Propósito, obstáculo y metas', faltasHistoria.length ? 'falta' : ch.apariencia?.trim() ? 'ok' : 'revisar',
    faltasHistoria.length ? `Falta: ${faltasHistoria.join(', ')}` : `${plural(metas, 'meta', 'metas')}${ch.apariencia?.trim() ? '' : ' · sin aspecto'}`)

  // 9. Level 1; health, focus and Investiture are computed by the server from the attributes (L.26 / PDF 32)
  const calculados = [
    `Salud ${ch.salud?.total ?? ch.maxHealth}`,
    `Concentración ${ch.concentracion?.total ?? 0}`,
    (ch.investidura?.total ?? 0) > 0 && `Investidura ${ch.investidura?.total}`,
  ].filter((x): x is string => !!x).join(' · ')
  add('nivel', 'Nivel 1', ch.level === 1 ? 'ok' : ch.level < 1 ? 'falta' : 'revisar',
    ch.level === 1 ? calculados : ch.level < 1 ? `Está en nivel ${ch.level} · ${calculados}` : `Está en nivel ${ch.level}`)

  return r
}

/** How many steps are done, missing or to look at */
export function resumenComprobacion(lista: Comprobacion[]): Record<EstadoComprobacion, number> {
  return lista.reduce((acc, x) => ({ ...acc, [x.estado]: acc[x.estado] + 1 }), { ok: 0, falta: 0, revisar: 0 } as Record<EstadoComprobacion, number>)
}
