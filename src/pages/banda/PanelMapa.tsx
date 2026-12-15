/**
 * «Mapa»: the city map of the crew (docs/banda/propuesta-mapa.md). Everyone who sees the crew reads the image and the places the director
 * has revealed, numbered in the order they were revealed. The director also sees the hidden ones (dimmed), adds, moves, edits, reveals
 * and hides them, and imports the places of a generated map. The hidden places live in his private part, which never reaches a player.
 */
import { useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { Crosshair, Eye, EyeOff, FileJson, Map as MapaIcon, MapPin, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, IconButton, Segmented } from '../../components/ui'
import { c, eyebrow, font, fs, radius, shadow } from '../../theme'
import type { BandaEstado, BandaSecretos, LugarMapa } from './estado'
import { guardarLugar, ocultarLugar, quitarLugar, revelarLugar } from './mapa'
import type { OpBanda } from './operaciones'
import { ImportarLugaresSheet, LugarSheet, PlanoSheet } from './hojasMapa'
import { textoSuave, useEjecutar } from './etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })

type Zoom = 1 | 2 | 3

/** A place as the panel shows it: the revealed ones with their number at the table; the hidden ones only for the director */
interface Pin {
  id: string
  nombre: string
  x: number
  y: number
  /** Number at the table (order of revelation); null = hidden */
  numero: number | null
  nota: string
  /** The director's place (null for a player) */
  privado: LugarMapa | null
}

/** Where the next tap on the map goes: a new place, or a place that moves */
type Colocar = { tipo: 'nuevo' } | { tipo: 'mover'; id: string }

export function PanelMapa({ banda, secretos, editable, aplicar }: {
  banda: BandaEstado
  /** The director's private part; null for a player */
  secretos: BandaSecretos | null
  editable: boolean
  aplicar: (op: OpBanda) => void
}) {
  const mapa = banda.mapa
  const [zoom, setZoom] = useState<Zoom>(1)
  const [sel, setSel] = useState<string | null>(null)
  const [colocar, setColocar] = useState<Colocar | null>(null)
  const [hoja, setHoja] = useState<'plano' | 'importar' | null>(null)
  const [editar, setEditar] = useState<{ lugar: LugarMapa | null; nuevo: { x: number; y: number } | null } | null>(null)
  const [quitar, setQuitar] = useState<LugarMapa | null>(null)
  const [sinImagen, setSinImagen] = useState<string | null>(null)
  const { error, ejecutar } = useEjecutar(aplicar)
  const pinesRef = useRef(new Map<string, HTMLButtonElement>())
  const director = !!secretos

  const conocidos = new Map(mapa.lugares.map((l, i) => [l.id, i + 1]))
  const pines: Pin[] = secretos
    ? secretos.mapa.lugares.map((l) => ({
      id: l.id, nombre: l.nombre, x: l.x, y: l.y, numero: conocidos.get(l.id) ?? null, nota: l.notaPublica, privado: l,
    }))
    : mapa.lugares.map((l, i) => ({ id: l.id, nombre: l.nombre, x: l.x, y: l.y, numero: i + 1, nota: l.nota, privado: null }))
  const revelados = pines.filter((p) => p.numero !== null).sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0))
  const ocultos = pines.filter((p) => p.numero === null).sort((a, b) => (a.privado?.n || 999) - (b.privado?.n || 999) || a.nombre.localeCompare(b.nombre))
  const elegido = pines.find((p) => p.id === sel) ?? null

  const seleccionar = (id: string) => {
    setSel(id)
    pinesRef.current.get(id)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }

  const tocarMapa = (e: MouseEvent<HTMLDivElement>) => {
    if (!colocar) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    if (colocar.tipo === 'nuevo') {
      setEditar({ lugar: null, nuevo: { x, y } })
    } else {
      const l = secretos?.mapa.lugares.find((p) => p.id === colocar.id)
      if (l) ejecutar(guardarLugar(l.id, { ...l, x, y }))
    }
    setColocar(null)
  }

  // No image yet: the director sets it (or imports a generated map, which brings it); the players wait
  if (!mapa.imagen) {
    return (
      <div style={stack(14)}>
        <EmptyState
          icon={<MapaIcon size={28} aria-hidden />}
          title={director ? 'La banda aún no tiene mapa' : 'Aún no hay mapa'}
          description={director
            ? 'Importa los lugares de un mapa generado (traen su plano) o elige tú la imagen. Los lugares llegan ocultos y los vas revelando.'
            : 'El director os enseñará aquí el mapa de la ciudad y los lugares que vayáis descubriendo.'}
          action={editable ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button icon={<FileJson size={15} aria-hidden />} onClick={() => setHoja('importar')}>Importar lugares</Button>
              <Button variant="secondary" onClick={() => setHoja('plano')}>Elegir el plano</Button>
            </div>
          ) : undefined}
        />
        {error && <ErrorMessage message={error} />}
        {hoja === 'plano' && <PlanoSheet mapa={mapa} onClose={() => setHoja(null)} aplicar={aplicar} />}
        {hoja === 'importar' && secretos && <ImportarLugaresSheet lugares={secretos.mapa.lugares} onClose={() => setHoja(null)} aplicar={aplicar} />}
      </div>
    )
  }

  return (
    <div style={stack(14)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {mapa.titulo && <h3 style={{ fontFamily: font.title, fontSize: fs.lg, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{mapa.titulo}</h3>}
          <p style={{ ...textoSuave, fontSize: fs.xs }}>
            {director
              ? `${revelados.length} de ${pines.length} lugares revelados`
              : revelados.length ? `${revelados.length} ${revelados.length === 1 ? 'lugar conocido' : 'lugares conocidos'}` : 'Ningún lugar conocido aún'}
          </p>
        </div>
        <Segmented<Zoom>
          ariaLabel="Ampliación del mapa"
          size="sm"
          stretch={false}
          value={zoom}
          onChange={setZoom}
          options={[{ value: 1, label: '1×' }, { value: 2, label: '2×' }, { value: 3, label: '3×' }]}
        />
        {editable && (
          <IconButton label="El plano" size={36} variant="surface" onClick={() => setHoja('plano')}><Settings2 size={16} aria-hidden /></IconButton>
        )}
      </div>

      {editable && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {colocar ? (
            <>
              <span role="status" style={{ ...textoSuave, color: c.text, display: 'inline-flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <Crosshair size={16} aria-hidden style={{ color: c.gold }} />
                {colocar.tipo === 'nuevo' ? 'Toca el mapa donde va el lugar nuevo.' : 'Toca el mapa en su nuevo sitio.'}
              </span>
              <Button size="sm" variant="ghost" icon={<X size={15} aria-hidden />} onClick={() => setColocar(null)}>Cancelar</Button>
            </>
          ) : (
            <>
              <Button size="sm" icon={<Plus size={15} aria-hidden />} onClick={() => { setColocar({ tipo: 'nuevo' }); setSel(null) }}>Añadir un lugar</Button>
              <Button size="sm" variant="secondary" icon={<FileJson size={15} aria-hidden />} onClick={() => setHoja('importar')}>Importar lugares</Button>
            </>
          )}
        </div>
      )}
      {error && <ErrorMessage message={error} />}

      {/* The map: native scroll pans it when it is enlarged; the places keep their size at any zoom */}
      <div
        style={{
          overflow: 'auto', maxHeight: '72vh', borderRadius: radius.md, border: `1px solid ${colocar ? c.gold : c.border}`,
          background: c.s2, boxShadow: shadow[1], WebkitOverflowScrolling: 'touch',
        }}
      >
        <div
          onClick={tocarMapa}
          style={{ position: 'relative', width: `${zoom * 100}%`, cursor: colocar ? 'crosshair' : 'default', lineHeight: 0 }}
        >
          {sinImagen === mapa.imagen ? (
            <div style={{ padding: 24, lineHeight: 1.4 }}><ErrorMessage message="No se puede cargar la imagen del plano." /></div>
          ) : (
            <img
              src={mapa.imagen}
              alt={mapa.titulo ? `Plano de ${mapa.titulo}` : 'Plano'}
              draggable={false}
              onError={() => setSinImagen(mapa.imagen)}
              style={{ width: '100%', display: 'block', userSelect: 'none' }}
            />
          )}
          {pines.map((p) => (
            <PinMapa
              key={p.id}
              pin={p}
              activo={p.id === sel}
              inerte={!!colocar}
              refBoton={(el) => { if (el) pinesRef.current.set(p.id, el); else pinesRef.current.delete(p.id) }}
              onClick={() => setSel((s) => (s === p.id ? null : p.id))}
            />
          ))}
        </div>
      </div>

      {elegido && (
        <FichaLugar
          pin={elegido}
          editable={editable}
          onCerrar={() => setSel(null)}
          onEditar={() => elegido.privado && setEditar({ lugar: elegido.privado, nuevo: null })}
          onMover={() => { setColocar({ tipo: 'mover', id: elegido.id }); setSel(null) }}
          onRevelar={() => ejecutar(revelarLugar(elegido.id))}
          onOcultar={() => ejecutar(ocultarLugar(elegido.id))}
          onQuitar={() => elegido.privado && setQuitar(elegido.privado)}
        />
      )}

      <section style={stack(8)} aria-label="Lugares conocidos">
        <span style={{ ...eyebrow, color: c.gold }}>{director ? 'Revelados' : 'Lugares conocidos'}</span>
        {revelados.length === 0 ? (
          <p style={textoSuave}>{director ? 'Aún no has revelado ningún lugar: toca uno oculto y «Revelar».' : 'El director aún no os ha mostrado ningún lugar.'}</p>
        ) : (
          <ListaLugares pines={revelados} sel={sel} onElegir={seleccionar} />
        )}
      </section>

      {director && ocultos.length > 0 && (
        <section style={stack(8)} aria-label="Lugares ocultos">
          <span style={{ ...eyebrow, color: c.subtle, display: 'inline-flex', alignItems: 'center', gap: 6 }}><EyeOff size={13} aria-hidden /> Ocultos · solo los ves tú</span>
          <ListaLugares pines={ocultos} sel={sel} onElegir={seleccionar} onRevelar={editable ? (id) => ejecutar(revelarLugar(id)) : undefined} />
        </section>
      )}

      {hoja === 'plano' && <PlanoSheet mapa={mapa} onClose={() => setHoja(null)} aplicar={aplicar} />}
      {hoja === 'importar' && secretos && <ImportarLugaresSheet lugares={secretos.mapa.lugares} onClose={() => setHoja(null)} aplicar={aplicar} />}
      {editar && (
        <LugarSheet
          lugar={editar.lugar}
          nuevo={editar.nuevo}
          revelado={!!editar.lugar && conocidos.has(editar.lugar.id)}
          onClose={() => setEditar(null)}
          aplicar={aplicar}
        />
      )}
      <ConfirmDialog
        open={!!quitar}
        title={quitar ? `¿Quitar «${quitar.nombre}» del mapa?` : ''}
        message={quitar && (conocidos.has(quitar.id)
          ? 'Los jugadores lo conocen: dejarán de verlo. Se pierden su nombre y sus notas.'
          : 'Se pierden su nombre y sus notas. Si vino de un JSON, volver a importarlo lo trae de nuevo.')}
        confirmLabel="Quitar"
        onConfirm={() => { if (quitar) ejecutar(quitarLugar(quitar.id)); setQuitar(null); setSel(null) }}
        onCancel={() => setQuitar(null)}
      />
    </div>
  )
}

const TAM_PIN = 30

function PinMapa({ pin, activo, inerte, refBoton, onClick }: {
  pin: Pin
  activo: boolean
  inerte: boolean
  refBoton: (el: HTMLButtonElement | null) => void
  onClick: () => void
}) {
  const oculto = pin.numero === null
  return (
    <button
      ref={refBoton}
      type="button"
      aria-label={oculto ? `${pin.nombre} (oculto)` : `${pin.numero}. ${pin.nombre}`}
      aria-pressed={activo}
      title={pin.nombre}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      style={{
        position: 'absolute', left: `${pin.x * 100}%`, top: `${pin.y * 100}%`, transform: 'translate(-50%, -50%)',
        width: TAM_PIN, height: TAM_PIN, borderRadius: radius.full, padding: 0, lineHeight: 1,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: font.ui, fontWeight: 750, fontSize: fs.sm,
        background: oculto ? c.s3 : c.gold,
        color: oculto ? c.muted : c.navy,
        border: oculto ? `2px dashed ${c.goldOrnament}` : `2px solid ${c.navy}`,
        opacity: oculto && !activo ? 0.72 : 1,
        boxShadow: activo ? `0 0 0 3px ${c.bg}, 0 0 0 6px ${c.gold}` : shadow[2],
        cursor: 'pointer',
        pointerEvents: inerte ? 'none' : 'auto',
        zIndex: activo ? 2 : 1,
      }}
    >
      {oculto ? <EyeOff size={14} aria-hidden /> : pin.numero}
    </button>
  )
}

function ListaLugares({ pines, sel, onElegir, onRevelar }: {
  pines: Pin[]
  sel: string | null
  onElegir: (id: string) => void
  onRevelar?: (id: string) => void
}) {
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, ...stack(6) }}>
      {pines.map((p) => (
        <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => onElegir(p.id)}
            aria-current={p.id === sel || undefined}
            style={{
              flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', padding: '8px 10px', minHeight: 44,
              borderRadius: radius.sm, border: `1px solid ${p.id === sel ? c.gold : c.border}`, background: c.s1, color: c.text, cursor: 'pointer',
            }}
          >
            <span
              aria-hidden
              style={{
                flex: 'none', width: 26, height: 26, borderRadius: radius.full, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontSize: fs.xs, fontWeight: 750, background: p.numero === null ? c.s3 : c.gold, color: p.numero === null ? c.muted : c.navy,
              }}
            >
              {p.numero ?? <EyeOff size={12} />}
            </span>
            <span style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: fs.md }}>{p.nombre}</span>
            {p.numero === null && !!p.privado?.n && <span style={{ ...textoSuave, fontSize: fs.xs }}>n.º {p.privado.n}</span>}
          </button>
          {onRevelar && (
            <IconButton label={`Revelar ${p.nombre}`} size={40} variant="surface" onClick={() => onRevelar(p.id)}><Eye size={16} aria-hidden /></IconButton>
          )}
        </li>
      ))}
    </ul>
  )
}

/** The place tapped: what the players know of it and, for the director, his note and its actions */
function FichaLugar({ pin, editable, onCerrar, onEditar, onMover, onRevelar, onOcultar, onQuitar }: {
  pin: Pin
  editable: boolean
  onCerrar: () => void
  onEditar: () => void
  onMover: () => void
  onRevelar: () => void
  onOcultar: () => void
  onQuitar: () => void
}) {
  const oculto = pin.numero === null
  return (
    <article
      aria-label={pin.nombre}
      style={{ ...stack(8), padding: '12px 14px', borderRadius: radius.md, background: c.s1, border: `1px solid ${c.goldOrnament}` }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <MapPin size={18} aria-hidden style={{ color: c.gold, marginTop: 3, flex: 'none' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ ...eyebrow, display: 'block', color: oculto ? c.subtle : c.gold }}>
            {oculto ? 'Oculto · los jugadores no lo ven' : `Lugar ${pin.numero}`}
          </span>
          <strong style={{ fontFamily: font.display, fontSize: fs.lg }}>{pin.nombre}</strong>
        </div>
        <IconButton label="Cerrar" size={36} onClick={onCerrar}><X size={16} aria-hidden /></IconButton>
      </div>
      {pin.nota
        ? <p style={{ fontFamily: font.display, fontSize: fs.md, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{pin.nota}</p>
        : !pin.privado && <p style={textoSuave}>Sin más datos.</p>}
      {pin.privado?.notaDirector && (
        <p style={{ ...textoSuave, whiteSpace: 'pre-wrap', padding: '8px 10px', borderRadius: radius.sm, background: c.s2 }}>
          <EyeOff size={13} aria-hidden style={{ verticalAlign: '-2px', marginRight: 6 }} />{pin.privado.notaDirector}
        </p>
      )}
      {editable && pin.privado && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', borderTop: `1px solid ${c.border}`, paddingTop: 10 }}>
          {oculto
            ? <Button size="sm" icon={<Eye size={15} aria-hidden />} onClick={onRevelar}>Revelar a los jugadores</Button>
            : <Button size="sm" variant="secondary" icon={<EyeOff size={15} aria-hidden />} onClick={onOcultar}>Ocultar</Button>}
          <Button size="sm" variant="ghost" icon={<Pencil size={15} aria-hidden />} onClick={onEditar}>Editar</Button>
          <Button size="sm" variant="ghost" icon={<Crosshair size={15} aria-hidden />} onClick={onMover}>Mover</Button>
          <span style={{ flex: 1 }} />
          <IconButton label={`Quitar ${pin.nombre} del mapa`} size={36} onClick={onQuitar}><Trash2 size={16} aria-hidden /></IconButton>
        </div>
      )}
    </article>
  )
}
