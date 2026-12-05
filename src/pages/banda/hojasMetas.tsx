/**
 * Sheets of the crew's goals (director): create or edit a goal with its named milestones and who carries it, and conclude it by picking the
 * organization upgrade the crew gets («Refugio» puts a free upgrade in one of its refuges). Spec: docs/banda/propuesta-metas.md
 */
import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Badge, Button, ErrorMessage, Field, IconButton, Input, Select, Sheet, Switch, Textarea } from '../../components/ui'
import { isAvailable } from '../../worlds'
import type { CatalogoBanda } from '../../lib/banda/tipos'
import type { Era } from '../../types'
import { c, fs, radius, tone } from '../../theme'
import { nuevoId, type Actor, type BandaEstado, type MetaBanda } from './estado'
import {
  capacidadUsada, concluirMeta, guardarMeta, motivoMejoraNoDisponible, type DatosConclusion, type OpBanda,
} from './operaciones'
import { textoSuave, useEjecutar } from './etiquetas'
import { TextoRegla } from './piezas'

/** Milestones a new goal starts with (the book's goals have three) */
const HITOS_INICIALES = 3
const MAX_HITOS = 6

export function MetaSheet({ meta, banda, actores, onClose, aplicar }: {
  /** null: a new goal */
  meta: MetaBanda | null
  banda: BandaEstado
  /** Who can carry it: the living characters */
  actores: Actor[]
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [titulo, setTitulo] = useState(meta?.titulo ?? '')
  const [descripcion, setDescripcion] = useState(meta?.descripcion ?? '')
  // Every milestone gets its id now, so editing one keeps whether it was met
  const [hitos, setHitos] = useState(() => meta
    ? meta.hitos.map((h) => ({ id: h.id, texto: h.texto, hecho: h.hecho }))
    : Array.from({ length: HITOS_INICIALES }, () => ({ id: nuevoId(), texto: '', hecho: false })))
  const [asignadaA, setAsignadaA] = useState(meta?.asignadaA ?? [])
  const { error, ejecutar } = useEjecutar(aplicar)

  const pjs = actores.filter((a): a is Extract<Actor, { tipo: 'pj' }> => a.tipo === 'pj')
  // Someone who carries it but is no longer among the living characters stays listed
  const candidatos = [
    ...pjs.map((p) => ({ characterId: p.characterId, nombre: p.nombre })),
    ...asignadaA.filter((p) => !pjs.some((x) => x.characterId === p.characterId)),
  ]
  const asignado = (id: number) => asignadaA.some((p) => p.characterId === id)
  const alternar = (p: { characterId: number; nombre: string }) =>
    setAsignadaA((lista) => (lista.some((x) => x.characterId === p.characterId) ? lista.filter((x) => x.characterId !== p.characterId) : [...lista, p]))

  const tope = banda.escala
  const activas = banda.metas.filter((m) => m.estado === 'activa').length
  const guardar = () => ejecutar(guardarMeta({ id: meta?.id, titulo, descripcion, hitos, asignadaA }), onClose)

  return (
    <Sheet
      open
      onClose={onClose}
      title={meta ? `Editar «${meta.titulo}»` : 'Nueva meta de banda'}
      description={meta ? undefined : `Metas activas: ${activas} de ${tope} (escala ${banda.escala}).`}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={!titulo.trim() || !hitos.some((h) => h.texto.trim())}>{meta ? 'Guardar' : 'Crear la meta'}</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Título">
          <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Una nueva banda, un nuevo escondrijo" autoFocus maxLength={80} />
        </Field>
        <Field label="Descripción" hint="Opcional: qué quiere conseguir la banda y por qué.">
          <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} maxLength={400} />
        </Field>

        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          <legend style={{ fontSize: fs.sm, fontWeight: 650, color: c.text, marginBottom: 6 }}>Hitos</legend>
          <p style={{ ...textoSuave, fontSize: fs.xs, marginTop: -4 }}>Se cumplen en cualquier orden. Los vacíos no se guardan.</p>
          {hitos.map((h, i) => (
            <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span aria-hidden style={{ width: 22, textAlign: 'center', fontSize: fs.sm, color: h.hecho ? tone.esmeralda.fg : c.subtle, fontWeight: 650 }}>{i + 1}</span>
              <Input
                aria-label={`Hito ${i + 1}${h.hecho ? ' (cumplido)' : ''}`}
                value={h.texto}
                onChange={(e) => setHitos((l) => l.map((x) => (x.id === h.id ? { ...x, texto: e.target.value } : x)))}
                placeholder={EJEMPLOS[i] ?? 'Otro hito'}
                maxLength={120}
                style={{ flex: 1 }}
              />
              {hitos.length > 1 && (
                <IconButton label={`Quitar el hito ${i + 1}`} onClick={() => setHitos((l) => l.filter((x) => x.id !== h.id))}><X size={18} aria-hidden /></IconButton>
              )}
            </div>
          ))}
          {hitos.length < MAX_HITOS && (
            <div>
              <Button size="sm" variant="ghost" icon={<Plus size={15} aria-hidden />} onClick={() => setHitos((l) => [...l, { id: nuevoId(), texto: '', hecho: false }])}>
                Añadir hito
              </Button>
            </div>
          )}
        </fieldset>

        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          <legend style={{ fontSize: fs.sm, fontWeight: 650, color: c.text, marginBottom: 6 }}>Quién la lleva</legend>
          {candidatos.length === 0 ? (
            <p style={textoSuave}>Aún no hay personajes en la campaña.</p>
          ) : candidatos.map((p) => (
            <label key={p.characterId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontSize: fs.base, color: c.text }}>{p.nombre}</span>
              <Switch checked={asignado(p.characterId)} onChange={() => alternar(p)} label={`${p.nombre} lleva la meta`} />
            </label>
          ))}
        </fieldset>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

const EJEMPLOS = ['Conseguir madera para reparar los daños', 'Encontrar un carpintero', 'Una licencia para navegar por el río']

export function ConcluirMetaSheet({ meta, banda, catalogo, era, onClose, aplicar }: {
  meta: MetaBanda
  banda: BandaEstado
  catalogo: CatalogoBanda
  era: Era | null
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const disponibles = catalogo.mejorasOrganizacion.filter((d) => !motivoMejoraNoDisponible(banda, d, catalogo))
  const [mejora, setMejora] = useState(disponibles[0]?.id ?? 'propia')
  const [nombre, setNombre] = useState('')
  const [detalle, setDetalle] = useState('')
  // «Refugio»: an upgrade in a refuge the crew has, or a new refuge (created afterwards)
  const refugios = banda.refugios.filter((r) => r.estado !== 'perdido')
  const [destino, setDestino] = useState<string>(refugios.find((r) => r.principal)?.id ?? refugios[0]?.id ?? 'nuevo')
  const [mejoraRefugio, setMejoraRefugio] = useState('')
  const [yaHecha, setYaHecha] = useState(false)
  const { error, ejecutar } = useEjecutar(aplicar)

  const def = catalogo.mejorasOrganizacion.find((d) => d.id === mejora)
  const refugio = refugios.find((r) => r.id === destino)
  const capacidad = refugio ? (catalogo.tiposRefugio.find((t) => t.id === refugio.tipo)?.capacidad ?? 0) : 0
  // The refuge upgrades it can still get: the same rule as building one (Movilidad comes with the vehicle)
  const mejorasPosibles = refugio
    ? catalogo.mejorasRefugio.filter((d) => {
      if (!isAvailable(d, era) || d.coste.length === 0) return false
      const hecha = refugio.mejoras.find((m) => m.mejora === d.id)
      return !hecha || (hecha.estado !== 'en-obra' && hecha.nivel < d.coste.length)
    })
    : []
  const mejoraRefugioElegida = mejorasPosibles.some((d) => d.id === mejoraRefugio) ? mejoraRefugio : (mejorasPosibles[0]?.id ?? '')
  const defRefugio = catalogo.mejorasRefugio.find((d) => d.id === mejoraRefugioElegida)
  const enRefugio = def?.aplicacion === 'refugio' && !!refugio && !!mejoraRefugioElegida

  const concluir = () => {
    const datos: DatosConclusion = {
      mejora, detalle, ...(mejora === 'propia' ? { nombre } : {}),
      ...(enRefugio && refugio ? { refugio: { refugioId: refugio.id, mejoraRefugio: mejoraRefugioElegida, yaHecha } } : {}),
    }
    ejecutar(concluirMeta(meta.id, datos), onClose)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Concluir «${meta.titulo}»`}
      description="La recompensa no es para quien la llevaba: la banda gana una mejora de organización."
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={concluir} disabled={mejora === 'propia' && !nombre.trim()}>Concluir la meta</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Mejora de organización">
          <Select value={mejora} onChange={(e) => setMejora(e.target.value)}>
            {catalogo.mejorasOrganizacion.map((d) => {
              const motivo = motivoMejoraNoDisponible(banda, d, catalogo)
              return <option key={d.id} value={d.id} disabled={!!motivo}>{d.nombre}{motivo ? ` (${motivo.replace(/\.$/, '')})` : ''}</option>
            })}
            <option value="propia">Una mejora única (pactada con la mesa)</option>
          </Select>
        </Field>

        {def && (
          <div style={{ padding: 12, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}`, display: 'grid', gap: 8 }}>
            <TextoRegla texto={def.descripcion} origen={def.origen} era={era} conFuente={false} />
            <TextoRegla texto={def.efecto} casero={def.casero} origen={def.origen} cita={def.cita} era={era} />
            {def.vecesMax && def.vecesMax > 1 && (
              <div><Badge tone="cuarzo">Elegida {banda.mejorasOrganizacion.filter((m) => m.mejora === def.id).length} de {def.vecesMax} veces</Badge></div>
            )}
            {def.aplicacion === 'escala' && (
              <p style={{ ...textoSuave, color: c.text }}>La escala pasará de {banda.escala} a {Math.min(catalogo.escalaMaxima, banda.escala + 1)}.</p>
            )}
          </div>
        )}

        {mejora === 'propia' && (
          <Field label="Nombre de la mejora">
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Amigos en el puerto" maxLength={60} />
          </Field>
        )}

        {def?.aplicacion === 'refugio' && (
          <>
            <Field label="¿Dónde?">
              <Select value={destino} onChange={(e) => setDestino(e.target.value)}>
                {refugios.map((r) => <option key={r.id} value={r.id}>Una mejora en {r.nombre}</option>)}
                <option value="nuevo">Un refugio nuevo</option>
              </Select>
            </Field>
            {refugio ? (
              mejorasPosibles.length === 0 ? (
                <p style={{ ...textoSuave, color: tone.topacio.fg }}>{refugio.nombre} no admite más mejoras del catálogo.</p>
              ) : (
                <>
                  <Field label="Mejora del refugio" hint={`Gratis. ${refugio.nombre}: ${capacidadUsada(refugio)}/${capacidad} mejoras.`}>
                    <Select value={mejoraRefugioElegida} onChange={(e) => setMejoraRefugio(e.target.value)}>
                      {mejorasPosibles.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
                    </Select>
                  </Field>
                  {defRefugio && (
                    <TextoRegla texto={defRefugio.efecto} casero={defRefugio.casero} origen={defRefugio.origen} cita={defRefugio.cita} era={era} />
                  )}
                  {defRefugio && defRefugio.semanas > 0 && (
                    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <span style={{ fontSize: fs.base, color: c.text }}>Ya está construida (sin sus {defRefugio.semanas} {defRefugio.semanas === 1 ? 'semana' : 'semanas'} de obra)</span>
                      <Switch checked={yaHecha} onChange={setYaHecha} label="Ya está construida" />
                    </label>
                  )}
                </>
              )
            ) : (
              <p style={textoSuave}>Al concluir, crea el refugio nuevo en la pestaña Refugio.</p>
            )}
          </>
        )}

        <Field
          label="Detalle"
          hint={enRefugio ? 'Opcional; si lo dejas vacío, dirá qué mejora y en qué refugio.' : 'Opcional; qué consigue exactamente la banda.'}
        >
          <Input
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            placeholder={def?.id === 'red-de-transporte' ? 'Barqueros de confianza entre Urteau y Luthadel' : def?.id === 'equipo-avanzado' ? 'Tres viales de duraluminio' : ''}
            maxLength={160}
          />
        </Field>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}
