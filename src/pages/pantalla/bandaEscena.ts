/**
 * The crew a scene founds and the contacts it gives (`banda:` and `contacto:` lines): what marking the scene as played does on the crew
 * sheet. Nothing is done twice: the crew is founded only when the campaign has none, and a contact the crew already has (same name,
 * folded) is not added again, so replaying or reloading the scene changes nothing. Everything goes through the crew's operations, in one
 * save. Spec: docs/pantalla-director/guion-formato.md «La banda y los contactos de una escena»
 */
import { createContext, useContext } from 'react'
import { foldText } from '../../lib/catalogo'
import type { CatalogoBanda, TipoRefugioDef } from '../../lib/banda/tipos'
import type { BandaEstado } from '../banda/estado'
import { crearBanda, guardarContacto, guardarMeta, guardarRefugio, type OpBanda } from '../banda/operaciones'
import type { BandaEscena, ContactoEscena } from './guion'

/** What a scene writes for the crew */
export interface EfectosEscena {
  banda: BandaEscena | null
  contactos: ContactoEscena[]
}

export const tieneEfectosBanda = (e: EfectosEscena) => !!e.banda || e.contactos.length > 0

/** The crew sheet as the screen has it loaded, to work out what a scene would do */
export interface HojaEscena {
  banda: BandaEstado
  existe: boolean
  catalogo: CatalogoBanda
}

/** What marking the scene as played does on the sheet as it is now */
export interface PlanBandaEscena {
  /** The crew to found; null = the scene founds none, or the campaign already has one */
  crear: BandaEscena | null
  /** The catalog's type of its main refuge; null = no refuge (none written or not in the catalog) */
  tipoRefugio: TipoRefugioDef | null
  /** The goal is created only with milestones */
  conMeta: boolean
  contactosNuevos: ContactoEscena[]
  /** Contacts the crew already has */
  contactosYa: string[]
  /** Contacts that cannot be added: there is no crew and the scene founds none */
  sinBanda: string[]
  /** What the screen does not understand, of the lines and of the catalog */
  dudas: string[]
}

const tieneContacto = (b: BandaEstado, nombre: string) => b.contactos.some((k) => foldText(k.nombre) === foldText(nombre))

const tipoDe = (cat: CatalogoBanda, tipo: string) => {
  const t = foldText(tipo)
  return t ? cat.tiposRefugio.find((x) => foldText(x.id) === t || foldText(x.nombre) === t) ?? null : null
}

export function planEscena(e: EfectosEscena, hoja: HojaEscena): PlanBandaEscena {
  const crear = !hoja.existe && e.banda ? e.banda : null
  const tipoRefugio = crear?.refugio?.tipo ? tipoDe(hoja.catalogo, crear.refugio.tipo) : null
  const dudas = [...(e.banda?.dudas ?? []), ...e.contactos.flatMap((k) => k.dudas.map((d) => `${k.nombre}: ${d}`))]
  if (crear?.refugio?.tipo && !tipoRefugio) dudas.push(`el tipo de refugio «${crear.refugio.tipo}» no está en el catálogo: la banda nace sin refugio`)
  const hayBanda = hoja.existe || !!crear
  return {
    crear,
    tipoRefugio,
    conMeta: !!crear?.meta?.hitos.length,
    contactosNuevos: hayBanda ? e.contactos.filter((k) => !hoja.existe || !tieneContacto(hoja.banda, k.nombre)) : [],
    contactosYa: hoja.existe ? e.contactos.filter((k) => tieneContacto(hoja.banda, k.nombre)).map((k) => k.nombre) : [],
    sinBanda: hayBanda ? [] : e.contactos.map((k) => k.nombre),
    dudas,
  }
}

export const hayQueHacer = (p: PlanBandaEscena) => !!p.crear || p.contactosNuevos.length > 0

/** The one operation that does the plan (null = nothing to do). On a newer sheet of another device it founds nothing twice either */
export function opEscena(p: PlanBandaEscena): OpBanda | null {
  if (!hayQueHacer(p)) return null
  const c = p.crear
  const opsCrear: OpBanda[] = c ? [
    crearBanda({ nombre: c.nombre, concepto: '', tipoOrganizacion: null }),
    ...(c.refugio && p.tipoRefugio
      ? [guardarRefugio({ tipo: p.tipoRefugio.id, nombre: c.refugio.nombre, ubicacion: '', principal: true, estado: 'seguro', notas: '' })]
      : []),
    ...(c.meta && p.conMeta
      ? [guardarMeta({
        titulo: c.meta.titulo, descripcion: '', hitos: c.meta.hitos.map((texto) => ({ texto, perjuicio: '' })), asignadaA: [], perjuicio: '',
        recompensa: null,
      })]
      : []),
  ] : []
  const opsContactos = p.contactosNuevos.map((k) => ({
    nombre: k.nombre,
    op: guardarContacto({ nombre: k.nombre, faccion: null, relacion: k.relacion, papel: k.papel, beneficio: k.beneficio, notas: k.notas }),
  }))
  return (doc, ctx) => {
    let d = doc
    // A crew always has a name: an unnamed sheet is the empty one, which is never there once the crew is born
    if (opsCrear.length && !doc.banda.nombre.trim()) for (const op of opsCrear) d = op(d, ctx)
    for (const k of opsContactos) if (!tieneContacto(d.banda, k.nombre)) d = k.op(d, ctx)
    return d
  }
}

/** What the plan does, in the words of the crew's ledger: one line each, for the screen's note and its log */
export function textosEscena(p: PlanBandaEscena): string[] {
  const c = p.crear
  return [
    ...(c ? [[
      `Nace la banda: ${c.nombre}`,
      c.refugio && p.tipoRefugio ? `refugio ${c.refugio.nombre} (${p.tipoRefugio.nombre})` : '',
      c.meta && p.conMeta ? `meta «${c.meta.titulo}» con ${c.meta.hitos.length} ${c.meta.hitos.length === 1 ? 'hito' : 'hitos'}` : '',
    ].filter(Boolean).join(' · ')] : []),
    ...p.contactosNuevos.map((k) => `Nuevo contacto: ${k.nombre} (${k.relacion})`),
  ]
}

export interface BandaEscenaCtx {
  /** A scene has just been marked as played: does what its `banda:` and `contacto:` lines say (its Markdown) */
  alJugar: (md: string) => void
  /** The sheet as loaded; null while it loads, without access or in a world without a crew */
  hoja: HojaEscena | null
}

export const BandaEscenaContext = createContext<BandaEscenaCtx>({ alJugar: () => {}, hoja: null })

export const useBandaEscena = () => useContext(BandaEscenaContext)
