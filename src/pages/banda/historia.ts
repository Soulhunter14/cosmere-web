/**
 * «Lo sucedido»: the story so far on the crew sheet, a ship's log with one session per uploaded Markdown file, split by place. The
 * director uploads it (it is never edited in the app) and everyone who sees the crew reads it. Format: docs/banda/propuesta-lo-sucedido.md.
 */
import { MAX_MD_HISTORIA, nuevoId, type SesionHistoria } from './estado'
import { anotar, ErrorBanda, type OpBanda } from './operaciones'

/** What an uploaded file gives, before it is published */
export type SesionLeida = Pick<SesionHistoria, 'numero' | 'titulo' | 'fecha' | 'md'>

export interface EscenaHistoria {
  titulo: string
  texto: string
}

/** A session split for reading: what comes before the first place, its places (one `## ` each) and what was left open */
export interface SesionPartida {
  entrada: string
  escenas: EscenaHistoria[]
  /** Text of «## Quedó pendiente» (also «Cabos sueltos» or «Pendiente»); '' = none */
  pendiente: string
}

const PENDIENTE = /^(qued[oó] pendiente|cabos sueltos|pendiente|lo que queda pendiente)$/i

/**
 * Reads an uploaded file: front matter between `---` lines with `sesion` (or `numero`), `titulo` and optional `fecha`, then the
 * Markdown. Throws ErrorBanda with what is wrong
 */
export function leerSesion(texto: string): SesionLeida {
  const lineas = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
  if (lineas[0]?.trim() !== '---') throw new ErrorBanda('Falta la cabecera: el archivo empieza con una línea «---», después «sesion:» y «titulo:», y otra línea «---».')
  const fin = lineas.findIndex((l, i) => i > 0 && l.trim() === '---')
  if (fin < 0) throw new ErrorBanda('La cabecera no se cierra: falta la segunda línea «---».')
  const campos: Record<string, string> = {}
  for (const l of lineas.slice(1, fin)) {
    const m = l.match(/^\s*([a-záéíóúñ]+)\s*:\s*(.*)$/i)
    if (m) campos[m[1].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')] = m[2].trim()
  }
  const numero = Number(campos.sesion ?? campos.numero)
  if (!Number.isInteger(numero) || numero < 0) throw new ErrorBanda('Falta el número de la sesión en la cabecera («sesion: 1»).')
  const titulo = (campos.titulo ?? '').trim()
  if (!titulo) throw new ErrorBanda('Falta el título de la sesión en la cabecera («titulo: …»).')
  const md = lineas.slice(fin + 1).join('\n').trim()
  if (!md) throw new ErrorBanda('El archivo no cuenta nada después de la cabecera.')
  if (md.length > MAX_MD_HISTORIA) throw new ErrorBanda(`El texto es demasiado largo (${md.length.toLocaleString('es')} caracteres; como mucho ${MAX_MD_HISTORIA.toLocaleString('es')}).`)
  if (!partirSesion(md).escenas.length) throw new ErrorBanda('No hay ningún lugar: cada lugar empieza con una línea «## Nombre del lugar».')
  return { numero, titulo: titulo.slice(0, 160), fecha: (campos.fecha ?? '').slice(0, 80), md }
}

/** Splits the Markdown of a session by its `## ` headings: each one is a place, except «Quedó pendiente» */
export function partirSesion(md: string): SesionPartida {
  const entrada: string[] = []
  const escenas: { titulo: string; lineas: string[] }[] = []
  const pendiente: string[] = []
  let actual: string[] = entrada
  for (const linea of md.replace(/\r\n?/g, '\n').split('\n')) {
    const h = linea.match(/^##\s+(.+?)\s*#*\s*$/)
    if (h && !linea.startsWith('###')) {
      if (PENDIENTE.test(h[1])) actual = pendiente
      else {
        const escena = { titulo: h[1], lineas: [] as string[] }
        escenas.push(escena)
        actual = escena.lineas
      }
      continue
    }
    // A title of the session («# …») repeats the header: it is left out
    if (/^#\s/.test(linea)) continue
    actual.push(linea)
  }
  return {
    entrada: entrada.join('\n').trim(),
    escenas: escenas.map((e) => ({ titulo: e.titulo, texto: e.lineas.join('\n').trim() })),
    pendiente: pendiente.join('\n').trim(),
  }
}

/** Publishes an uploaded session: a session with the same number is replaced */
export const subirSesionHistoria = (s: SesionLeida): OpBanda => (doc, ctx) => {
  const previa = doc.banda.historia.find((h) => h.numero === s.numero)
  const nueva: SesionHistoria = { ...s, id: previa?.id ?? nuevoId(), subidaEn: ctx.ahora, autor: ctx.autor }
  const historia = [...doc.banda.historia.filter((h) => h.numero !== s.numero), nueva].sort((a, b) => a.numero - b.numero)
  return {
    ...doc,
    banda: anotar({ ...doc.banda, historia }, ctx, {
      tipo: 'historia', actor: { tipo: 'director', nombre: ctx.autor }, objetivo: `Sesión ${s.numero}`,
      motivo: `${previa ? 'Lo sucedido, actualizado' : 'Lo sucedido'}: sesión ${s.numero}, «${s.titulo}»`,
    }),
  }
}

/** Takes a session out of «Lo sucedido» (its file can be uploaded again) */
export const quitarSesionHistoria = (id: string): OpBanda => (doc, ctx) => {
  const s = doc.banda.historia.find((h) => h.id === id)
  if (!s) throw new ErrorBanda('Esa sesión ya no está.')
  return {
    ...doc,
    banda: anotar({ ...doc.banda, historia: doc.banda.historia.filter((h) => h.id !== id) }, ctx, {
      tipo: 'historia', actor: { tipo: 'director', nombre: ctx.autor }, objetivo: `Sesión ${s.numero}`,
      motivo: `Quitada de Lo sucedido: sesión ${s.numero}, «${s.titulo}»`,
    }),
  }
}
