/**
 * «La banda»: the crew sheet of the campaign as a section of the app (route `banda`, lazy chunk). The director edits everything; the
 * players it is shared with act as their character (money, hiring, upgrades) and never see the director's private part; the rest never
 * see it (the server answers 403). Spec: docs/banda/propuesta.md.
 */
import { useRef, useState, useSyncExternalStore } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { BookOpenText, ClipboardList, Eye, EyeOff, Lock, Map as MapaIcon, Pencil, RefreshCw, Share2, Users, Warehouse } from 'lucide-react'
import { Button, EmptyState, ErrorMessage, IconButton, PageHeader, Segmented, Spinner, TabPanel, Tabs } from '../../components/ui'
import { fadeEdge, useKeepSelectedTabVisible, useScrollFades } from '../../components/tabStripOverflow'
import { useCampaignStore, useWorldConfig } from '../../store/campaignStore'
import { formatMoneda, monedaImagen } from '../../lib/moneda'
import { c, fs, page, radius, tone } from '../../theme'
import { useBanda } from './useBanda'
import { CabeceraBanda } from './CabeceraBanda'
import { AjusteSheet, CompartirSheet, DatosBandaSheet, DineroSheet, NotasSecretasSheet, type Pista } from './hojas'
import { SemanasSheet } from './SemanasSheet'
import { PanelRefugio } from './PanelRefugio'
import { PanelCartel } from './PanelCartel'
import { PanelAlmacen } from './PanelAlmacen'
import { PanelTrabajadores } from './PanelTrabajadores'
import { PanelContactos } from './PanelContactos'
import { PanelMetas } from './PanelMetas'
import { PanelRegistro } from './PanelRegistro'
import { PanelCalendario } from './PanelCalendario'
import { PanelHistoria } from './PanelHistoria'
import { PanelMapa } from './PanelMapa'
import { guardarNotasSecretas } from './operaciones'
import { textoSuave } from './etiquetas'

/** The ten sections of the sheet; `?pestana=<section>` opens one (the GM screen's reserve links to `cartel`) */
type Seccion = 'sucedido' | 'registro' | 'cartel' | 'metas' | 'calendario' | 'trabajadores' | 'contactos' | 'refugio' | 'almacen' | 'mapa'

/** The tabs of the strip: the sections grouped by their use at the table, chosen inside a tab with a `Segmented` */
type Grupo = 'historia' | 'misiones' | 'gente' | 'refugio' | 'mapa'

const NOMBRE_SECCION: Record<Seccion, string> = {
  // The story so far, session by session (docs/banda/propuesta-lo-sucedido.md)
  sucedido: 'Lo sucedido',
  registro: 'Registro',
  // The mission board (docs/banda/propuesta-cartel-misiones.md)
  cartel: 'Cartel',
  // The crew's goals and organization upgrades (docs/banda/propuesta-metas.md)
  metas: 'Metas',
  // In-game days, events and deadlines (docs/banda/propuesta-calendario.md)
  calendario: 'Calendario',
  trabajadores: 'Trabajadores',
  contactos: 'Contactos',
  refugio: 'Refugio',
  // Only in a world with a black market (CatalogoBanda.mercadoNegro)
  almacen: 'Almacén',
  // The city map and the places the director has revealed (docs/banda/propuesta-mapa.md)
  mapa: 'Mapa',
}

// Where the crew lives and what it keeps, the city it knows, what comes next, who it counts on, and what happened. Each tab opens on its first section.
const GRUPOS: { id: Grupo; label: string; icon: typeof Users; secciones: Seccion[] }[] = [
  { id: 'refugio', label: 'Refugio', icon: Warehouse, secciones: ['refugio', 'almacen'] },
  { id: 'mapa', label: 'Mapa', icon: MapaIcon, secciones: ['mapa'] },
  { id: 'misiones', label: 'Misiones', icon: ClipboardList, secciones: ['cartel', 'metas', 'calendario'] },
  { id: 'gente', label: 'Gente', icon: Users, secciones: ['trabajadores', 'contactos'] },
  { id: 'historia', label: 'Historia', icon: BookOpenText, secciones: ['sucedido', 'registro'] },
]

/** `?pestana=` takes a section (the old tab names) or a tab */
function desdeEnlace(pestana: string | null): { grupo: Grupo | null; seccion: Seccion | null } {
  const conSeccion = GRUPOS.find((g) => g.secciones.some((s) => s === pestana))
  if (conSeccion) return { grupo: conSeccion.id, seccion: pestana as Seccion }
  return { grupo: GRUPOS.find((g) => g.id === pestana)?.id ?? null, seccion: null }
}

/* From 640px the tabs get icons and their regular size; on phones they shrink to fit the row (as in HistoriaPage) */
const WIDE_QUERY = '(min-width: 640px)'
const subscribeWide = (onChange: () => void) => {
  const mq = window.matchMedia(WIDE_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
const getWide = () => window.matchMedia(WIDE_QUERY).matches
const getWideServer = () => false

const ID_PREFIX = 'banda'

type Hoja = 'datos' | 'compartir' | 'notas' | 'dinero' | 'semanas'

export function BandaPage() {
  const { campaignId } = useParams<{ campaignId: string }>()
  const cId = Number(campaignId)
  const cfg = useWorldConfig()
  const campaign = useCampaignStore((s) => s.currentCampaign)
  const b = useBanda(cId)
  // `?pestana=cartel` opens that section (the GM screen's reserve links to a mission's notice)
  const [params] = useSearchParams()
  const [enlace] = useState(() => desdeEnlace(params.get('pestana')))
  // The page opens on the first tab, the refuge, unless a link names another
  const [grupo, setGrupo] = useState<Grupo>(enlace.grupo ?? GRUPOS[0].id)
  // The last section seen in each tab, to come back to it
  const [ultima, setUltima] = useState<Partial<Record<Grupo, Seccion>>>(() => (enlace.grupo && enlace.seccion ? { [enlace.grupo]: enlace.seccion } : {}))
  const wide = useSyncExternalStore(subscribeWide, getWide, getWideServer)
  const [hoja, setHoja] = useState<Hoja | null>(null)
  const [pista, setPista] = useState<Pista | null>(null)
  // Five tabs fit in a 375 px phone at the small size; should a narrower screen cut one, the strip scrolls, fades the edge that hides tabs and keeps
  // the selected one in view
  const tabsRef = useRef<HTMLDivElement>(null)
  const conPestanas = b.carga === 'lista' && b.existe
  const fades = useScrollFades(tabsRef, conPestanas)
  useKeepSelectedTabVisible(tabsRef, conPestanas, grupo)

  // A world without a crew sheet (Stormlight) has no such section
  if (!cfg.features.banda) return <Navigate to={`/campaigns/${campaignId}/home`} replace />

  const dinero = (v: number) => formatMoneda(v, cfg.moneda)

  if (b.carga === 'cargando') return <div style={page}><Spinner label="Cargando la banda…" /></div>
  if (b.carga === 'sin-acceso') {
    return (
      <div style={page}>
        <EmptyState
          icon={<Lock size={28} aria-hidden />}
          title="La banda no está a tu alcance"
          description="El director aún no la ha compartido contigo."
        />
      </div>
    )
  }
  if (b.carga === 'error' || !b.doc || !b.catalogo) {
    return (
      <div style={{ ...page, display: 'grid', gap: 12 }}>
        <ErrorMessage message="No se ha podido cargar la banda." />
        <div><Button icon={<RefreshCw size={15} aria-hidden />} onClick={b.reintentar}>Reintentar</Button></div>
      </div>
    )
  }

  const { banda, secretos } = b.doc
  const catalogo = b.catalogo
  const jugadores = (campaign?.members ?? []).filter((m) => m.role === 'player')
  const compartidaCon = b.compartidaCon ?? []
  const nombresCompartida = jugadores.filter((j) => compartidaCon.includes(j.userId)).map((j) => j.displayName)
  const misPersonajes = b.actores.filter((a) => a.tipo === 'pj').map((a) => a.nombre)

  // Never saved: the director creates it; a player it was shared with waits
  if (!b.existe) {
    return (
      <div style={page}>
        <PageHeader eyebrow="Nacidos de la bruma" title="La banda" />
        <EmptyState
          icon={<Warehouse size={28} aria-hidden />}
          title={b.esDirector ? 'La banda aún no tiene hoja' : 'El director aún no ha creado la hoja de la banda'}
          description={b.esDirector ? 'Su escala, su tesorería, su refugio con mejoras, sus trabajadores y sus contactos. Por ahora solo la verás tú.' : undefined}
          action={b.esDirector ? <Button onClick={() => setHoja('datos')}>Crear la hoja de banda</Button> : undefined}
        />
        {hoja === 'datos' && <DatosBandaSheet open onClose={() => setHoja(null)} banda={null} catalogo={catalogo} era={b.era} aplicar={b.aplicar} />}
      </div>
    )
  }

  const tipo = catalogo.tiposOrganizacion.find((t) => t.id === banda.tipoOrganizacion)
  const grupoDef = GRUPOS.find((g) => g.id === grupo) ?? GRUPOS[0]
  const secciones = grupoDef.secciones.filter((s) => s !== 'almacen' || !!catalogo.mercadoNegro)
  const recordada = ultima[grupo]
  const seccion: Seccion = recordada && secciones.includes(recordada) ? recordada : secciones[0]

  return (
    <div style={page}>
      <PageHeader
        eyebrow="La banda"
        title={banda.nombre || 'La banda'}
        subtitle={banda.concepto || tipo?.nombre}
        actions={b.esDirector ? (
          <>
            <IconButton label="Notas del director" variant="surface" onClick={() => setHoja('notas')}><Lock size={18} aria-hidden /></IconButton>
            {b.editable && <IconButton label="Editar los datos de la banda" variant="surface" onClick={() => setHoja('datos')}><Pencil size={18} aria-hidden /></IconButton>}
            <Button size="sm" variant="secondary" icon={<Share2 size={15} aria-hidden />} onClick={() => setHoja('compartir')}>Compartir</Button>
          </>
        ) : undefined}
      />

      {/* Who sees it: the director knows who it is shared with; a player knows as whom they act */}
      <p style={{ ...textoSuave, display: 'flex', alignItems: 'center', gap: 6, marginTop: -12, marginBottom: 14 }}>
        {b.esDirector ? (
          nombresCompartida.length
            ? <><Eye size={15} aria-hidden /> La comparten: {nombresCompartida.join(', ')}</>
            : <><EyeOff size={15} aria-hidden /> Oculta: solo la ves tú</>
        ) : (
          <><Eye size={15} aria-hidden /> {misPersonajes.length ? `Actúas como ${misPersonajes.join(' o ')}` : 'Necesitas un personaje en la campaña para actuar'}</>
        )}
        {b.guardando && <span style={{ marginLeft: 'auto', fontSize: fs.xs, color: c.subtle }}>Guardando…</span>}
      </p>

      {b.versionNueva && (
        <p role="status" style={{ ...textoSuave, padding: '10px 12px', borderRadius: radius.md, background: tone.topacio.bg, border: `1px solid ${tone.topacio.border}`, marginBottom: 12 }}>
          Esta hoja se guardó con una versión más nueva de la app: recarga la página para poder cambiarla.
        </p>
      )}
      {b.aviso && (
        <div
          role={b.aviso.tono === 'error' ? 'alert' : 'status'}
          style={{
            display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 12px', borderRadius: radius.md, marginBottom: 12,
            background: tone[b.aviso.tono === 'error' ? 'rubi' : 'zafiro'].bg, border: `1px solid ${tone[b.aviso.tono === 'error' ? 'rubi' : 'zafiro'].border}`,
          }}
        >
          <p style={{ ...textoSuave, color: c.text, flex: 1 }}>{b.aviso.texto}</p>
          <Button size="sm" variant="ghost" onClick={b.cerrarAviso}>Cerrar</Button>
        </div>
      )}

      <CabeceraBanda
        banda={banda}
        catalogo={catalogo}
        era={b.era}
        editable={b.editable}
        puedeActuar={b.puedeActuar}
        dinero={dinero}
        imagenDinero={monedaImagen(cfg.moneda, b.era)}
        onAjustar={setPista}
        onDinero={() => setHoja('dinero')}
        onSemanas={() => setHoja('semanas')}
        aplicar={b.aplicar}
      />

      <div style={{ marginTop: 18 }}>
        <div ref={tabsRef} style={{ position: 'relative' }}>
          <Tabs<Grupo>
            idPrefix={ID_PREFIX}
            ariaLabel="Secciones de la banda"
            value={grupo}
            onChange={setGrupo}
            stretch
            size={wide ? 'md' : 'sm'}
            tabs={GRUPOS.map((g) => ({ id: g.id, label: g.label, icon: wide ? <g.icon size={16} aria-hidden /> : undefined }))}
          />
          {fades.start && <span aria-hidden style={fadeEdge('left')} />}
          {fades.end && <span aria-hidden style={fadeEdge('right')} />}
        </div>
        <TabPanel idPrefix={ID_PREFIX} id={grupo} style={{ paddingTop: 12 }}>
          {secciones.length > 1 && (
            <Segmented<Seccion>
              ariaLabel={`Sección de ${grupoDef.label}`}
              size="sm"
              value={seccion}
              onChange={(s) => setUltima((u) => ({ ...u, [grupo]: s }))}
              options={secciones.map((s) => ({ value: s, label: NOMBRE_SECCION[s] }))}
              style={{ marginBottom: 14 }}
            />
          )}
          {seccion === 'mapa' && <PanelMapa banda={banda} secretos={b.esDirector ? secretos : null} editable={b.editable} aplicar={b.aplicar} />}
          {seccion === 'sucedido' && <PanelHistoria banda={banda} editable={b.editable} aplicar={b.aplicar} />}
          {seccion === 'refugio' && (
            <PanelRefugio
              banda={banda} secretos={secretos} catalogo={catalogo} era={b.era} editable={b.editable} puedeActuar={b.puedeActuar}
              actores={b.actores} dinero={dinero} aplicar={b.aplicar}
            />
          )}
          {seccion === 'metas' && (
            <PanelMetas banda={banda} secretos={b.esDirector ? secretos : null} catalogo={catalogo} era={b.era} editable={b.editable} actores={b.actores} aplicar={b.aplicar} />
          )}
          {seccion === 'cartel' && (
            <PanelCartel
              banda={banda} secretos={b.esDirector ? secretos : null} editable={b.editable} puedeActuar={b.puedeActuar} dinero={dinero} aplicar={b.aplicar}
              campaignId={cId}
            />
          )}
          {seccion === 'calendario' && (
            <PanelCalendario
              doc={b.doc} secretos={b.esDirector ? secretos : null} editable={b.editable} campaignId={cId} crearCtx={b.ctx} aplicar={b.aplicar}
            />
          )}
          {seccion === 'almacen' && catalogo.mercadoNegro && (
            <PanelAlmacen
              doc={b.doc} catalogo={catalogo} era={b.era} campaignId={cId} editable={b.editable} puedeActuar={b.puedeActuar}
              actores={b.actores} personajes={b.personajes} dinero={dinero} aplicar={b.aplicar}
              entrarAlmacen={b.entrarAlmacen} sacarAlmacen={b.sacarAlmacen}
            />
          )}
          {seccion === 'trabajadores' && (
            <PanelTrabajadores
              banda={banda} secretos={secretos} catalogo={catalogo} era={b.era} editable={b.editable} puedeActuar={b.puedeActuar}
              actores={b.actores} dinero={dinero} aplicar={b.aplicar}
            />
          )}
          {seccion === 'contactos' && (
            <PanelContactos banda={banda} secretos={b.esDirector ? secretos : null} catalogo={catalogo} era={b.era} editable={b.editable} aplicar={b.aplicar} />
          )}
          {seccion === 'registro' && (
            <PanelRegistro banda={banda} privados={b.esDirector ? secretos.registro : []} sucesos={b.esDirector ? secretos.sucesos : []} editable={b.editable} dinero={dinero} aplicar={b.aplicar} />
          )}
        </TabPanel>
      </div>

      {hoja === 'datos' && <DatosBandaSheet open onClose={() => setHoja(null)} banda={banda} catalogo={catalogo} era={b.era} aplicar={b.aplicar} />}
      {hoja === 'compartir' && (
        <CompartirSheet open onClose={() => setHoja(null)} jugadores={jugadores} compartidaCon={compartidaCon} compartir={b.compartir} />
      )}
      {hoja === 'notas' && (
        <NotasSecretasSheet open onClose={() => setHoja(null)} notas={secretos.notas} guardar={(texto) => b.aplicar(guardarNotasSecretas(texto))} />
      )}
      {hoja === 'dinero' && (
        <DineroSheet
          onClose={() => setHoja(null)} banda={banda} catalogo={catalogo} era={b.era} esDirector={b.esDirector} actores={b.actores}
          personajes={b.personajes} dinero={dinero} aplicar={b.aplicar} aportar={b.aportar}
        />
      )}
      {hoja === 'semanas' && b.ctx && (
        <SemanasSheet onClose={() => setHoja(null)} doc={b.doc} catalogo={catalogo} era={b.era} crearCtx={b.ctx} dinero={dinero} aplicar={b.aplicar} />
      )}
      {pista && <AjusteSheet key={pista} pista={pista} onClose={() => setPista(null)} banda={banda} catalogo={catalogo} era={b.era} aplicar={b.aplicar} />}
    </div>
  )
}
