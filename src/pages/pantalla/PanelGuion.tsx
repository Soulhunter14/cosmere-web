import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Archive, ArrowDown, ArrowUp, BookMarked, BookOpen, Check, ChevronLeft, ChevronRight, ClipboardCopy, Dices, Download, FileUp, GitFork, Info, Lightbulb, ListPlus, Pencil, Pin, Plus,
  ScrollText, Signpost, SkipForward, Square, Swords, Trash2, TrendingUp, Upload, UserPlus, UserRound, Users, X, type LucideIcon,
} from 'lucide-react'
import { charactersApi } from '../../api/characters'
import { diaryApi } from '../../api/diary'
import { useCampaignStore, useEra, useWorldConfig, useWorldData } from '../../store/campaignStore'
import { Button, ConfirmDialog, Disclosure, EmptyState, Field, IconButton, Input, Segmented, Sheet, Stepper, Textarea } from '../../components/ui'
import { c, eyebrow, font, fs, numeral, pill, radius, shadow, tone, type Tone } from '../../theme'
import type { HeroicPath } from '../../data/heroicPaths'
import type { Character } from '../../types'
import type { WorldConfig } from '../../worlds/types'
import { guardarPreferencia, leerPreferencia, useCatalogo, usePaneles, usePantalla } from './contexto'
import {
  MAX_ENCUENTROS, anotar, cambiarDeEscena, cerrarEscena, claveContador, claveEscenaPropia, claveResultado, encuentroEnPantalla, esOmitida, nuevoId, numeroSiguiente,
  quitarEscena, type EscenaPropia, type PantallaEstado, type ProgresoEmpeno, type ResultadoPrueba,
} from './estado'
import {
  FORMATO_GUION, PLANTILLA_ESCENA, cuentaEmpeno, detallesEscena, dividirGuion, escribirGuion, estadoEmpeno, etiquetaPrueba, fusionarGuion,
  leerEscena, leerPrueba, mdEscenaRapida, posicionTras, resumen, tituloDe, yaEnSesion,
  type Bloque, type ClaseSeccion, type Empeno, type EscenaGuion, type ModoImportar, type Seccion,
} from './guion'
import { buscarAdversario, eraNumero } from './adversarios'
import { abrirEncuentro, anadirAdversario, anadirEnemigos, asegurarEncuentro, destinoAnadir } from './encuentro'
import { HojaFichaAdversario } from './FichaAdversario'
import { copiarTexto, descargarTexto, promptSiguienteGuion, type EscenaJugada } from './exportar'
import { ESCENA_META } from './meta'
import { Apartado, CabeceraEscena, Conmutador, EnLinea, Galeria, LeerEnVozAlta, NavegadorEscenas, TecladoNumerico, Tesela } from './piezas'
import { ALTO_MIN_ESCENA, BAJO_LA_BARRA, irAEscena } from './escenas'
import { devolverAReserva, escenasDeMision, meterEnReserva, misionEnSesion, type MisionEnSesion } from './reserva'
import { HojaReserva, textoBotonReserva, useMisionesActivas } from './PanelReserva'
import { MisionesEscena } from './MisionesEscena'
import { EventosEscena } from './EventosEscena'
import { BandaDeEscena } from './BandaDeEscena'
import { useBandaEscena } from './bandaEscena'
import { DecisionGuion } from './DecisionGuion'
import { DialogoTerminarSesion } from './SesionCreacion'
import { useAccionesSesionCreacion } from './sesionCreacionAcciones'
import { esSesionDeCreacion, useCreacionPantalla } from './creacionPantalla'
import { vivos } from '../../lib/personajes'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
const tarjeta: CSSProperties = { padding: 14, borderRadius: radius.lg, background: c.s1, border: `1px solid ${c.border}`, boxShadow: shadow[1] }
const fila = (t: Tone): CSSProperties => ({ padding: '10px 12px', borderRadius: radius.md, background: t.bg, border: `1px solid ${t.border}` })

/** Look of the sections the screen gives a behaviour to */
const SECCION_META: Record<ClaseSeccion, { tone: Tone; icon: LucideIcon }> = {
  pruebas: { tone: tone.zafiro, icon: Dices },
  pnj: { tone: tone.esmeralda, icon: Users },
  pj: { tone: tone.gold, icon: UserRound },
  caminos: { tone: tone.topacio, icon: GitFork },
  decision: { tone: tone.topacio, icon: Signpost },
  reglas: { tone: tone.rubi, icon: Swords },
  avances: { tone: tone.esmeralda, icon: TrendingUp },
  otra: { tone: tone.cuarzo, icon: Info },
}

/** The first bold text of an item («**Axies** (él): …» → «Axies»), or its text up to the colon */
const nombreDeItem = (item: string) => /\*\*([^*]+)\*\*/.exec(item)?.[1].trim() ?? item.split(':')[0].trim()

/** The catalog stat block an NPC item points to: «(él · ficha: Bandido)», or its own name («**Kaiana**») */
const fichaDeItem = (item: string) => /ficha:\s*([^)·;,]+)/i.exec(item)?.[1].trim() ?? nombreDeItem(item)

// ── Panel ────────────────────────────────────────────────────────────────────

/**
 * «Sesión»: the scenes prepared for the next sessions (the skeleton), in order and grouped, each written in Markdown (`guion.ts`).
 * Scenes come from an imported draft, from the book («Añadir a la sesión») or are added in situ during the game.
 * The director plays it from here: reads aloud, shows images, marks tests, endeavours, counters and progress, prepares the
 * fights, and goes on to the next scene. Scripts are imported (drafted with AI) and the prompt for the next one is exported.
 */
/** The director hides the played scenes of the session (the index and the neighbours skip them); remembered on the device */
const PREF_OCULTAR_JUGADAS = 'cosmere-pantalla-ocultar-jugadas'
const esBool = (v: unknown): v is boolean => typeof v === 'boolean'

export function PanelGuion({
  seleccion, onElegir, escala, onEscala, onLibro,
}: {
  seleccion: string | null
  onElegir: (id: string) => void
  escala: number
  onEscala: (v: number) => void
  /** Opens the book to add scenes from it; absent when the world has no book */
  onLibro?: () => void
}) {
  const { estado } = usePantalla()
  const activas = useMisionesActivas()
  /** An existing scene, or 'markdown' for a new one written as Markdown */
  const [editando, setEditando] = useState<EscenaPropia | 'markdown' | null>(null)
  const [rapida, setRapida] = useState(false)
  const [borrando, setBorrando] = useState<EscenaPropia | null>(null)
  /** «Importar» open, and where it starts: the session, or the reserve when opened from «Reserva» */
  const [importando, setImportando] = useState<'sesion' | 'reserva' | null>(null)
  const [enReserva, setEnReserva] = useState(false)
  const [ocultarJugadas, setOcultarJugadas] = useState(() => leerPreferencia(PREF_OCULTAR_JUGADAS, true, esBool))
  const cambiarOcultar = (v: boolean) => {
    setOcultarJugadas(v)
    guardarPreferencia(PREF_OCULTAR_JUGADAS, v)
  }
  const lista = estado.escenasPropias
  const ref = estado.escenaActual
  const jugada = (e: EscenaPropia) => !!estado.marcas[claveEscenaPropia(e.id)]
  const sel = lista.find((e) => e.id === seleccion)
    ?? lista.find((e) => ref?.origen === 'propia' && e.id === ref.escenaId)
    ?? (ocultarJugadas ? lista.find((e) => !jugada(e)) : undefined)
    ?? lista[0] ?? null
  // The scenes on offer: without the played ones while the director hides them (the one on screen always stays)
  const visibles = ocultarJugadas ? lista.filter((e) => !jugada(e) || e.id === sel?.id) : lista
  const ocultas = lista.length - visibles.length
  const actualId = ref?.origen === 'propia' && lista.some((e) => e.id === ref.escenaId) ? ref.escenaId : null

  return (
    <div style={stack(16)}>
      <BarraGuion
        onNueva={() => setRapida(true)}
        onImportar={() => setImportando('sesion')}
        onLibro={onLibro}
        onReserva={() => setEnReserva(true)}
        irAActual={actualId ? { oculto: sel?.id === actualId, onClick: () => onElegir(actualId) } : undefined}
      />

      {lista.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={22} aria-hidden />}
          title={estado.sesion ? 'Esta sesión no tiene escenas' : 'La próxima sesión no tiene escenas'}
          description={
            'Importa el borrador de la sesión (un .md hecho con IA desde el libro y vuestra historia), añade escenas desde «Libro» o crea una ' +
            'en el momento.' +
            (estado.historial[0]?.escenas.length ? ' Las escenas jugadas en las sesiones anteriores están en Bitácora.' : '')
          }
          action={
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button icon={<Upload size={16} aria-hidden />} onClick={() => setImportando('sesion')}>Importar</Button>
              {onLibro && <Button variant="secondary" icon={<BookOpen size={16} aria-hidden />} onClick={onLibro}>Del libro</Button>}
              <Button variant="secondary" icon={<Archive size={16} aria-hidden />} onClick={() => setEnReserva(true)}>
                {textoBotonReserva(estado.reserva.length, activas.length)}
              </Button>
              <Button variant="secondary" icon={<Plus size={16} aria-hidden />} onClick={() => setRapida(true)}>Nueva escena</Button>
            </div>
          }
        />
      ) : (
        <>
          <IndiceGuion seleccion={sel?.id ?? null} onElegir={onElegir} escenas={visibles} filtro={{ activo: ocultarJugadas, ocultas, onCambiar: cambiarOcultar }} />
          {sel && (
            <DetalleGuion
              esc={sel}
              escala={escala}
              onEscala={onEscala}
              onElegir={onElegir}
              onEditar={() => setEditando(sel)}
              onBorrar={() => setBorrando(sel)}
              vecinas={visibles}
            />
          )}
        </>
      )}

      {editando && (
        <HojaEditarEscena escena={editando === 'markdown' ? null : editando} onClose={() => setEditando(null)} onGuardada={onElegir} />
      )}
      {rapida && (
        <HojaEscenaRapida
          onClose={() => setRapida(false)}
          onCreada={onElegir}
          onMarkdown={() => { setRapida(false); setEditando('markdown') }}
        />
      )}
      {importando && (
        <HojaImportar
          destinoInicial={importando}
          onClose={() => setImportando(null)}
          // Back to the reserve after importing into it, so the new missions are on screen
          onHecho={(id) => (id ? onElegir(id) : setEnReserva(true))}
        />
      )}
      {enReserva && (
        <HojaReserva
          onClose={() => setEnReserva(false)}
          onImportar={() => { setEnReserva(false); setImportando('reserva') }}
          onVer={(id) => { setEnReserva(false); onElegir(id) }}
          vista={(esc) => <DetalleEscenaLibro esc={esc} escala={escala} onEscala={onEscala} />}
        />
      )}
      <BorrarEscena escena={borrando} onCerrar={() => setBorrando(null)} />
    </div>
  )
}

function BorrarEscena({ escena, onCerrar }: { escena: EscenaPropia | null; onCerrar: () => void }) {
  const { actualizar } = usePantalla()
  return (
    <ConfirmDialog
      open={!!escena}
      title={`¿Eliminar «${escena ? tituloDe(escena) : ''}»?`}
      message="Se borra la escena de la sesión con sus pruebas marcadas, contadores y empeño (lo que decidieron los personajes se queda en el registro). Esta acción no se puede deshacer."
      onConfirm={() => {
        if (escena) actualizar((b) => quitarEscena(b, escena.id))
        onCerrar()
      }}
      onCancel={onCerrar}
    />
  )
}

// ── Toolbar: title, import, export, prompt for the next draft ────────────────

/** One line per PJ for the prompt: ancestry, level, paths, purpose, obstacle and active goals with their milestones */
function describirPj(p: Character, cfg: WorldConfig, heroicos: HeroicPath[]): string {
  const heroico = heroicos.find((h) => h.id === p.caminoHeroico)?.name ?? p.caminoHeroico
  const ci = cfg.caminoInvestido
  const valorInvestido = ci ? (ci.field === 'caminoRadiante' ? p.caminoRadiante : p.caminoMetal) : ''
  const investido = ci?.caminos.find((x) => x.id === valorInvestido)?.nombre ?? valorInvestido
  const caminos = [heroico, investido].filter(Boolean).join(' y ')
  const metas = (p.metas ?? []).filter((m) => m.estado === 'activa').map((m) => `${m.titulo.trim()} (${m.hitos}/3 hitos)`)
  return [
    `${p.name} (${p.ascendencia || 'sin ascendencia'}, nivel ${p.level}${caminos ? `, ${caminos}` : ''})`,
    p.proposito && `Propósito: ${p.proposito}`,
    p.obstaculo && `Obstáculo: ${p.obstaculo}`,
    metas.length > 0 && `Metas: ${metas.join(', ')}`,
  ].filter(Boolean).join('. ')
}

/**
 * How the scenes went (played, tests, endeavour, counters), for the prompt of the next draft: those of the session; with none
 * open, first the ones the last closed session took with it
 */
function escenasParaPrompt(estado: PantallaEstado): EscenaJugada[] {
  const ref = estado.escenaActual
  const archivadas = estado.sesion ? [] : (estado.historial[0]?.escenas ?? [])
  return [
    ...archivadas.map((e): EscenaJugada => ({ grupo: e.grupo, titulo: e.titulo, estado: e.omitida ? 'omitida' : 'jugada', detalles: e.detalles })),
    ...estado.escenasPropias.map((esc): EscenaJugada => {
      const e = leerEscena(esc.md)
      const actual = ref?.origen === 'propia' && ref.escenaId === esc.id
      return {
        grupo: e.grupo,
        titulo: e.titulo,
        estado: actual ? 'actual' : estado.marcas[claveEscenaPropia(esc.id)] ? (esOmitida(estado, esc.id) ? 'omitida' : 'jugada') : 'pendiente',
        detalles: detallesEscena(estado, esc),
      }
    }),
  ]
}

function BarraGuion({ onNueva, onImportar, onLibro, onReserva, irAActual }: {
  onNueva: () => void
  onImportar: () => void
  onLibro?: () => void
  /** Opens the reserve of side missions */
  onReserva: () => void
  /** Back to the current scene; while it is the one on screen the button keeps its place, so the row does not move */
  irAActual?: { oculto: boolean; onClick: () => void }
}) {
  const { cId, estado, ultimoDiario } = usePantalla()
  const activas = useMisionesActivas()
  const { creacion } = useCreacionPantalla(cId)
  const cfg = useWorldConfig()
  const campana = useCampaignStore((s) => s.currentCampaign)
  // The next script is written for the living
  const { data: personajes = [] } = useQuery({ queryKey: ['characters', cId], queryFn: () => charactersApi.getAll(cId), select: vivos })
  const { data: diario } = useQuery({ queryKey: ['diary', cId], queryFn: () => diaryApi.getAll(cId) })
  const { data: datosMundo } = useWorldData()
  const [aviso, setAviso] = useState<string | null>(null)
  const lista = estado.escenasPropias
  const jugadas = lista.filter((e) => estado.marcas[claveEscenaPropia(e.id)]).length
  const titulo = estado.guionTitulo || 'Sesión preparada'
  const archivo = `${(estado.guionTitulo || 'Sesión').replace(/[\\/:*?"<>|]/g, '')}.md`
  /** The scenes belong to the open session, or to the next one while none is open; the creation session says so by its name */
  const deQueSesion = estado.sesion
    ? esSesionDeCreacion(estado.sesion.id, creacion) ? 'Sesión de creación · en curso' : `Sesión ${estado.sesion.numero ?? '¿?'} · en curso`
    : creacion?.sesion.estado === 'preparando' && !creacion.iniciada
      ? 'Sesión de creación · sin empezar'
      : `Sesión ${numeroSiguiente(estado, ultimoDiario)} · sin empezar`

  const copiarGuion = async () => {
    const ok = await copiarTexto(escribirGuion(estado.guionTitulo, lista))
    setAviso(ok ? 'Sesión copiada en Markdown.' : 'No se pudo copiar. Descárgala en su lugar.')
  }

  const copiarPrompt = async () => {
    const ultima = diario?.length ? diario.reduce((a, b) => (b.number > a.number ? b : a)) : null
    const texto = promptSiguienteGuion({
      campana: campana?.name ?? 'Campaña',
      mundo: cfg.nombre,
      pjs: personajes.map((p) => describirPj(p, cfg, datosMundo?.caminosHeroicos ?? [])),
      cronica: ultima ? { numero: ultima.number, titulo: ultima.title, texto: ultima.body } : null,
      guionTitulo: estado.guionTitulo,
      escenas: escenasParaPrompt(estado),
      notas: estado.sesion?.eventos ?? estado.historial[0]?.eventos ?? [],
      formato: FORMATO_GUION,
    })
    const ok = await copiarTexto(texto)
    setAviso(ok
      ? 'Prompt copiado: pégalo en tu IA (mejor con el libro a mano) e importa aquí lo que te devuelva.'
      : 'No se pudo copiar el prompt.')
  }

  return (
    <header style={{ ...stack(10), paddingBottom: 12, borderBottom: '1px solid var(--gold-rule)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <p style={{ ...eyebrow, color: tone.gold.fg }}>{deQueSesion}</p>
          <h2 style={{ fontFamily: font.display, fontSize: fs.xl, fontWeight: 600, lineHeight: 1.2, color: c.text }}>{titulo}</h2>
          {lista.length > 0 && (
            <p style={{ fontSize: fs.sm, color: c.muted, marginTop: 2 }}>
              {lista.length} escena{lista.length === 1 ? '' : 's'} · {jugadas} jugada{jugadas === 1 ? '' : 's'}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {irAActual && (
            <Button
              size="sm"
              variant="gold"
              icon={<Pin size={14} aria-hidden />}
              onClick={irAActual.onClick}
              aria-label="Ir a la escena actual"
              aria-hidden={irAActual.oculto || undefined}
              tabIndex={irAActual.oculto ? -1 : undefined}
              style={{ visibility: irAActual.oculto ? 'hidden' : undefined }}
            >
              <span className="hide-mobile">Ir a la escena actual</span>
            </Button>
          )}
          <Button size="sm" variant="secondary" icon={<Upload size={15} aria-hidden />} onClick={onImportar}>Importar</Button>
          {onLibro && <Button size="sm" variant="secondary" icon={<BookOpen size={15} aria-hidden />} onClick={onLibro}>Del libro</Button>}
          <Button size="sm" variant="secondary" icon={<Archive size={15} aria-hidden />} onClick={onReserva} aria-label={`Reserva de misiones, ${estado.reserva.length} escena${estado.reserva.length === 1 ? '' : 's'}${activas.length > 0 ? `, ${activas.length} activa${activas.length === 1 ? '' : 's'}` : ''}`}>
            {textoBotonReserva(estado.reserva.length, activas.length)}
          </Button>
          <Button size="sm" variant="secondary" icon={<Plus size={15} aria-hidden />} onClick={onNueva}>Nueva escena</Button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button size="sm" variant="gold" icon={<Lightbulb size={15} aria-hidden />} onClick={copiarPrompt}>Prompt de la siguiente sesión</Button>
        {lista.length > 0 && (
          <>
            <Button size="sm" variant="ghost" icon={<ClipboardCopy size={15} aria-hidden />} onClick={copiarGuion}>Copiar sesión</Button>
            <Button size="sm" variant="ghost" icon={<Download size={15} aria-hidden />} onClick={() => descargarTexto(archivo, escribirGuion(estado.guionTitulo, lista))}>
              Descargar .md
            </Button>
          </>
        )}
      </div>
      <p role="status" className={aviso ? undefined : 'sr-only'} style={{ fontSize: fs.sm, color: c.muted }}>{aviso}</p>
    </header>
  )
}

// ── Index: the scenes by group, with what has been played ────────────────────

function IndiceGuion({ seleccion, onElegir, escenas, filtro }: {
  seleccion: string | null
  onElegir: (id: string) => void
  /** The scenes on offer (the played ones left out while the director hides them) */
  escenas: EscenaPropia[]
  filtro: { activo: boolean; ocultas: number; onCambiar: (v: boolean) => void }
}) {
  const { estado } = usePantalla()
  const ref = estado.escenaActual
  const total = estado.escenasPropias.length
  const jugadasTotal = estado.escenasPropias.filter((e) => !!estado.marcas[claveEscenaPropia(e.id)]).length
  return (
    <NavegadorEscenas
      titulo={estado.guionTitulo || 'Sesión preparada'}
      ancla="escena-guion"
      seleccion={seleccion}
      onElegir={onElegir}
      filtro={filtro}
      progresoTotal={{ jugadas: jugadasTotal, total }}
      escenas={escenas.map((esc) => {
        const e = leerEscena(esc.md)
        return {
          id: esc.id, titulo: e.titulo, tipo: e.tipo, grupo: e.grupo,
          jugada: !!estado.marcas[claveEscenaPropia(esc.id)],
          omitida: esOmitida(estado, esc.id),
          actual: ref?.origen === 'propia' && ref.escenaId === esc.id,
        }
      })}
    />
  )
}

// ── One scene ────────────────────────────────────────────────────────────────

/** A scene title in quotes, unless it already has some («Los Hijos de la Ceniza: «La célula»») */
const entreComillas = (t: string) => (t.includes('«') ? t : `«${t}»`)
const listaTitulos = (titulos: string[]) => titulos.map(entreComillas).join(', ')

/** Confirmation of «Devolver a la reserva»: which scenes go back, in order, and whether they join some already there */
function MensajeDevolver({ mision: m }: { mision: MisionEnSesion }) {
  const { estado } = usePantalla()
  const n = m.escenas.length
  if (!m.grupo || n === 1) {
    return <>Sale de la sesión y vuelve a la reserva{m.grupo ? ` como la misión «${m.grupo}»` : ''}, para añadirla cuando haga falta.</>
  }
  const enReserva = escenasDeMision(estado.reserva, m.grupo).length
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'left' }}>
      <p>Vuelven sus {n} escenas, en este orden:</p>
      <ol style={{ margin: 0, paddingLeft: 22, listStyle: 'decimal', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {m.escenas.map((x) => <li key={x.id}>{leerEscena(x.md).titulo}</li>)}
      </ol>
      <p>
        Salen de la sesión y quedan juntas en la reserva como una sola misión, para añadirla cuando haga falta.
        {enReserva > 0 && ` Se juntan con ${enReserva === 1 ? 'la escena' : `las ${enReserva} escenas`} de esa misión que ya ${enReserva === 1 ? 'estaba' : 'estaban'} en la reserva.`}
      </p>
    </div>
  )
}

/** Why a mission of the session cannot go back to the reserve, scene by scene */
function MotivosNoDevolver({ mision: m }: { mision: MisionEnSesion }) {
  const b = m.bloqueo
  if (!b) return null
  const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)
  const motivos = [
    b.jugadas.length > 0 && `${plural(b.jugadas.length, 'Ya está jugada', 'Ya están jugadas')}: ${listaTitulos(b.jugadas)}.`,
    b.omitidas.length > 0 && `${plural(b.omitidas.length, 'Está omitida', 'Están omitidas')}: ${listaTitulos(b.omitidas)}.`,
    b.conMarcas.length > 0 && `${plural(b.conMarcas.length, 'Tiene', 'Tienen')} pruebas, contadores o empeño marcados: ${listaTitulos(b.conMarcas)}.`,
    b.actual && `${entreComillas(b.actual)} es la escena actual.`,
  ].filter((x): x is string => !!x)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'left' }}>
      <p>{m.grupo ? 'Solo vuelve a la reserva una misión que no se ha empezado, y en esta:' : 'Solo vuelve a la reserva una escena que no se ha empezado, y en esta:'}</p>
      <ul style={{ margin: 0, paddingLeft: 18, listStyle: 'disc', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {motivos.map((t) => <li key={t}>{t}</li>)}
      </ul>
      <p>Quita esas marcas (o la escena actual) y vuelve a intentarlo.</p>
    </div>
  )
}

function DetalleGuion({
  esc, escala, onEscala, onElegir, onEditar, onBorrar, vecinas,
}: {
  esc: EscenaPropia
  escala: number
  onEscala: (v: number) => void
  onElegir: (id: string) => void
  onEditar: () => void
  onBorrar: () => void
  /** The scenes «Anterior», «Siguiente» and «Jugada · pasar a…» move through (without the played ones while they are hidden) */
  vecinas: EscenaPropia[]
}) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const bandaEscena = useBandaEscena()
  const { irA } = usePaneles()
  // With every scene played, the session ends from here (the creation session included)
  const acc = useAccionesSesionCreacion()
  const [terminando, setTerminando] = useState(false)
  const [devolviendo, setDevolviendo] = useState(false)
  const todasJugadas = estado.escenasPropias.length > 0 && estado.escenasPropias.every((x) => !!estado.marcas[claveEscenaPropia(x.id)])
  // Playing the last scene from the header leaves the reader at the top: the view goes down to «Fin de la sesión» and the focus with it
  const finRef = useRef<HTMLElement>(null)
  const enfocarFin = useRef(false)
  useEffect(() => {
    if (!enfocarFin.current || !finRef.current) return
    enfocarFin.current = false
    finRef.current.focus({ preventScroll: true })
    finRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
  const e = leerEscena(esc.md)
  const lista = vecinas
  const i = lista.findIndex((x) => x.id === esc.id)
  const anterior = lista[i - 1] ?? null
  const siguiente = lista[i + 1] ?? null
  const clave = claveEscenaPropia(esc.id)
  const jugada = !!estado.marcas[clave]
  const omitida = jugada && esOmitida(estado, esc.id)
  /** The mission this scene belongs to in the session: «Devolver a la reserva» sends it back whole */
  const mision = misionEnSesion(estado, esc.id)
  const actual = estado.escenaActual?.origen === 'propia' && estado.escenaActual.escenaId === esc.id
  /** To a neighbouring scene from the bottom of this one: the new scene is read from its top */
  const ir = (id: string) => irAEscena('escena-guion', () => onElegir(id), true)

  const fijarActual = (b: PantallaEstado, x: EscenaPropia) => {
    cambiarDeEscena(b, { origen: 'propia', capituloId: null, escenaId: x.id })
    anotar(b, { tipo: 'escena', etiqueta: 'Escena', texto: tituloDe(x) }, ultimoDiario)
  }
  /** The table moves on: this scene is played (or skipped, with `omitir`) and the next one becomes the current one */
  const pasarALaSiguiente = (omitir = false) => {
    // Played (not skipped) for the first time: the crew and contacts it writes go to La banda
    if (!omitir && !jugada) bandaEscena.alJugar(esc.md)
    actualizar((b) => {
      if (!b.marcas[clave]) {
        cerrarEscena(b, esc.id, true, omitir)
        anotar(b, { tipo: 'avance', etiqueta: omitir ? 'Escena omitida' : 'Escena jugada', texto: e.titulo }, ultimoDiario)
      }
      if (siguiente) fijarActual(b, siguiente)
      else cambiarDeEscena(b, null)
    })
    if (siguiente) ir(siguiente.id)
    else enfocarFin.current = true
  }
  const mover = (d: -1 | 1) =>
    actualizar((b) => {
      const a = b.escenasPropias
      const j = a.findIndex((x) => x.id === esc.id)
      const k = j + d
      if (j < 0 || k < 0 || k >= a.length) return
      ;[a[j], a[k]] = [a[k], a[j]]
    })

  return (
    <article id="escena-guion" style={{ ...tarjeta, ...stack(18), padding: 18, scrollMarginTop: BAJO_LA_BARRA, minHeight: ALTO_MIN_ESCENA }}>
      <CabeceraEscena
        titulo={e.titulo}
        tipo={e.tipo}
        kicker={e.grupo || undefined}
        destacado={esCombate(e) ? <AlEncuentro esc={esc} e={e} /> : undefined}
        actual={actual}
        jugada={jugada}
        omitida={omitida}
        escala={escala}
        onEscala={onEscala}
        onActual={() => actualizar((b) => {
          if (actual) { b.escenaActual = null; return }
          fijarActual(b, esc)
        })}
        onJugada={() => {
          // Marking it played moves the table on to the next scene; unmarking (played or skipped) only takes the marks off
          if (jugada) actualizar((b) => cerrarEscena(b, esc.id, false))
          else pasarALaSiguiente()
        }}
        acciones={
          <>
            <IconButton label={`Editar ${e.titulo}`} variant="surface" size={36} onClick={onEditar}><Pencil size={15} aria-hidden /></IconButton>
            <IconButton label="Subir en la sesión" variant="surface" size={36} disabled={!anterior} onClick={() => mover(-1)}><ArrowUp size={15} aria-hidden /></IconButton>
            <IconButton label="Bajar en la sesión" variant="surface" size={36} disabled={!siguiente} onClick={() => mover(1)}><ArrowDown size={15} aria-hidden /></IconButton>
            {!jugada && (
              <IconButton label={`Omitir ${e.titulo}`} title="Omitir: no se juega y la mesa pasa a la siguiente" variant="surface" size={36} onClick={() => pasarALaSiguiente(true)}>
                <SkipForward size={15} aria-hidden />
              </IconButton>
            )}
            {!jugada && mision && (
              <IconButton
                label={mision.grupo ? `Devolver la misión ${mision.grupo} a la reserva` : `Devolver ${e.titulo} a la reserva`}
                title={mision.grupo ? 'Devolver la misión a la reserva' : 'Devolver a la reserva'}
                variant="surface"
                size={36}
                onClick={() => setDevolviendo(true)}
              >
                <Archive size={15} aria-hidden />
              </IconButton>
            )}
            <IconButton label={`Eliminar ${e.titulo}`} variant="danger" size={36} onClick={onBorrar}><Trash2 size={15} aria-hidden /></IconButton>
          </>
        }
      />
      {e.fuente && (
        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: fs.sm, color: c.muted, marginTop: -6 }}>
          <BookMarked size={14} aria-hidden style={{ color: tone.gold.fg, flexShrink: 0 }} />
          {e.fuente}
        </p>
      )}

      <Bloques bloques={e.cuerpo} escala={escala} />
      {e.imagenes.length > 0 && <Galeria imagenes={e.imagenes} />}
      {e.empeno && <TrackerEmpeno escenaId={esc.id} titulo={e.titulo} objetivo={e.empeno} />}
      {e.contadores.length > 0 && <Contadores key={esc.id} escenaId={esc.id} nombres={e.contadores} />}
      {e.secciones.map((s, k) => <SeccionGuion key={`${s.titulo}-${k}`} seccion={s} escenaId={esc.id} e={e} escala={escala} />)}
      {e.enemigos.length > 0 && <EnemigosEscena esc={esc} e={e} />}
      {e.misiones.length > 0 && <MisionesEscena misiones={e.misiones} />}
      {e.eventos.length > 0 && <EventosEscena eventos={e.eventos} />}
      {(e.banda || e.contactos.length > 0) && <BandaDeEscena e={e} />}

      <nav aria-label="Escenas vecinas" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 12, borderTop: `1px solid ${c.border}` }}>
        <Button size="sm" variant="ghost" icon={<ChevronLeft size={16} aria-hidden />} disabled={!anterior} onClick={() => anterior && ir(anterior.id)}>
          Anterior
        </Button>
        <Button size="sm" variant="ghost" disabled={!siguiente} onClick={() => siguiente && ir(siguiente.id)}>
          Siguiente <ChevronRight size={16} aria-hidden />
        </Button>
        {jugada ? (
          siguiente && (
            <Button size="sm" variant="secondary" onClick={() => ir(siguiente.id)} style={{ marginLeft: 'auto' }}>
              Pasar a «{tituloDe(siguiente)}» <ChevronRight size={16} aria-hidden />
            </Button>
          )
        ) : (
          <>
            <Button size="sm" variant="ghost" icon={<SkipForward size={16} aria-hidden />} onClick={() => pasarALaSiguiente(true)} style={{ marginLeft: 'auto' }}>
              Omitir
            </Button>
            <Button variant="gold" icon={<Check size={16} aria-hidden />} onClick={() => pasarALaSiguiente()}>
              {siguiente ? `Jugada · pasar a «${tituloDe(siguiente)}»` : 'Jugada · fin de la sesión'}
            </Button>
          </>
        )}
      </nav>

      {mision && (mision.bloqueo ? (
        <ConfirmDialog
          open={devolviendo}
          title={mision.grupo ? `No se puede devolver «${mision.grupo}»` : `No se puede devolver «${e.titulo}»`}
          message={<MotivosNoDevolver mision={mision} />}
          cancelLabel="Entendido"
          tone="brand"
          icon="ban"
          onCancel={() => setDevolviendo(false)}
        />
      ) : (
        <ConfirmDialog
          open={devolviendo}
          title={mision.grupo ? `¿Devolver la misión «${mision.grupo}» a la reserva?` : `¿Devolver «${e.titulo}» a la reserva?`}
          message={<MensajeDevolver mision={mision} />}
          confirmLabel="Devolver"
          tone="brand"
          icon="warning"
          onConfirm={() => { setDevolviendo(false); actualizar((b) => { devolverAReserva(b, esc.id, nuevoId) }) }}
          onCancel={() => setDevolviendo(false)}
        />
      ))}

      {jugada && todasJugadas && estado.sesion && (
        <section ref={finRef} tabIndex={-1} aria-label="Fin de la sesión" style={{ ...stack(10), padding: 14, borderRadius: radius.md, background: tone.gold.bg, border: `1px solid ${tone.gold.border}`, outline: 'none', scrollMarginBottom: 24 }}>
          <p style={{ ...eyebrow, color: tone.gold.fg }}>Fin de la sesión</p>
          <p style={{ fontSize: fs.sm, color: c.text, lineHeight: 1.45 }}>
            {estado.escenasPropias.some((x) => esOmitida(estado, x.id)) ? 'Todas las escenas están jugadas u omitidas.' : 'Todas las escenas están jugadas.'}{' '}
            {acc.esCreacion
              ? 'Al terminar la sesión de creación, lo decidido queda en cada ficha y la campaña la da por jugada; después, «Personaje creado» en Creación.'
              : 'Al terminar, la sesión pasa a «Sesiones anteriores» con sus anotaciones, desde donde sale el prompt de la crónica.'}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button variant="gold" icon={<Square size={15} aria-hidden />} onClick={() => setTerminando(true)} disabled={acc.ocupado} aria-haspopup="dialog">
              {acc.esCreacion ? 'Terminar la sesión de creación' : 'Terminar sesión'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => irA('bitacora')}>Antes, anotar algo en Bitácora</Button>
          </div>
          {acc.aviso && <p role="status" style={{ fontSize: fs.sm, color: c.muted }}>{acc.aviso}</p>}
          <DialogoTerminarSesion
            open={terminando}
            esCreacion={acc.esCreacion}
            sinCrear={acc.sinCrear}
            jugadas={estado.escenasPropias.length}
            pendientes={0}
            ocupado={acc.ocupado}
            onConfirm={(todas) => { void acc.terminar(todas).then((ok) => { if (ok) setTerminando(false) }) }}
            onCancel={() => setTerminando(false)}
          />
        </section>
      )}
    </article>
  )
}

/**
 * A scene of the original book uploaded to the Libro (scripts/aventura/parsear_libro.py): read only, as the book is a static
 * reference. Tests are shown but marked in the session; its enemies can still prepare the encounter. «A la sesión» lives in the
 * fixed row of the index.
 */
export function DetalleEscenaLibro({ esc, escala, onEscala }: { esc: EscenaPropia; escala: number; onEscala: (v: number) => void }) {
  const e = leerEscena(esc.md)
  return (
    <article id="escena-aventura" style={{ ...tarjeta, ...stack(18), padding: 18, scrollMarginTop: BAJO_LA_BARRA, minHeight: ALTO_MIN_ESCENA }}>
      <CabeceraEscena
        titulo={e.titulo}
        tipo={e.tipo}
        kicker={(e.apartado && e.apartado !== e.titulo ? e.apartado : e.grupo) || undefined}
        destacado={esCombate(e) ? <AlEncuentro esc={esc} e={e} /> : undefined}
        escala={escala}
        onEscala={onEscala}
      />
      {e.fuente && (
        <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: fs.sm, color: c.muted, marginTop: -6 }}>
          <BookMarked size={14} aria-hidden style={{ color: tone.gold.fg, flexShrink: 0 }} />
          {e.fuente}
        </p>
      )}
      <Bloques bloques={e.cuerpo} escala={escala} />
      {e.imagenes.length > 0 && <Galeria imagenes={e.imagenes} />}
      {e.secciones.map((s, k) => <SeccionGuion key={`${s.titulo}-${k}`} seccion={s} escenaId={esc.id} e={e} escala={escala} soloLectura />)}
      {e.enemigos.length > 0 && <EnemigosEscena esc={esc} e={e} />}
    </article>
  )
}

/** Paragraphs, read-aloud boxes, lists and checklists of the script's Markdown */
function Bloques({ bloques, escala }: { bloques: Bloque[]; escala: number }) {
  if (bloques.length === 0) return null
  return (
    <div style={stack(12)}>
      {bloques.map((b, i) => {
        if (b.tipo === 'cita') return <LeerEnVozAlta key={i} texto={b.texto} escala={escala} />
        if (b.tipo === 'lista') {
          return (
            <ul key={i} style={{ ...listReset, ...stack(6) }}>
              {b.items.map((t, j) => (
                <li key={j} style={{ display: 'flex', gap: 8, fontSize: Math.round(15 * escala), lineHeight: 1.55, color: c.text }}>
                  <span aria-hidden style={{ color: tone.gold.fg, flexShrink: 0 }}>•</span>
                  <span><EnLinea texto={t} /></span>
                </li>
              ))}
            </ul>
          )
        }
        return <p key={i} style={{ fontSize: Math.round(16 * escala), lineHeight: 1.6, color: c.text }}><EnLinea texto={b.texto} /></p>
      })}
    </div>
  )
}

function SeccionGuion({
  seccion, escenaId, e, escala, soloLectura = false,
}: { seccion: Seccion; escenaId: string; e: EscenaGuion; escala: number; soloLectura?: boolean }) {
  const titulo = e.titulo
  if (seccion.clase === 'decision') {
    return <DecisionGuion seccion={seccion} grupo={e.grupo} titulo={e.titulo} decide={e.decide} escala={escala} soloLectura={soloLectura} />
  }
  const meta = SECCION_META[seccion.clase]
  const Icon = meta.icon
  return (
    <Apartado titulo={seccion.titulo} icono={<Icon size={13} aria-hidden />} color={seccion.clase === 'otra' ? c.subtle : meta.tone.fg}>
      <div style={stack(8)}>
        {seccion.bloques.map((b, i) => {
          if (b.tipo !== 'lista' || seccion.clase === 'otra') return <Bloques key={i} bloques={[b]} escala={escala} />
          if (seccion.clase === 'pruebas') return <Pruebas key={i} items={b.items} escenaId={escenaId} titulo={titulo} soloLectura={soloLectura} />
          if (seccion.clase === 'pnj') return <ListaPnj key={i} items={b.items} />
          return (
            <ul key={i} style={{ ...listReset, ...stack(6) }}>
              {b.items.map((t, j) => (
                <li key={j} style={{ ...fila(meta.tone), fontSize: Math.round(15 * escala), lineHeight: 1.5, color: c.text }}>
                  <EnLinea texto={t} />
                </li>
              ))}
            </ul>
          )
        })}
        {seccion.clase === 'avances' && (
          <p style={{ fontSize: fs.xs, color: c.subtle, lineHeight: 1.45 }}>
            Recomendaciones: se aplican en la ficha de cada personaje; la pantalla no cambia niveles, metas ni Ideales.
          </p>
        )}
      </div>
    </Apartado>
  )
}

/**
 * Tests: the difficulty in big, the skill, what it is for; in the session the director marks how it went (and the log keeps it),
 * in the book they are only read
 */
function Pruebas({ items, escenaId, titulo, soloLectura }: { items: string[]; escenaId: string; titulo: string; soloLectura: boolean }) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const marcarResultado = (item: string, r: ResultadoPrueba) =>
    actualizar((b) => {
      const k = claveResultado(escenaId, item)
      if (b.resultados[k] === r) {
        delete b.resultados[k]
        return
      }
      b.resultados[k] = r
      const p = leerPrueba(item)
      anotar(b, {
        tipo: 'avance', etiqueta: 'Prueba',
        texto: `${etiquetaPrueba(p)} ${r === 'exito' ? 'superada' : 'fallada'} en «${titulo}»${p.texto ? `: ${resumen(p.texto)}` : ''}`,
      }, ultimoDiario)
    })
  return (
    <ul style={{ ...listReset, ...stack(8) }}>
      {items.map((item, i) => {
        const p = leerPrueba(item)
        const r = soloLectura ? undefined : estado.resultados[claveResultado(escenaId, item)]
        const t = r === 'exito' ? tone.esmeralda : r === 'fallo' ? tone.rubi : tone.zafiro
        return (
          <li key={i} style={{ ...fila(t), display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            {p.cd !== null && (
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 46, flexShrink: 0 }}>
                <span style={{ ...eyebrow, fontSize: 10, color: t.fg }}>CD</span>
                <span style={{ ...numeral, fontSize: fs['2xl'], lineHeight: 1, color: c.text }}>{p.cd}</span>
              </span>
            )}
            {p.cd === null && p.contra && (
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 74, flexShrink: 0, textAlign: 'center' }}>
                <span style={{ ...eyebrow, fontSize: 10, color: t.fg }}>contra</span>
                <span style={{ fontSize: fs.xs, fontWeight: 700, lineHeight: 1.25, color: c.text }}>{p.contra}</span>
              </span>
            )}
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              {p.habilidad && <p style={{ fontWeight: 700, color: t.fg, fontSize: fs.base }}>{p.habilidad}</p>}
              <p style={{ fontSize: fs.sm + 1, lineHeight: 1.5, color: c.text }}><EnLinea texto={p.texto} /></p>
            </div>
            {!soloLectura && (
              <div role="group" aria-label={`Resultado: ${etiquetaPrueba(p)}`} style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <Conmutador compacto activo={r === 'exito'} t={tone.esmeralda} icono={<Check size={15} aria-hidden />} etiqueta="Superada" onClick={() => marcarResultado(item, 'exito')} />
                <Conmutador compacto activo={r === 'fallo'} t={tone.rubi} icono={<X size={15} aria-hidden />} etiqueta="Fallada" onClick={() => marcarResultado(item, 'fallo')} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** NPCs of the scene; one with a stat block in the catalog can join the fight */
function ListaPnj({ items }: { items: string[] }) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const { irA } = usePaneles()
  const cfg = useWorldConfig()
  const { catalogo } = useCatalogo()
  const era = eraNumero(useEra())
  return (
    <ul style={{ ...listReset, ...stack(8) }}>
      {items.map((item, i) => {
        const nombre = nombreDeItem(item)
        const ficha = buscarAdversario(fichaDeItem(item), catalogo)
        return (
          <li key={i} style={{ ...fila(tone.esmeralda), ...stack(8) }}>
            <p style={{ fontSize: fs.sm + 1, lineHeight: 1.5, color: c.text }}><EnLinea texto={item} /></p>
            {ficha && (
              <Button
                size="sm"
                variant="secondary"
                icon={<UserPlus size={15} aria-hidden />}
                style={{ alignSelf: 'flex-start' }}
                onClick={() => {
                  actualizar((b) => anadirAdversario(asegurarEncuentro(b, 'Encuentro', ultimoDiario), ficha, 1, cfg.habilidades, era, nombre))
                  irA('encuentro')
                }}
              >
                Añadir {destinoAnadir(estado)} ({ficha.name})
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Successes before failures («6 éxitos antes de 4 fallos»): dots, steppers and the outcome, which goes to the log */
function TrackerEmpeno({ escenaId, titulo, objetivo }: { escenaId: string; titulo: string; objetivo: Empeno }) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const prog = estado.empenos[escenaId] ?? { exitos: 0, fallos: 0 }
  const resultado = estadoEmpeno(prog, objetivo)
  const t = resultado === 'superado' ? tone.esmeralda : resultado === 'fracasado' ? tone.rubi : tone.topacio
  const cambiar = (campo: keyof ProgresoEmpeno, valor: number) =>
    actualizar((b) => {
      const p = { ...(b.empenos[escenaId] ?? { exitos: 0, fallos: 0 }) }
      const antes = estadoEmpeno(p, objetivo)
      p[campo] = Math.max(0, Math.min(99, valor))
      b.empenos[escenaId] = p
      const despues = estadoEmpeno(p, objetivo)
      if (despues !== 'en curso' && despues !== antes) {
        anotar(b, { tipo: 'avance', etiqueta: 'Empeño', texto: `«${titulo}» ${despues} (${cuentaEmpeno(p)})` }, ultimoDiario)
      }
    })
  const linea = (campo: keyof ProgresoEmpeno, etiqueta: string, max: number, tt: Tone) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <span style={{ ...eyebrow, color: tt.fg, minWidth: 54 }}>{etiqueta}</span>
      <span aria-hidden style={{ display: 'flex', gap: 5, flex: '1 1 120px', flexWrap: 'wrap' }}>
        {Array.from({ length: Math.max(max, prog[campo]) }, (_, k) => (
          <span key={k} style={{ width: 16, height: 16, borderRadius: 999, border: `1.5px solid ${tt.fg}`, background: k < prog[campo] ? tt.fg : 'transparent' }} />
        ))}
      </span>
      <Stepper size="sm" label={`${etiqueta} del empeño`} value={prog[campo]} min={0} max={99} onChange={(v) => cambiar(campo, v)} format={(v) => `${v}/${max}`} />
    </div>
  )
  return (
    <section aria-label={`Empeño: ${objetivo.exitos} éxitos antes de ${objetivo.fallos} fallos`} style={{ ...fila(t), ...stack(10), padding: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Tesela t={t} tam={32}><Dices size={16} /></Tesela>
        <p style={{ flex: 1, fontWeight: 650, color: c.text }}>
          Empeño · {objetivo.exitos} éxitos antes de {objetivo.fallos} fallos
        </p>
        <span style={pill(t)}>{resultado === 'en curso' ? 'En curso' : resultado === 'superado' ? 'Superado' : 'Fracasado'}</span>
      </div>
      {linea('exitos', 'Éxitos', objetivo.exitos, tone.esmeralda)}
      {linea('fallos', 'Fallos', objetivo.fallos, tone.rubi)}
    </section>
  )
}

/** Counters of a scene (the ship's damage, days lost…): also shown in the fight prepared from it */
function Contadores({ escenaId, nombres }: { escenaId: string; nombres: string[] }) {
  const { estado, actualizar } = usePantalla()
  const [cantidad, setCantidad] = useState<string | null>(null)
  const poner = (nombre: string, valor: number) =>
    actualizar((b) => { b.contadores[claveContador(escenaId, nombre)] = Math.max(0, Math.min(9999, valor)) })
  return (
    <ul aria-label="Contadores" style={{ ...listReset, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      {nombres.map((n) => {
        const v = estado.contadores[claveContador(escenaId, n)] ?? 0
        return (
          <li key={n} style={{ ...fila(tone.cuarzo), display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: '1 1 260px' }}>
            <span style={{ flex: 1, minWidth: 0, fontWeight: 650, color: c.text }}>{n}</span>
            <Stepper size="sm" label={n} value={v} min={0} max={9999} onChange={(x) => poner(n, x)} />
            <Button size="sm" variant="secondary" onClick={() => setCantidad(n)}>± Cantidad</Button>
          </li>
        )
      })}
      {cantidad !== null && (
        <HojaCantidad
          nombre={cantidad}
          onClose={() => setCantidad(null)}
          onAplicar={(d) => poner(cantidad, (estado.contadores[claveContador(escenaId, cantidad)] ?? 0) + d)}
        />
      )}
    </ul>
  )
}

function HojaCantidad({ nombre, onClose, onAplicar }: { nombre: string; onClose: () => void; onAplicar: (delta: number) => void }) {
  const [valor, setValor] = useState('')
  const n = Number(valor) || 0
  const aplicar = (signo: 1 | -1) => {
    onAplicar(signo * n)
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={nombre}
      footer={
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} disabled={!n} onClick={() => aplicar(-1)}>Restar {n || ''}</Button>
          <Button size="lg" style={{ flex: 1 }} disabled={!n} onClick={() => aplicar(1)}>Sumar {n || ''}</Button>
        </>
      }
    >
      <div style={stack(12)}>
        <output style={{ ...numeral, fontSize: fs['3xl'], textAlign: 'center', color: c.text }}>{valor || '0'}</output>
        <TecladoNumerico valor={valor} onChange={setValor} etiqueta={`Cantidad para ${nombre}`} />
      </div>
    </Sheet>
  )
}

/** A scene to fight: of combat type, or with enemies to bring */
const esCombate = (e: EscenaGuion) => e.tipo === 'combat' || e.enemigos.length > 0

/**
 * «Al encuentro» of a combat scene: always a NEW fight, in round 1, with the scene's enemies and linked to the scene (its rules,
 * counters and text go to the Encuentro panel with it), and that panel opens. Pressed again it opens another one with a number
 * («… 2»); «Eliminar combate» undoes a mistake. With the maximum of fights open it waits for one to end.
 */
function AlEncuentro({ esc, e }: { esc: EscenaPropia; e: EscenaGuion }) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const { irA } = usePaneles()
  const cfg = useWorldConfig()
  const { catalogo, catalogoListo } = useCatalogo()
  const era = eraNumero(useEra())
  const lleno = estado.encuentros.length >= MAX_ENCUENTROS
  const esperando = e.enemigos.length > 0 && !catalogoListo
  const abrir = () => {
    actualizar((b) => {
      if (b.encuentros.length >= MAX_ENCUENTROS) return
      const enc = abrirEncuentro(b, e.titulo, ultimoDiario)
      enc.escenaId = esc.id
      anadirEnemigos(enc, e.enemigos, catalogo, cfg.habilidades, era)
    })
    irA('encuentro')
  }
  return (
    <Button
      size="sm"
      variant="secondary"
      icon={<Swords size={15} aria-hidden />}
      disabled={lleno || esperando}
      onClick={abrir}
      title={lleno ? `Ya hay ${MAX_ENCUENTROS} combates abiertos: termina o elimina uno` : esperando ? 'Cargando el catálogo de adversarios…' : 'Empieza un combate nuevo con esta escena'}
      style={{ background: tone.rubi.bg, border: `1px solid ${tone.rubi.border}`, color: tone.rubi.fg }}
    >
      Al encuentro
    </Button>
  )
}

/**
 * The enemies of the scene, at its end: each one with a stat block opens it (the book page when uploaded). With a fight open,
 * they can join it as reinforcements; a new fight starts from «Al encuentro» in the header.
 */
function EnemigosEscena({ esc, e }: { esc: EscenaPropia; e: EscenaGuion }) {
  const { estado, actualizar } = usePantalla()
  const { irA } = usePaneles()
  const cfg = useWorldConfig()
  const { catalogo, catalogoListo, catalogoFallo } = useCatalogo()
  const era = eraNumero(useEra())
  const [ficha, setFicha] = useState<{ id: number; nombre: string } | null>(null)
  const hayEncuentro = encuentroEnPantalla(estado) !== null
  const anadir = () => {
    actualizar((b) => {
      const enc = encuentroEnPantalla(b)
      if (!enc) return
      enc.escenaId ??= esc.id
      anadirEnemigos(enc, e.enemigos, catalogo, cfg.habilidades, era)
    })
    irA('encuentro')
  }
  return (
    <Apartado titulo="Enemigos" icono={<Swords size={13} aria-hidden />} color={tone.rubi.fg}>
      <ul style={{ ...listReset, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {e.enemigos.map((x, i) => {
          const npc = buscarAdversario(x.nombre, catalogo)
          const texto = `${x.cantidad} ${x.nombre}`
          return (
            <li key={i}>
              {npc ? (
                <button
                  type="button"
                  className="ui-btn"
                  onClick={() => setFicha({ id: npc.id, nombre: npc.name })}
                  aria-haspopup="dialog"
                  title={`Ver la ficha de ${npc.name}`}
                  style={{ ...pill(tone.rubi), borderRadius: radius.sm, cursor: 'pointer', font: 'inherit', fontSize: fs.xs, fontWeight: 650 }}
                >
                  <BookOpen size={12} aria-hidden />
                  {texto}
                </button>
              ) : (
                <span style={{ ...pill(tone.cuarzo), borderRadius: radius.sm }} title="Sin ficha en el catálogo">{texto}</span>
              )}
            </li>
          )
        })}
      </ul>
      {hayEncuentro && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" icon={<Swords size={16} aria-hidden />} disabled={!catalogoListo} onClick={anadir}>
            Añadir {destinoAnadir(estado)}
          </Button>
        </div>
      )}
      {!catalogoListo && (
        <p style={{ width: '100%', fontSize: fs.xs, color: catalogoFallo ? tone.rubi.fg : c.subtle }}>
          {catalogoFallo ? 'No se pudo cargar el catálogo de adversarios: recarga la pantalla para usar sus fichas.' : 'Cargando el catálogo de adversarios…'}
        </p>
      )}
      {ficha && <HojaFichaAdversario adversarioId={ficha.id} nombre={ficha.nombre} onClose={() => setFicha(null)} />}
    </Apartado>
  )
}

/** In the Encuentro panel: the combat rules and counters of the script scene the fight was prepared from */
export function ReglasDeEscena({ escenaId }: { escenaId: string }) {
  const { estado } = usePantalla()
  const esc = estado.escenasPropias.find((x) => x.id === escenaId)
  if (!esc) return null
  const e = leerEscena(esc.md)
  const reglas = e.secciones.filter((s) => s.clase === 'reglas').flatMap((s) => s.bloques)
  if (reglas.length === 0 && e.contadores.length === 0) return null
  return (
    <Disclosure
      defaultOpen
      headingLevel={3}
      accent={tone.rubi.fg}
      icon={<ScrollText size={18} aria-hidden />}
      title={`Reglas de «${e.titulo}»`}
      summary="De la sesión: efectos del campo de batalla y contadores de la escena."
    >
      <div style={stack(12)}>
        {reglas.length > 0 && <Bloques bloques={reglas} escala={1} />}
        {e.contadores.length > 0 && <Contadores escenaId={esc.id} nombres={e.contadores} />}
      </div>
    </Disclosure>
  )
}

/**
 * In the Encuentro panel: the script scene the fight came from. Its rules and counters stay open, as before; the rest of the
 * scene (read-aloud boxes, text, PNJ, images and decisions, which can be marked here too) folds under them.
 */
export function EscenaDelEncuentro({ escenaId }: { escenaId: string }) {
  const { estado } = usePantalla()
  const esc = estado.escenasPropias.find((x) => x.id === escenaId)
  if (!esc) return null
  const e = leerEscena(esc.md)
  const resto = e.secciones.filter((s) => s.clase !== 'reglas')
  const hayResto = e.cuerpo.length > 0 || e.imagenes.length > 0 || resto.length > 0
  return (
    <>
      <ReglasDeEscena escenaId={escenaId} />
      {hayResto && (
        <Disclosure
          headingLevel={3}
          accent={tone.gold.fg}
          icon={<BookOpen size={18} aria-hidden />}
          title={`Escena «${e.titulo}»`}
          summary="La escena entera: lectura en voz alta, texto, PNJ y decisiones, que también se marcan desde aquí."
        >
          <div style={stack(16)}>
            <Bloques bloques={e.cuerpo} escala={1} />
            {e.imagenes.length > 0 && <Galeria imagenes={e.imagenes} />}
            {resto.map((s, k) => <SeccionGuion key={`${s.titulo}-${k}`} seccion={s} escenaId={esc.id} e={e} escala={1} />)}
          </div>
        </Disclosure>
      )}
    </>
  )
}

// ── Editing (the scene's Markdown) and importing ─────────────────────────────

/** What the parser understood, under the text being edited */
function resumenEscena(e: EscenaGuion): string {
  const pruebas = e.secciones.filter((s) => s.clase === 'pruebas').flatMap((s) => s.bloques).reduce((n, b) => n + (b.tipo === 'lista' ? b.items.length : 0), 0)
  const lecturas = [...e.cuerpo, ...e.secciones.flatMap((s) => s.bloques)].filter((b) => b.tipo === 'cita').length
  const decisiones = e.secciones.filter((s) => s.clase === 'decision').length
  return [
    e.grupo && `Grupo: ${e.grupo}`,
    e.decide && `decide: ${e.decide}`,
    lecturas && `${lecturas} lectura${lecturas === 1 ? '' : 's'} en voz alta`,
    pruebas && `${pruebas} prueba${pruebas === 1 ? '' : 's'}`,
    decisiones && `${decisiones} decisi${decisiones === 1 ? 'ón' : 'ones'}`,
    e.imagenes.length && `${e.imagenes.length} imagen${e.imagenes.length === 1 ? '' : 'es'}`,
    e.enemigos.length && `enemigos: ${e.enemigos.map((x) => `${x.cantidad} ${x.nombre}`).join(', ')}`,
    e.empeno && `empeño ${e.empeno.exitos}/${e.empeno.fallos}`,
    e.contadores.length && `contadores: ${e.contadores.join(', ')}`,
    e.misiones.length && `misiones: ${e.misiones.join(', ')}`,
    e.secciones.length && `secciones: ${e.secciones.map((s) => s.titulo).join(', ')}`,
  ].filter(Boolean).join(' · ')
}

function FormatoGuion() {
  return (
    <Disclosure headingLevel={3} icon={<Info size={18} aria-hidden />} title="Formato de las escenas" summary="Cómo escribir las escenas para que la pantalla las entienda.">
      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: font.mono, fontSize: fs.xs + 1, lineHeight: 1.55, color: c.muted }}>{FORMATO_GUION}</pre>
    </Disclosure>
  )
}

function HojaEditarEscena({ escena, onClose, onGuardada }: { escena: EscenaPropia | null; onClose: () => void; onGuardada: (id: string) => void }) {
  const { actualizar } = usePantalla()
  const [md, setMd] = useState(escena?.md ?? PLANTILLA_ESCENA)
  const e = leerEscena(md)
  const guardar = () => {
    const id = escena?.id ?? nuevoId()
    actualizar((b) => {
      const i = b.escenasPropias.findIndex((x) => x.id === id)
      if (i >= 0) b.escenasPropias[i] = { id, md: md.trim() }
      else b.escenasPropias.splice(posicionTras(b.escenasPropias, actualDeSesion(b)), 0, { id, md: md.trim() })
    })
    onGuardada(id)
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={escena ? `Editar «${tituloDe(escena)}»` : 'Nueva escena'}
      description="La escena es texto en Markdown: el mismo formato que importas."
      maxWidth={860}
      footer={
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button size="lg" style={{ flex: 2 }} disabled={!md.trim()} onClick={guardar}>Guardar</Button>
        </>
      }
    >
      <div style={stack(12)}>
        <Textarea
          aria-label="Texto de la escena"
          rows={18}
          value={md}
          onChange={(ev) => setMd(ev.target.value)}
          spellCheck={false}
          data-autofocus
          style={{ fontFamily: font.mono, fontSize: fs.sm, lineHeight: 1.55 }}
        />
        <p style={{ fontSize: fs.sm, color: c.muted, lineHeight: 1.5 }}>
          <strong style={{ color: c.text }}>{e.titulo}</strong> · {ESCENA_META[e.tipo].label}{resumenEscena(e) ? ` · ${resumenEscena(e)}` : ''}
        </p>
        <FormatoGuion />
      </div>
    </Sheet>
  )
}

/** Where an import goes: the session (as always) or the reserve of side missions, kept out of the session */
type DestinoImportar = 'sesion' | 'reserva'

export function HojaImportar({ onClose, onHecho, destinoInicial = 'sesion' }: {
  onClose: () => void
  /** First imported scene of the session (null when it went to the reserve) */
  onHecho: (primeraId: string | null) => void
  destinoInicial?: DestinoImportar
}) {
  const { estado, actualizar } = usePantalla()
  const [texto, setTexto] = useState('')
  const [destino, setDestino] = useState<DestinoImportar>(destinoInicial)
  const [modoSesion, setModo] = useState<ModoImportar>('fusionar')
  // The reserve is only added to and updated: replacing it would drop missions prepared for other sessions
  const modo: ModoImportar = destino === 'reserva' ? 'fusionar' : modoSesion
  const [confirmando, setConfirmando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Scenes of the file left out (by position): a chapter of the book can be imported scene by scene */
  const [fuera, setFuera] = useState<Set<number>>(new Set())
  const archivo = useRef<HTMLInputElement>(null)
  const leido = useMemo(() => dividirGuion(texto), [texto])
  const elegidas = useMemo(() => leido.escenas.filter((_, i) => !fuera.has(i)), [leido, fuera])
  // Dry run with placeholder ids: what the import would do
  const previa = useMemo(
    () => (destino === 'reserva'
      ? { ...meterEnReserva(estado.reserva, elegidas, () => ''), quitadas: [] as EscenaPropia[] }
      : fusionarGuion(estado.escenasPropias, elegidas, modo, () => '')),
    [destino, estado.escenasPropias, estado.reserva, elegidas, modo],
  )
  // Going to the reserve, scenes already in the session are only a warning: the reserve keeps its own copy
  const yaEnLaSesion = destino === 'reserva' ? elegidas.filter((md) => yaEnSesion(estado.escenasPropias, md)).length : 0
  const alternar = (i: number) => setFuera((f) => {
    const g = new Set(f)
    if (g.has(i)) g.delete(i)
    else g.add(i)
    return g
  })

  const leerArchivo = async (f: File | undefined) => {
    if (!f) return
    try {
      setTexto(await f.text())
      setFuera(new Set())
      setError(null)
    } catch {
      setError('No se pudo leer el archivo.')
    }
  }

  const aplicar = () => {
    let primera: string | null = null
    if (destino === 'reserva') {
      actualizar((b) => { b.reserva = meterEnReserva(b.reserva, elegidas, nuevoId).reserva })
      onHecho(null)
      onClose()
      return
    }
    actualizar((b) => {
      const r = fusionarGuion(b.escenasPropias, elegidas, modo, nuevoId, actualDeSesion(b))
      for (const q of r.quitadas) quitarEscena(b, q.id)
      b.escenasPropias = r.escenas
      if (leido.titulo) b.guionTitulo = leido.titulo
      primera = r.escenas.find((x) => leerEscena(x.md).titulo === leerEscena(elegidas[0] ?? '').titulo)?.id ?? null
    })
    onHecho(primera)
    onClose()
  }

  const hay = elegidas.length > 0
  return (
    <Sheet
      open
      onClose={onClose}
      title={destino === 'reserva' ? 'Importar a la reserva' : 'Importar a la sesión'}
      description={destino === 'reserva'
        ? 'Las misiones secundarias quedan guardadas fuera de la sesión hasta que las añadas desde «Reserva». Las escenas con el mismo título y misión se actualizan.'
        : 'Pega el Markdown que te ha dado la IA o elige el archivo .md. Las escenas con el mismo título conservan lo que ya marcaste.'}
      maxWidth={860}
      footer={
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button
            size="lg"
            style={{ flex: 2 }}
            disabled={!hay}
            onClick={() => (modo === 'reemplazar' && previa.quitadas.length > 0 ? setConfirmando(true) : aplicar())}
          >
            Importar {hay ? `${elegidas.length} escena${elegidas.length === 1 ? '' : 's'}` : ''}
          </Button>
        </>
      }
    >
      <div style={stack(12)}>
        <Segmented<DestinoImportar>
          ariaLabel="Adónde importar"
          value={destino}
          onChange={setDestino}
          options={[
            { value: 'sesion', label: 'A la sesión' },
            { value: 'reserva', label: 'A la reserva' },
          ]}
        />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button size="sm" variant="secondary" icon={<FileUp size={15} aria-hidden />} onClick={() => archivo.current?.click()}>Elegir archivo .md</Button>
          <input
            ref={archivo}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            hidden
            onChange={(ev) => { void leerArchivo(ev.target.files?.[0]); ev.target.value = '' }}
          />
          {destino === 'sesion' && (
            <Segmented<ModoImportar>
              ariaLabel="Cómo importar"
              size="sm"
              value={modo}
              onChange={setModo}
              options={[
                { value: 'fusionar', label: 'Añadir y actualizar' },
                { value: 'reemplazar', label: 'Reemplazar la sesión' },
              ]}
            />
          )}
        </div>
        {error && <p role="alert" style={{ fontSize: fs.sm, color: tone.rubi.fg }}>{error}</p>}
        <Textarea
          aria-label="Markdown de la sesión"
          rows={14}
          value={texto}
          onChange={(ev) => setTexto(ev.target.value)}
          spellCheck={false}
          placeholder={'---\nguion: Tras la batalla del salón\n---\n# Capítulo 3 · La ciudad quemada\n## Repercusiones\ntipo: social\n\n> Lo que lees en voz alta…'}
          style={{ fontFamily: font.mono, fontSize: fs.sm, lineHeight: 1.55 }}
        />
        {leido.escenas.length > 0 && (
          <div role="status" style={{ ...fila(tone.zafiro), ...stack(6) }}>
            <p style={{ fontWeight: 650, color: c.text }}>
              {leido.titulo ? `«${leido.titulo}» · ` : ''}{elegidas.length} de {leido.escenas.length} escena{leido.escenas.length === 1 ? '' : 's'}:{' '}
              {previa.nuevas} nueva{previa.nuevas === 1 ? '' : 's'}, {previa.actualizadas} actualizada{previa.actualizadas === 1 ? '' : 's'}
              {modo === 'reemplazar' && previa.quitadas.length > 0 ? `, ${previa.quitadas.length} se quitan` : ''}
            </p>
            <p style={{ fontSize: fs.xs, color: c.subtle }}>
              {destino === 'reserva'
                ? `Desmarca las que no quieras. Cada «# …» del archivo es una misión; la sesión no cambia.${yaEnLaSesion > 0 ? ` Ojo: ${yaEnLaSesion} ya está${yaEnLaSesion === 1 ? '' : 'n'} también en la sesión.` : ''}`
                : 'Desmarca las que no quieras. Las nuevas entran tras la escena actual de la sesión (o al final si no hay ninguna).'}
            </p>
            <ul style={{ ...listReset, ...stack(4), maxHeight: 260, overflowY: 'auto' }}>
              {leido.escenas.map((md, i) => {
                const e = leerEscena(md)
                return (
                  <li key={i}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, fontSize: fs.sm, color: c.text, cursor: 'pointer' }}>
                      <input type="checkbox" checked={!fuera.has(i)} onChange={() => alternar(i)} style={{ width: 18, height: 18, accentColor: 'var(--brand)' }} />
                      <span>{e.grupo ? <span style={{ color: c.subtle }}>{e.grupo} · </span> : null}{e.titulo}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        <FormatoGuion />
      </div>
      <ConfirmDialog
        open={confirmando}
        title="¿Reemplazar la sesión?"
        message={`Se quitan ${previa.quitadas.length} escena${previa.quitadas.length === 1 ? '' : 's'} que no están en el archivo (${previa.quitadas.map(tituloDe).join(', ')}), con lo que tuvieran marcado.`}
        confirmLabel="Reemplazar"
        onConfirm={() => { setConfirmando(false); aplicar() }}
        onCancel={() => setConfirmando(false)}
      />
    </Sheet>
  )
}

// ── Adding scenes during the game ────────────────────────────────────────────

/** The current scene of the session (where added scenes go after), or null */
const actualDeSesion = (b: PantallaEstado) => (b.escenaActual?.origen === 'propia' ? b.escenaActual.escenaId : null)

/**
 * «Añadir a la sesión» on a scene or combat of the book: a copy of it goes into the session after the current scene. The book stays
 * as it is (a static reference); the copy can be edited and is played from the session.
 */
export function BotonAnadirASesion({ md, compacto = false }: { md: string; compacto?: boolean }) {
  const { estado, actualizar } = usePantalla()
  const [aviso, setAviso] = useState<string | null>(null)
  const yaEsta = yaEnSesion(estado.escenasPropias, md)
  const anadir = () => {
    const tras = actualDeSesion(estado)
    const titulo = tras ? tituloDe(estado.escenasPropias.find((e) => e.id === tras) ?? { id: '', md: '' }) : null
    actualizar((b) => {
      b.escenasPropias.splice(posicionTras(b.escenasPropias, actualDeSesion(b)), 0, { id: nuevoId(), md })
    })
    setAviso(titulo ? `Añadida a la sesión tras «${titulo}».` : 'Añadida al final de la sesión.')
  }
  if (compacto) {
    // In the fixed row of the index: a short label (only the icon on a phone); where it went is told by the tooltip and the status
    const etiqueta = yaEsta ? 'Ya está en la sesión' : 'Añadir a la sesión'
    return (
      <>
        <Button
          size="sm"
          variant={yaEsta ? 'ghost' : 'gold'}
          icon={yaEsta ? <Check size={15} aria-hidden /> : <ListPlus size={15} aria-hidden />}
          disabled={yaEsta}
          onClick={anadir}
          aria-label={etiqueta}
          title={aviso ?? etiqueta}
          style={{ flexShrink: 0 }}
        >
          <span className="hide-mobile">{yaEsta ? 'En la sesión' : 'A la sesión'}</span>
        </Button>
        <span role="status" className="sr-only">{aviso}</span>
      </>
    )
  }
  return (
    <>
      <Button size="sm" variant="secondary" icon={yaEsta ? <Check size={15} aria-hidden /> : <ListPlus size={15} aria-hidden />} disabled={yaEsta} onClick={anadir}>
        {yaEsta ? 'En la sesión' : 'Añadir a la sesión'}
      </Button>
      <span role="status" className={aviso ? undefined : 'sr-only'} style={{ fontSize: fs.xs, color: c.muted }}>{aviso}</span>
    </>
  )
}

/**
 * A scene created on the spot: title, type, what to read aloud and what happens. It goes after the current scene. During a
 * session it becomes the current one (the log notes it); with none open it is only prepared for the next one (no session is
 * opened). It can be completed later in Markdown.
 */
function HojaEscenaRapida({ onClose, onCreada, onMarkdown }: { onClose: () => void; onCreada: (id: string) => void; onMarkdown: () => void }) {
  const { estado, actualizar, ultimoDiario } = usePantalla()
  const [titulo, setTitulo] = useState('')
  const [tipo, setTipo] = useState<EscenaGuion['tipo']>('narrative')
  const [leer, setLeer] = useState('')
  const [texto, setTexto] = useState('')
  const tras = actualDeSesion(estado)
  const enJuego = !!estado.sesion
  // A new scene takes the group of the one it follows
  const grupo = tras ? leerEscena(estado.escenasPropias.find((e) => e.id === tras)?.md ?? '').grupo : ''
  const crear = () => {
    const id = nuevoId()
    const md = mdEscenaRapida({ titulo, tipo, grupo, leer, texto })
    actualizar((b) => {
      b.escenasPropias.splice(posicionTras(b.escenasPropias, actualDeSesion(b)), 0, { id, md })
      if (!b.sesion) return
      cambiarDeEscena(b, { origen: 'propia', capituloId: null, escenaId: id })
      anotar(b, { tipo: 'escena', etiqueta: 'Escena', texto: `${titulo.trim()} (añadida en la mesa)` }, ultimoDiario)
    })
    onCreada(id)
    onClose()
  }
  const descripcion = enJuego
    ? `${tras ? 'Entra tras la escena actual' : 'Entra al final de la sesión'} y pasa a ser la actual.`
    : `${tras ? 'Entra tras la escena actual' : 'Entra al final'}, preparada para la próxima sesión.`
  return (
    <Sheet
      open
      onClose={onClose}
      title="Nueva escena"
      description={descripcion}
      maxWidth={680}
      footer={
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button size="lg" style={{ flex: 2 }} disabled={!titulo.trim()} onClick={crear}>{enJuego ? 'Crear y jugar' : 'Crear'}</Button>
        </>
      }
    >
      <div style={stack(14)}>
        <Field label="Título">
          <Input value={titulo} onChange={(ev) => setTitulo(ev.target.value)} placeholder="Una emboscada en el puerto" data-autofocus />
        </Field>
        <div>
          <span style={{ ...eyebrow, display: 'block', marginBottom: 8 }}>Tipo</span>
          <Segmented<EscenaGuion['tipo']>
            ariaLabel="Tipo de escena"
            size="sm"
            value={tipo}
            onChange={setTipo}
            options={(['narrative', 'social', 'exploration', 'combat', 'choice'] as const).map((t) => ({ value: t, label: ESCENA_META[t].label }))}
          />
        </div>
        <Field label="Leer en voz alta (opcional)" hint="Separa los párrafos con una línea en blanco.">
          <Textarea rows={4} value={leer} onChange={(ev) => setLeer(ev.target.value)} />
        </Field>
        <Field label="Qué pasa">
          <Textarea rows={5} value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Notas para dirigirla: quién aparece, qué quieren, qué pruebas pedir…" />
        </Field>
        <Button variant="ghost" size="sm" icon={<Pencil size={15} aria-hidden />} onClick={onMarkdown} style={{ alignSelf: 'flex-start' }}>
          Escribirla completa en Markdown
        </Button>
      </div>
    </Sheet>
  )
}
