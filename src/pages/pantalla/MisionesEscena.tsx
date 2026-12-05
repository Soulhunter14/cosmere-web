/**
 * «Misiones de esta escena»: the side missions a scene of the session can open (`mision:` lines). Each one shows its state (worked out
 * from its scenes and its notice on the crew's board) and has «Activar misión»: a confirmation sheet that publishes the mission on the
 * board of La banda (a new notice, its draft, or the one already there), links it with a goal milestone, lets the crew take it on at
 * once, adds its scenes from the reserve after the current scene and notes it in the log. Spec: docs/pantalla-director/misiones-activar.md
 */
import { useState, type CSSProperties } from 'react'
import { Flag, ListPlus, Megaphone } from 'lucide-react'
import { Button, ErrorMessage, Field, Input, Select, Sheet, Switch, Textarea } from '../../components/ui'
import { c, eyebrow, font, fs, pill, radius, tone } from '../../theme'
import { usePantalla } from './contexto'
import { anotar, nuevoId } from './estado'
import { leerEscena, tituloDe } from './guion'
import { pasarASesion, situacionMision } from './reserva'
import { ESTADO_MISION, estadoMision, tituloAvisoDe } from './mision'
import { useBandaPantalla } from './bandaPantalla'
import { useBanda } from '../banda/useBanda'
import { avisoCerrado, nuevoId as nuevoIdBanda } from '../banda/estado'
import { aceptarAviso, guardarBorrador, publicarAviso, vincularMision, type DatosAviso, type OpBanda } from '../banda/operaciones'
import { avisoDeMision, enlaceDeValor, hitosElegibles, valorHito } from '../banda/misiones'
import { ESTADO_AVISO, useEjecutar } from '../banda/etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
const escenas = (n: number) => `${n} escena${n === 1 ? '' : 's'}`
const recuadro: CSSProperties = { ...stack(10), padding: 12, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }
const subtitulo: CSSProperties = { ...eyebrow, color: c.subtle, display: 'flex', alignItems: 'center', gap: 6 }

export function MisionesEscena({ misiones, onVer }: {
  /** Groups of the missions, as the scene writes them */
  misiones: string[]
  /** Shows a scene of the session (the first one added) */
  onVer: (id: string) => void
}) {
  const { estado, cId } = usePantalla()
  const banda = useBandaPantalla(cId)
  const [activando, setActivando] = useState<string | null>(null)

  return (
    <section aria-labelledby="misiones-escena" style={{ ...stack(10), padding: 14, borderRadius: radius.lg, background: c.s2, border: `1px solid ${tone.gold.border}` }}>
      <h3 id="misiones-escena" style={{ ...eyebrow, color: tone.gold.fg, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Flag size={14} aria-hidden />
        Misiones de esta escena
      </h3>
      <ul style={{ ...listReset, ...stack(8) }}>
        {misiones.map((grupo) => {
          const s = situacionMision(estado, grupo)
          const aviso = banda ? avisoDeMision(banda.banda, banda.secretos, grupo) : null
          const est = ESTADO_MISION[estadoMision(s, aviso)]
          const detalle = s.enReserva.length > 0 ? ` · ${escenas(s.enReserva.length)} en la reserva` : s.enSesion.length > 0 ? ` · ${escenas(s.enSesion.length)}` : ''
          return (
            <li key={grupo} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0, ...stack(4) }}>
                <span style={{ fontFamily: font.display, fontSize: fs.md, fontWeight: 600, lineHeight: 1.25, color: c.text }}>{grupo}</span>
                <span style={{ ...pill(tone[est.tono]), fontSize: fs.xs, alignSelf: 'flex-start' }}>{est.label}{detalle}</span>
              </div>
              <Button size="sm" variant="gold" icon={<Flag size={15} aria-hidden />} onClick={() => setActivando(grupo)}>
                Activar misión
              </Button>
            </li>
          )
        })}
      </ul>
      {activando && <HojaActivarMision key={activando} grupo={activando} onClose={() => setActivando(null)} onVer={onVer} />}
    </section>
  )
}

/** What the board part of the sheet will do, from the notice linked with the mission */
type PlanCartel = 'nuevo' | 'borrador' | 'publicado' | 'aceptado' | 'sin-banda'

/**
 * Confirms that the heroes take a side mission on. The crew sheet is changed first (its validation stops everything when it does not
 * fit); then the screen. Doing it again finds the notice already there and the scenes already in the session, so nothing doubles.
 */
function HojaActivarMision({ grupo, onClose, onVer }: { grupo: string; onClose: () => void; onVer: (id: string) => void }) {
  const { estado, actualizar, ultimoDiario, cId } = usePantalla()
  const b = useBanda(cId)
  const { error, ejecutar } = useEjecutar(b.aplicar)
  const s = situacionMision(estado, grupo)
  const doc = b.carga === 'lista' && b.existe && b.editable ? b.doc : null
  const vinculado = doc ? avisoDeMision(doc.banda, doc.secretos, grupo) : null
  // A closed notice is history: the mission comes back with a new one
  const vigente = vinculado && (vinculado.borrador || !avisoCerrado(vinculado.aviso)) ? vinculado : null
  const plan: PlanCartel = !doc ? 'sin-banda' : !vigente ? 'nuevo' : vigente.borrador ? 'borrador' : vigente.aviso.estado === 'aceptado' ? 'aceptado' : 'publicado'

  const [idNuevo] = useState(() => nuevoIdBanda())
  const [publicar, setPublicar] = useState(true)
  const [acepta, setAcepta] = useState(true)
  const [conEscenas, setConEscenas] = useState(true)
  const [hito, setHito] = useState(() => valorHito(vigente?.aviso.hito ?? null))
  const [titulo, setTitulo] = useState(() => tituloAvisoDe(grupo))
  const [texto, setTexto] = useState('')
  const [origenContacto, setOrigenContacto] = useState<string | null>(null)
  const [origenTexto, setOrigenTexto] = useState('')
  const [recompensa, setRecompensa] = useState('')
  const [obligatorio, setObligatorio] = useState(false)
  const [hecho, setHecho] = useState<{ texto: string; id: string | null } | null>(null)

  const actualId = estado.escenaActual?.origen === 'propia' ? estado.escenaActual.escenaId : null
  const actual = actualId ? estado.escenasPropias.find((e) => e.id === actualId) : undefined
  const donde = actual ? `tras «${tituloDe(actual)}»` : 'al final de la sesión'
  const anadir = conEscenas && s.enReserva.length > 0
  const conCartel = plan !== 'sin-banda' && plan !== 'aceptado' && publicar
  const gruposHito = doc ? hitosElegibles(doc.banda.metas, vigente?.aviso.hito ?? null) : []
  const faltaTitulo = plan === 'nuevo' && publicar && !titulo.trim()

  /** The board: a new notice or the draft goes up, linked with the mission and the milestone; the crew may take it on at once */
  const opCartel = (): OpBanda | null => {
    if (!doc || plan === 'sin-banda') return null
    const enlace = enlaceDeValor(hito)
    if (plan === 'aceptado') return vincularMision(vigente!.aviso.id, grupo, enlace)
    if (!publicar) return vigente ? vincularMision(vigente.aviso.id, grupo, enlace) : null
    const id = vigente?.aviso.id ?? idNuevo
    return (d0, ctx) => {
      let d = d0
      if (plan === 'nuevo') {
        const datos: DatosAviso = {
          tipo: 'encargo', titulo, texto, origenContacto, origenTexto, lugar: '', recompensa, pago: null, obligatorio,
          diaLimite: null, plazoVisible: false, hito: enlace,
        }
        d = guardarBorrador(datos, { verdad: null, notas: '', siCaduca: '', mision: grupo }, id)(d, ctx)
      }
      d = vincularMision(id, grupo, enlace)(d, ctx)
      if (plan !== 'publicado') d = publicarAviso(id)(d, ctx)
      if (acepta) d = aceptarAviso(id)(d, ctx)
      return d
    }
  }

  const activar = () => {
    const op = opCartel()
    let ok = true
    if (op) {
      ok = false
      ejecutar(op, () => { ok = true })
    }
    if (!ok) return
    let primera: string | null = null
    const ids = s.enReserva.map((e) => e.id)
    actualizar((x) => {
      if (anadir) primera = pasarASesion(x, ids, nuevoId)[0] ?? null
      anotar(x, { tipo: 'avance', etiqueta: 'Misión activada', texto: conCartel ? `${grupo} (en el Cartel de la banda)` : grupo }, ultimoDiario)
    })
    const partes = [
      conCartel && (acepta ? 'en el Cartel, en curso' : 'publicada en el Cartel'),
      anadir && `${escenas(ids.length)} ${ids.length === 1 ? 'añadida' : 'añadidas'} a la sesión ${donde}`,
    ].filter(Boolean)
    setHecho({ texto: `«${grupo}» activada${partes.length ? `: ${partes.join('; ')}` : ''}. Anotada en la bitácora.`, id: primera })
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={hecho ? 'Misión activada' : `Activar «${grupo}»`}
      description={hecho ? undefined : 'Los héroes se meten en esta misión secundaria. Queda anotado en la bitácora.'}
      maxWidth={560}
      footer={hecho ? (
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>
          {hecho.id && (
            <Button size="lg" style={{ flex: 1 }} onClick={() => { const id = hecho.id; onClose(); if (id) onVer(id) }}>Ir a la escena</Button>
          )}
        </>
      ) : (
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button variant="gold" size="lg" style={{ flex: 1 }} icon={<Flag size={16} aria-hidden />} onClick={activar} disabled={faltaTitulo || b.carga === 'cargando'}>
            Activar misión
          </Button>
        </>
      )}
    >
      {hecho ? (
        <div style={stack(10)}>
          <p role="status" style={{ padding: '10px 12px', borderRadius: radius.md, background: tone.esmeralda.bg, border: `1px solid ${tone.esmeralda.border}`, fontSize: fs.sm, color: c.text }}>
            {hecho.texto}
          </p>
          {b.guardando && <p style={{ fontSize: fs.xs, color: c.muted }}>Guardando la banda…</p>}
          {b.aviso && <ErrorMessage message={b.aviso.texto} />}
        </div>
      ) : (
        <div style={stack(14)}>
          {b.carga === 'cargando' && plan === 'sin-banda' ? (
            <p style={{ fontSize: fs.sm, color: c.muted }}>Cargando la banda…</p>
          ) : (
            <CartelMision
              plan={plan}
              aviso={vigente?.aviso.titulo ?? ''}
              cerradoAntes={!!vinculado && !vigente ? `${vinculado.aviso.titulo} (${ESTADO_AVISO[vinculado.aviso.estado].label})` : ''}
              publicar={publicar} setPublicar={setPublicar}
              acepta={acepta} setAcepta={setAcepta}
              hito={hito} setHito={setHito} gruposHito={gruposHito}
              nuevo={{ titulo, setTitulo, texto, setTexto, origenContacto, setOrigenContacto, origenTexto, setOrigenTexto, recompensa, setRecompensa, obligatorio, setObligatorio }}
              contactos={doc?.banda.contactos ?? []}
              sinBanda={b.carga !== 'cargando' && plan === 'sin-banda'}
            />
          )}

          <div style={recuadro}>
            <p style={subtitulo}><ListPlus size={14} aria-hidden /> Escenas</p>
            {s.enReserva.length > 0 ? (
              <>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minHeight: 44, fontSize: fs.sm, color: c.text, cursor: 'pointer' }}>
                  <input type="checkbox" checked={conEscenas} onChange={(ev) => setConEscenas(ev.target.checked)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--brand)' }} />
                  <span>Añadir sus {escenas(s.enReserva.length)} de la reserva a la sesión, {donde}.</span>
                </label>
                <ol style={{ ...stack(4), margin: 0, paddingLeft: 40, fontSize: fs.sm, color: c.muted }}>
                  {s.enReserva.map((e) => <li key={e.id}>{leerEscena(e.md).titulo}</li>)}
                </ol>
              </>
            ) : (
              <p style={{ fontSize: fs.sm, color: c.muted }}>
                {s.enSesion.length > 0
                  ? `Sus escenas ya están en la sesión (${escenas(s.enSesion.length)}).`
                  : s.archivadas.length > 0
                    ? s.archivadas.every((e) => e.omitida)
                      ? 'Sus escenas se omitieron en una sesión anterior.'
                      : 'Sus escenas ya se jugaron en una sesión anterior.'
                    : 'No hay escenas de esta misión en la reserva.'}
              </p>
            )}
          </div>
          {error && <ErrorMessage message={error} />}
        </div>
      )}
    </Sheet>
  )
}

interface CamposNuevo {
  titulo: string; setTitulo: (v: string) => void
  texto: string; setTexto: (v: string) => void
  origenContacto: string | null; setOrigenContacto: (v: string | null) => void
  origenTexto: string; setOrigenTexto: (v: string) => void
  recompensa: string; setRecompensa: (v: string) => void
  obligatorio: boolean; setObligatorio: (v: boolean) => void
}

/** The board part of «Activar misión»: what happens to the mission's notice, the milestone it serves and whether the crew takes it on */
function CartelMision({
  plan, aviso, cerradoAntes, publicar, setPublicar, acepta, setAcepta, hito, setHito, gruposHito, nuevo, contactos, sinBanda,
}: {
  plan: PlanCartel
  aviso: string
  cerradoAntes: string
  publicar: boolean; setPublicar: (v: boolean) => void
  acepta: boolean; setAcepta: (v: boolean) => void
  hito: string; setHito: (v: string) => void
  gruposHito: ReturnType<typeof hitosElegibles>
  nuevo: CamposNuevo
  contactos: { id: string; nombre: string }[]
  sinBanda: boolean
}) {
  if (sinBanda) {
    return (
      <div style={recuadro}>
        <p style={subtitulo}><Megaphone size={14} aria-hidden /> Cartel de la banda</p>
        <p style={{ fontSize: fs.sm, color: c.muted }}>Esta campaña no tiene una banda que puedas editar: solo se añaden las escenas.</p>
      </div>
    )
  }
  const fila = (texto: string, checked: boolean, set: (v: boolean) => void, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
      <span style={{ fontSize: fs.sm, color: c.text }}>{texto}</span>
      <Switch checked={checked} onChange={() => set(!checked)} label={label} />
    </label>
  )
  return (
    <div style={recuadro}>
      <p style={subtitulo}><Megaphone size={14} aria-hidden /> Cartel de la banda</p>
      {plan === 'aceptado' && <p style={{ fontSize: fs.sm, color: c.text }}>«{aviso}» ya está en el Cartel, en curso: la banda lo aceptó.</p>}
      {plan === 'publicado' && (
        <>
          <p style={{ fontSize: fs.sm, color: c.text }}>«{aviso}» ya está publicado en el Cartel; la banda aún no lo ha aceptado.</p>
          {fila('La banda ya la acepta (pasa a «En curso»)', acepta, setAcepta, 'La banda ya la acepta')}
        </>
      )}
      {plan === 'borrador' && (
        <>
          {fila(`Publicar el borrador «${aviso}»`, publicar, setPublicar, 'Publicar el borrador')}
          {publicar && fila('La banda ya la acepta (pasa a «En curso»)', acepta, setAcepta, 'La banda ya la acepta')}
        </>
      )}
      {plan === 'nuevo' && (
        <>
          {cerradoAntes && <p style={{ fontSize: fs.xs, color: c.muted }}>Su aviso anterior está cerrado: {cerradoAntes}.</p>}
          {fila('Publicar un aviso nuevo', publicar, setPublicar, 'Publicar un aviso nuevo')}
          {publicar && (
            <>
              <Field label="Título del encargo">
                <Input value={nuevo.titulo} onChange={(e) => nuevo.setTitulo(e.target.value)} maxLength={80} />
              </Field>
              <Field label="Qué se cuenta" hint="El gancho, como lo cuenta quien lo ofrece. Lo leen los jugadores.">
                <Textarea value={nuevo.texto} onChange={(e) => nuevo.setTexto(e.target.value)} rows={2} />
              </Field>
              <Field label="Quién lo ofrece">
                <Select value={nuevo.origenContacto ?? ''} onChange={(e) => nuevo.setOrigenContacto(e.target.value || null)}>
                  <option value="">Otra persona (escríbela abajo)</option>
                  {contactos.map((ct) => <option key={ct.id} value={ct.id}>{ct.nombre}</option>)}
                </Select>
              </Field>
              {!nuevo.origenContacto && (
                <Field label="Otra persona">
                  <Input value={nuevo.origenTexto} onChange={(e) => nuevo.setOrigenTexto(e.target.value)} placeholder="Sket, el apostador" maxLength={80} />
                </Field>
              )}
              <Field label="Recompensa anunciada">
                <Input value={nuevo.recompensa} onChange={(e) => nuevo.setRecompensa(e.target.value)} maxLength={120} />
              </Field>
              {fila('Obligatorio (no la pueden rechazar)', nuevo.obligatorio, nuevo.setObligatorio, 'Aviso obligatorio')}
              {fila('La banda ya la acepta (pasa a «En curso»)', acepta, setAcepta, 'La banda ya la acepta')}
              <p style={{ fontSize: fs.xs, color: c.muted }}>El resto (lugar, pago, plazo, notas) se completa luego en La banda › Cartel.</p>
            </>
          )}
        </>
      )}
      {gruposHito.length > 0 && (plan !== 'nuevo' || publicar) && (plan !== 'borrador' || publicar) && (
        <Field label="Hito de una meta" hint="El hito al que sirve esta misión. Lo ven los jugadores en el aviso.">
          <Select value={hito} onChange={(e) => setHito(e.target.value)}>
            <option value="">Ninguno</option>
            {gruposHito.map((g) => (
              <optgroup key={g.meta.id} label={g.meta.titulo}>
                {g.hitos.map((h) => <option key={h.id} value={valorHito({ metaId: g.meta.id, hitoId: h.id })}>{h.texto || 'Hito sin nombre'}</option>)}
              </optgroup>
            ))}
          </Select>
        </Field>
      )}
    </div>
  )
}
