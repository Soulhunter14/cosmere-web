/**
 * Sheets of the crew's map (docs/banda/propuesta-mapa.md), all the director's: a place (new or edited), the map's image and title, and
 * the import of the places of a generated map.
 */
import { useState, type CSSProperties } from 'react'
import { FileUp, Upload } from 'lucide-react'
import { Button, ErrorMessage, Field, Input, Sheet, Textarea } from '../../components/ui'
import { c, eyebrow, fs, radius } from '../../theme'
import type { LugarMapa, MapaBanda } from './estado'
import { crearLugar, guardarLugar, guardarPlano, importarLugares, leerLugares, type LugaresLeidos } from './mapa'
import type { OpBanda } from './operaciones'
import { textoSuave, useEjecutar } from './etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })

/** A place: its name, what the players will read and the director's note. A new one comes with the point tapped on the map */
export function LugarSheet({ lugar, nuevo, revelado, onClose, aplicar }: {
  /** The place to edit; null with `nuevo` */
  lugar: LugarMapa | null
  nuevo: { x: number; y: number } | null
  revelado: boolean
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [nombre, setNombre] = useState(lugar?.nombre ?? '')
  const [notaPublica, setNotaPublica] = useState(lugar?.notaPublica ?? '')
  const [notaDirector, setNotaDirector] = useState(lugar?.notaDirector ?? '')
  const { error, ejecutar } = useEjecutar(aplicar)
  const x = lugar?.x ?? nuevo?.x ?? 0.5
  const y = lugar?.y ?? nuevo?.y ?? 0.5
  const guardar = () => {
    const datos = { nombre, x, y, notaPublica, notaDirector }
    ejecutar(lugar ? guardarLugar(lugar.id, datos) : crearLugar(datos), onClose)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={lugar ? lugar.nombre : 'Nuevo lugar'}
      description={lugar
        ? (revelado ? 'Los jugadores lo conocen: verán el cambio al momento.' : 'Oculto: los jugadores no lo ven hasta que lo reveles.')
        : 'Queda oculto hasta que lo reveles.'}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={!nombre.trim()} onClick={guardar}>{lugar ? 'Guardar' : 'Añadir el lugar'}</Button>
        </div>
      }
    >
      <div style={stack(14)}>
        <Field label="Nombre">
          <Input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} autoFocus={!lugar} placeholder="El astillero de Hesta" />
        </Field>
        <Field label="Lo que saben los jugadores" hint="Lo leen al tocar el lugar, cuando lo hayas revelado.">
          <Textarea value={notaPublica} onChange={(e) => setNotaPublica(e.target.value)} rows={3} maxLength={1000} />
        </Field>
        <Field label="Nota del director" hint="Solo la ves tú.">
          <Textarea value={notaDirector} onChange={(e) => setNotaDirector(e.target.value)} rows={3} maxLength={2000} />
        </Field>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** The map's image (a path of the app such as /maps/legado/urteau-mesa.webp, or a URL) and its title */
export function PlanoSheet({ mapa, onClose, aplicar }: {
  mapa: MapaBanda
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [imagen, setImagen] = useState(mapa.imagen ?? '')
  const [titulo, setTitulo] = useState(mapa.titulo)
  const [falla, setFalla] = useState(false)
  const { error, ejecutar } = useEjecutar(aplicar)
  const ruta = imagen.trim()

  return (
    <Sheet
      open
      onClose={onClose}
      title="El plano"
      description="La imagen limpia, sin lugares dibujados: los lugares los pone la app encima."
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(guardarPlano(imagen, titulo), onClose)}>{ruta ? 'Guardar' : 'Quitar el plano'}</Button>
        </div>
      }
    >
      <div style={stack(14)}>
        <Field label="Imagen" hint="Ruta de la app (/maps/legado/urteau-mesa.webp) o dirección de una imagen. Vacía, nadie ve el mapa.">
          <Input value={imagen} onChange={(e) => { setImagen(e.target.value); setFalla(false) }} placeholder="/maps/legado/urteau-mesa.webp" />
        </Field>
        <Field label="Título">
          <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} placeholder="Urteau" />
        </Field>
        {ruta && (
          falla
            ? <ErrorMessage message="Esa imagen no se puede cargar: revisa la ruta." />
            : <img src={ruta} alt="" onError={() => setFalla(true)} style={{ width: '100%', borderRadius: radius.sm, border: `1px solid ${c.border}` }} />
        )}
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** The places of a map generated with mapkit: its `<mapa>-lugares.json` */
export function ImportarLugaresSheet({ lugares, onClose, aplicar }: {
  lugares: LugarMapa[]
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [leidos, setLeidos] = useState<LugaresLeidos | null>(null)
  const [archivo, setArchivo] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const { error, ejecutar } = useEjecutar(aplicar)
  const claves = new Set(lugares.map((l) => l.clave).filter(Boolean))
  const nuevos = leidos ? leidos.puntos.filter((p) => !p.clave || !claves.has(p.clave)).length : 0

  const elegir = async (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    setArchivo(f.name)
    try {
      setLeidos(leerLugares(await f.text()))
      setFallo(null)
    } catch (e) {
      setLeidos(null)
      setFallo(e instanceof Error ? e.message : 'No se puede leer.')
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      maxWidth={560}
      title="Importar lugares"
      description="El JSON de lugares que escribe el generador de mapas (scripts/mapas/…/<mapa>-lugares.json). Todos llegan ocultos."
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button icon={<Upload size={15} aria-hidden />} disabled={!leidos} onClick={() => leidos && ejecutar(importarLugares(leidos), onClose)}>
            Importar
          </Button>
        </div>
      }
    >
      <div style={stack(14)}>
        <label className="ui-btn ui-btn--secondary" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '0 14px', borderRadius: radius.md, cursor: 'pointer', fontWeight: 650, fontSize: fs.sm }}>
          <FileUp size={16} aria-hidden /> {archivo ? `Otro archivo (ahora: ${archivo})` : 'Elegir el archivo .json'}
          <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void elegir(e.target.files); e.target.value = '' }} />
        </label>
        {fallo && <ErrorMessage message={fallo} />}
        {error && <ErrorMessage message={error} />}
        {leidos && (
          <div style={{ ...stack(8), padding: '12px 14px', borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }}>
            <span style={{ ...eyebrow, color: c.gold }}>{leidos.titulo || 'Mapa'}</span>
            <p style={{ ...textoSuave, color: c.text }}>
              {leidos.puntos.length} lugares: {nuevos} nuevos{leidos.puntos.length - nuevos ? `, ${leidos.puntos.length - nuevos} ya estaban (se recolocan y conservan su nombre y sus notas)` : ''}.
            </p>
            {leidos.imagen && <p style={{ ...textoSuave, fontSize: fs.xs }}>Plano: {leidos.imagen}</p>}
            <ol style={{ margin: 0, paddingLeft: 22, fontSize: fs.sm, lineHeight: 1.5, maxHeight: 220, overflowY: 'auto' }}>
              {leidos.puntos.map((p, i) => <li key={`${p.clave}-${i}`} value={p.n || undefined}>{p.nombre}</li>)}
            </ol>
          </div>
        )}
      </div>
    </Sheet>
  )
}
