/**
 * The crew's city map (docs/banda/propuesta-mapa.md): the director keeps every place in his private part and reveals them one by one;
 * a revealed place is copied, without his note, to the public sheet, which is all a player ever receives. Every operation here is the
 * director's. A JSON written by mapkit (`scripts/mapas/…/<mapa>-lugares.json`) brings the image and the places in one go.
 */
import { MAX_LUGARES_MAPA, nuevoId, type Actor, type LugarConocido, type LugarMapa } from './estado'
import { anotar, anotarPrivado, ErrorBanda, type CtxBanda, type OpBanda } from './operaciones'

const director = (ctx: CtxBanda): Actor => ({ tipo: 'director', nombre: ctx.autor })

const enRango = (v: number) => Math.min(1, Math.max(0, v))

/** What the director edits of a place */
export interface DatosLugar {
  nombre: string
  x: number
  y: number
  notaPublica: string
  notaDirector: string
}

/** A JSON of places as mapkit writes it */
export interface LugaresLeidos {
  titulo: string
  imagen: string | null
  puntos: { n: number; clave: string; nombre: string; x: number; y: number }[]
}

/** Reads the JSON of places of a generated map (`guardar(…, puntos=…)` of mapkit); throws with the reason shown */
export function leerLugares(texto: string): LugaresLeidos {
  let raw: unknown
  try { raw = JSON.parse(texto) } catch { throw new Error('No es un JSON válido.') }
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  if (!Array.isArray(r.puntos)) throw new Error('Le falta la lista «puntos»: ¿es el JSON de lugares de un mapa de mapkit?')
  const puntos = r.puntos
    .map((p) => (p && typeof p === 'object' ? p : {}) as Record<string, unknown>)
    .filter((p) => typeof p.leyenda === 'string' && p.leyenda.trim() && typeof p.x === 'number' && typeof p.y === 'number')
    .map((p) => ({
      n: typeof p.n === 'number' ? Math.max(0, Math.round(p.n)) : 0,
      clave: typeof p.clave === 'string' ? p.clave : '',
      nombre: (p.leyenda as string).trim(),
      x: enRango(p.x as number),
      y: enRango(p.y as number),
    }))
  if (!puntos.length) throw new Error('No trae ningún lugar.')
  return {
    titulo: typeof r.titulo === 'string' ? r.titulo.trim() : '',
    imagen: typeof r.imagen === 'string' && r.imagen.trim() ? r.imagen.trim() : null,
    puntos,
  }
}

/** Sets the map's image and title (an empty image takes the map away from everyone; the places stay) */
export const guardarPlano = (imagen: string, titulo: string): OpBanda => (doc, ctx) => {
  const img = imagen.trim() || null
  const mapa = { ...doc.banda.mapa, imagen: img, titulo: titulo.trim() }
  return {
    ...doc,
    banda: anotar({ ...doc.banda, mapa }, ctx, {
      tipo: 'mapa', actor: director(ctx), objetivo: mapa.titulo || 'Mapa',
      motivo: img ? `Mapa: ${mapa.titulo || 'nuevo plano'}` : 'Mapa retirado',
    }),
  }
}

/**
 * Brings the places of a generated map: a place with the same key moves to its new position and number (its name and notes, edited
 * here, are kept); the rest are added hidden. The image and title are taken when the JSON has them.
 */
export const importarLugares = (datos: LugaresLeidos): OpBanda => (doc, ctx) => {
  const lugares = [...doc.secretos.mapa.lugares]
  let nuevos = 0
  let movidos = 0
  for (const p of datos.puntos) {
    const i = p.clave ? lugares.findIndex((l) => l.clave === p.clave) : -1
    if (i >= 0) {
      lugares[i] = { ...lugares[i], n: p.n, x: p.x, y: p.y }
      movidos++
    } else {
      lugares.push({ id: nuevoId(), clave: p.clave, n: p.n, nombre: p.nombre, x: p.x, y: p.y, notaPublica: '', notaDirector: '' })
      nuevos++
    }
  }
  if (lugares.length > MAX_LUGARES_MAPA) throw new ErrorBanda(`Un mapa admite ${MAX_LUGARES_MAPA} lugares como mucho.`)
  // A revealed place that moved moves for the players too
  const porId = new Map(lugares.map((l) => [l.id, l]))
  const conocidos = doc.banda.mapa.lugares.map((c) => {
    const l = porId.get(c.id)
    return l ? { ...c, x: l.x, y: l.y } : c
  })
  const mapa = {
    imagen: datos.imagen ?? doc.banda.mapa.imagen,
    titulo: doc.banda.mapa.titulo || datos.titulo,
    lugares: conocidos,
  }
  return {
    banda: { ...doc.banda, mapa },
    secretos: anotarPrivado({ ...doc.secretos, mapa: { lugares } }, ctx, {
      tipo: 'mapa', actor: director(ctx), objetivo: mapa.titulo || 'Mapa',
      motivo: `Lugares importados: ${nuevos} nuevos, ${movidos} recolocados`,
    }),
  }
}

const exigirNombre = (nombre: string) => {
  if (!nombre.trim()) throw new ErrorBanda('Falta el nombre del lugar.')
  return nombre.trim()
}

/** A new place, hidden */
export const crearLugar = (datos: DatosLugar): OpBanda => (doc) => {
  if (doc.secretos.mapa.lugares.length >= MAX_LUGARES_MAPA) throw new ErrorBanda(`Un mapa admite ${MAX_LUGARES_MAPA} lugares como mucho.`)
  const lugar: LugarMapa = {
    id: nuevoId(), clave: '', n: 0, nombre: exigirNombre(datos.nombre), x: enRango(datos.x), y: enRango(datos.y),
    notaPublica: datos.notaPublica.trim(), notaDirector: datos.notaDirector.trim(),
  }
  return { ...doc, secretos: { ...doc.secretos, mapa: { lugares: [...doc.secretos.mapa.lugares, lugar] } } }
}

/** Changes a place; if it is revealed, the players see the change at once */
export const guardarLugar = (id: string, datos: DatosLugar): OpBanda => (doc) => {
  const previo = doc.secretos.mapa.lugares.find((l) => l.id === id)
  if (!previo) throw new ErrorBanda('Ese lugar ya no está.')
  const lugar: LugarMapa = {
    ...previo, nombre: exigirNombre(datos.nombre), x: enRango(datos.x), y: enRango(datos.y),
    notaPublica: datos.notaPublica.trim(), notaDirector: datos.notaDirector.trim(),
  }
  return {
    banda: {
      ...doc.banda,
      mapa: {
        ...doc.banda.mapa,
        lugares: doc.banda.mapa.lugares.map((c) => (c.id === id ? { ...c, nombre: lugar.nombre, x: lugar.x, y: lugar.y, nota: lugar.notaPublica } : c)),
      },
    },
    secretos: { ...doc.secretos, mapa: { lugares: doc.secretos.mapa.lugares.map((l) => (l.id === id ? lugar : l)) } },
  }
}

/** Shows a place to the players: it gets the next number of the places they know */
export const revelarLugar = (id: string): OpBanda => (doc, ctx) => {
  const l = doc.secretos.mapa.lugares.find((x) => x.id === id)
  if (!l) throw new ErrorBanda('Ese lugar ya no está.')
  if (doc.banda.mapa.lugares.some((c) => c.id === id)) return doc
  const conocido: LugarConocido = { id, nombre: l.nombre, x: l.x, y: l.y, nota: l.notaPublica, reveladoEn: ctx.ahora }
  return {
    ...doc,
    banda: anotar({ ...doc.banda, mapa: { ...doc.banda.mapa, lugares: [...doc.banda.mapa.lugares, conocido] } }, ctx, {
      tipo: 'mapa', actor: director(ctx), objetivo: l.nombre, motivo: `Lugar descubierto: ${l.nombre}`,
    }),
  }
}

/** Hides a revealed place again (the players stop seeing it; the places after it move up one number) */
export const ocultarLugar = (id: string): OpBanda => (doc, ctx) => {
  const c = doc.banda.mapa.lugares.find((x) => x.id === id)
  if (!c) return doc
  return {
    banda: { ...doc.banda, mapa: { ...doc.banda.mapa, lugares: doc.banda.mapa.lugares.filter((x) => x.id !== id) } },
    secretos: anotarPrivado(doc.secretos, ctx, { tipo: 'mapa', actor: director(ctx), objetivo: c.nombre, motivo: `Lugar ocultado de nuevo: ${c.nombre}` }),
  }
}

/** Takes a place off the map for good, for the director and the players */
export const quitarLugar = (id: string): OpBanda => (doc, ctx) => {
  const l = doc.secretos.mapa.lugares.find((x) => x.id === id)
  if (!l) throw new ErrorBanda('Ese lugar ya no está.')
  return {
    banda: { ...doc.banda, mapa: { ...doc.banda.mapa, lugares: doc.banda.mapa.lugares.filter((x) => x.id !== id) } },
    secretos: anotarPrivado({ ...doc.secretos, mapa: { lugares: doc.secretos.mapa.lugares.filter((x) => x.id !== id) } }, ctx, {
      tipo: 'mapa', actor: director(ctx), objetivo: l.nombre, motivo: `Lugar quitado del mapa: ${l.nombre}`,
    }),
  }
}
