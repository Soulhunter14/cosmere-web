/**
 * «Misiones de esta escena»: the side missions a scene of the session can open (`mision:` lines). Each one shows its state (worked out
 * from its scenes and its notice on the crew's board) and «Añadir al panel de la banda»: a confirmation sheet that publishes the mission
 * on the board of La banda (a new notice, its draft, or the one already there), links it with a goal milestone, may let the crew take it
 * on at once and notes it in the log. When the mission's guion says when it happens (`empieza:`, `repite:`, `acaba:`, `momento:`), the
 * sheet also proposes its event on the crew's calendar, linked with the notice, and gives the notice its deadline. It never touches the
 * session's scenes: the director adds them from the reserve.
 * Spec: docs/pantalla-director/misiones-activar.md, docs/pantalla-director/guion-formato.md «El calendario de una misión»
 */
import { useState, type CSSProperties } from 'react'
import { CalendarDays, Check, Flag, Megaphone } from 'lucide-react'
import { Button, ErrorMessage, Field, Input, Select, Sheet, Switch, Textarea } from '../../components/ui'
import { c, eyebrow, font, fs, pill, radius, tone } from '../../theme'
import { usePantalla } from './contexto'
import { anotar } from './estado'
import { situacionMision } from './reserva'
import { ESTADO_MISION, avisoDeGuion, calendarioDeMision, estadoMision, tituloAvisoDe } from './mision'
import { proponerEvento, textoCalendarioMision } from './calendarioMision'
import { useBandaPantalla } from './bandaPantalla'
import { CalendarioPropuesto } from './CalendarioPropuesto'
import { alAceptarDe, camposDe, datosEvento, eventoDe, type CamposCalendario } from './camposCalendario'
import { useBanda } from '../banda/useBanda'
import { avisoCerrado, eventoAbierto, nuevoId as nuevoIdBanda, type BandaCalendario } from '../banda/estado'
import { aceptarAviso, fijarPlazoAviso, guardarBorrador, publicarAviso, vincularMision, type DatosAviso, type OpBanda } from '../banda/operaciones'
import { cuandoEvento, eventosDeMision, guardarEvento, minuscula, nuevoIdEvento, privadoVacio } from '../banda/calendario'
import { diasDeSemana } from '../banda/fechas'
import { useCalendarioMundo, useCalVista } from '../banda/useCalendarioMundo'
import { avisoDeMision, enlaceDeValor, hitosElegibles, valorHito, type AvisoMision } from '../banda/misiones'
import { ESTADO_AVISO, useEjecutar } from '../banda/etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
/** Hooks need a calendar while the crew sheet loads */
const CALENDARIO_VACIO: BandaCalendario = { dia: 1, inicioSemana: 0, fechaInicio: null, eventos: [] }
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
const escenas = (n: number) => `${n} escena${n === 1 ? '' : 's'}`
const recuadro: CSSProperties = { ...stack(10), padding: 12, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }
const subtitulo: CSSProperties = { ...eyebrow, color: c.subtle, display: 'flex', alignItems: 'center', gap: 6 }

/** What the sheet will do, from the notice linked with the mission */
type PlanCartel = 'nuevo' | 'borrador' | 'publicado' | 'aceptado' | 'sin-banda'

/** The notice that still counts (a closed one is history: the mission comes back with a new one) */
const vigenteDe = (am: AvisoMision | null) => (am && (am.borrador || !avisoCerrado(am.aviso)) ? am : null)

const planDe = (vigente: AvisoMision | null): Exclude<PlanCartel, 'sin-banda'> =>
  !vigente ? 'nuevo' : vigente.borrador ? 'borrador' : vigente.aviso.estado === 'aceptado' ? 'aceptado' : 'publicado'

/** The button of a mission says whether it is already on the board, so it never looks like it would add it twice */
const BOTON: Record<Exclude<PlanCartel, 'sin-banda'>, { texto: string; ya: boolean }> = {
  nuevo: { texto: 'Añadir al panel de la banda', ya: false },
  borrador: { texto: 'Añadir al panel de la banda', ya: false },
  publicado: { texto: 'En el panel · pendiente de aceptar', ya: true },
  aceptado: { texto: 'En el panel · aceptada', ya: true },
}

export function MisionesEscena({ misiones }: {
  /** Groups of the missions, as the scene writes them */
  misiones: string[]
}) {
  const { estado, cId } = usePantalla()
  const banda = useBandaPantalla(cId)
  const mundo = useCalendarioMundo()
  const semana = diasDeSemana({ inicioSemana: 0, mundo })
  const [abierta, setAbierta] = useState<string | null>(null)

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
          const boton = BOTON[planDe(vigenteDe(aviso))]
          const cm = calendarioDeMision(s)
          return (
            <li key={grupo} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0, ...stack(4) }}>
                <span style={{ fontFamily: font.display, fontSize: fs.md, fontWeight: 600, lineHeight: 1.25, color: c.text }}>{grupo}</span>
                <span style={{ ...pill(tone[est.tono]), fontSize: fs.xs, alignSelf: 'flex-start' }}>{est.label}{detalle}</span>
                {cm && (
                  <span style={{ fontSize: fs.xs, color: c.muted, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <CalendarDays size={12} aria-hidden /> {textoCalendarioMision(cm, semana)}
                  </span>
                )}
              </div>
              <Button
                size="sm"
                variant={boton.ya ? 'secondary' : 'gold'}
                icon={boton.ya ? <Check size={15} aria-hidden /> : <Megaphone size={15} aria-hidden />}
                onClick={() => setAbierta(grupo)}
              >
                {boton.texto}
              </Button>
            </li>
          )
        })}
      </ul>
      {abierta && <HojaPanelMision key={abierta} grupo={abierta} onClose={() => setAbierta(null)} />}
    </section>
  )
}

/**
 * Puts a side mission on the crew's board. Only the crew sheet changes (its validation stops everything when it does not fit); the screen
 * only gets the log note. Doing it again finds the notice already there, so nothing doubles: then the sheet only accepts it or changes
 * its milestone.
 */
function HojaPanelMision({ grupo, onClose }: { grupo: string; onClose: () => void }) {
  const { actualizar, ultimoDiario, cId, estado } = usePantalla()
  const b = useBanda(cId)
  const { error, ejecutar } = useEjecutar(b.aplicar)
  const doc = b.carga === 'lista' && b.existe && b.editable ? b.doc : null
  const vinculado = doc ? avisoDeMision(doc.banda, doc.secretos, grupo) : null
  const vigente = vigenteDe(vinculado)
  const plan: PlanCartel = !doc ? 'sin-banda' : planDe(vigente)

  const [idNuevo] = useState(() => nuevoIdBanda())
  const [acepta, setAcepta] = useState(false)
  const [hito, setHito] = useState(() => valorHito(vigente?.aviso.hito ?? null))
  const [titulo, setTitulo] = useState(() => tituloAvisoDe(grupo))
  // «Qué se cuenta» of a new notice starts with what the guion says (`aviso:` under its `# Grupo`)
  const [texto, setTexto] = useState(() => (planDe(vigente) === 'nuevo' ? avisoDeGuion(situacionMision(estado, grupo)) : ''))
  const [origenContacto, setOrigenContacto] = useState<string | null>(null)
  const [origenTexto, setOrigenTexto] = useState('')
  const [recompensa, setRecompensa] = useState('')
  const [obligatorio, setObligatorio] = useState(false)
  const [hecho, setHecho] = useState<string | null>(null)

  const publica = plan === 'nuevo' || plan === 'borrador'
  const gruposHito = doc ? hitosElegibles(doc.banda.metas, vigente?.aviso.hito ?? null) : []
  const faltaTitulo = plan === 'nuevo' && !titulo.trim()

  // The crew's calendar: the event the guion's lines propose, while the mission has no pending event yet (doing it again adds nothing)
  const cm = calendarioDeMision(situacionMision(estado, grupo))
  const [idEvento] = useState(() => nuevoIdEvento())
  const [camposCal, setCamposCal] = useState<CamposCalendario | null>(null)
  const yaEnCalendario = doc ? eventosDeMision(doc.banda, doc.secretos, grupo).filter((v) => eventoAbierto(v.evento)) : []
  const calendario = useCalVista(doc?.banda.calendario ?? CALENDARIO_VACIO)
  const propuesta = doc && cm && plan !== 'sin-banda' ? proponerEvento(cm, calendario.dia, calendario) : null
  const cal = camposCal ?? (propuesta ? camposDe(propuesta) : null)
  /** Counting from the acceptance only makes sense while the crew still has to accept it */
  const puedeContarAlAceptar = propuesta?.alAceptar != null && plan !== 'aceptado'
  const calendarioNuevo = !!(doc && cal && propuesta && yaEnCalendario.length === 0 && cal.anadir)

  /** The event on the calendar, linked with the notice, and the notice's deadline when the mission runs out */
  const opCalendario = (idAviso: string, tituloEvento: string): OpBanda | null => {
    if (!doc || !cal || !calendarioNuevo) return null
    const datos = datosEvento(cal, tituloEvento, { tipo: 'aviso', id: idAviso })
    const alAceptar = puedeContarAlAceptar && cal.alAceptar && propuesta ? alAceptarDe(propuesta, datos, calendario) : null
    return (d0, ctx) => {
      const d = guardarEvento(datos, { ...privadoVacio(), mision: grupo, alAceptar }, idEvento, !cal.visible)(d0, ctx)
      return datos.hasta !== null ? fijarPlazoAviso(idAviso, datos.hasta)(d, ctx) : d
    }
  }

  /** The board: a new notice or the draft goes up, linked with the mission and the milestone; the crew may take it on at once */
  const opCartel = (): OpBanda | null => {
    if (!doc || plan === 'sin-banda') return null
    const enlace = enlaceDeValor(hito)
    const id = vigente?.aviso.id ?? idNuevo
    const calendario = opCalendario(id, plan === 'nuevo' ? titulo : vigente?.aviso.titulo ?? titulo)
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
      // Before publishing: the board checks the deadline is not behind
      if (calendario) d = calendario(d, ctx)
      if (publica) d = publicarAviso(id)(d, ctx)
      if (acepta && plan !== 'aceptado') d = aceptarAviso(id)(d, ctx)
      return d
    }
  }

  const guardar = () => {
    const op = opCartel()
    if (!op) return
    let ok = false
    ejecutar(op, () => { ok = true })
    if (!ok) return
    const estadoFinal = acepta || plan === 'aceptado' ? 'aceptada' : 'pendiente de aceptar'
    const enCalendario = calendarioNuevo && doc && cal ? ` En el calendario: ${minuscula(cuandoEvento(eventoDe(datosEvento(cal, '', null)), calendario))}.` : ''
    if (publica) {
      actualizar((x) => {
        anotar(x, { tipo: 'avance', etiqueta: 'Misión en el Cartel', texto: `${grupo} (${estadoFinal})` }, ultimoDiario)
      })
      setHecho(`«${grupo}» está en el panel de la banda, ${estadoFinal}. Anotada en la bitácora.${enCalendario} Sus escenas se pasan a la sesión desde la Reserva.`)
    } else {
      setHecho(`«${grupo}» sigue en el panel de la banda, ${estadoFinal}.${enCalendario}`)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={hecho ? 'Panel de la banda' : publica ? `Añadir «${grupo}» al panel de la banda` : `«${grupo}» en el panel de la banda`}
      description={hecho || !publica ? undefined : 'Se publica en el Cartel de La banda y se anota en la bitácora. Las escenas no cambian: las pasas tú desde la Reserva.'}
      maxWidth={560}
      footer={hecho || plan === 'sin-banda' ? (
        <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>
      ) : (
        <>
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button variant="gold" size="lg" style={{ flex: 1 }} icon={<Megaphone size={16} aria-hidden />} onClick={guardar} disabled={faltaTitulo || b.carga === 'cargando'}>
            {publica ? 'Añadir al panel' : 'Guardar'}
          </Button>
        </>
      )}
    >
      {hecho ? (
        <div style={stack(10)}>
          <p role="status" style={{ padding: '10px 12px', borderRadius: radius.md, background: tone.esmeralda.bg, border: `1px solid ${tone.esmeralda.border}`, fontSize: fs.sm, color: c.text }}>
            {hecho}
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
              acepta={acepta} setAcepta={setAcepta}
              hito={hito} setHito={setHito} gruposHito={gruposHito}
              nuevo={{ titulo, setTitulo, texto, setTexto, origenContacto, setOrigenContacto, origenTexto, setOrigenTexto, recompensa, setRecompensa, obligatorio, setObligatorio }}
              contactos={doc?.banda.contactos ?? []}
            />
          )}
          {doc && cm && cal && plan !== 'sin-banda' && (
            <CalendarioPropuesto
              textoGuion={textoCalendarioMision(cm, diasDeSemana(calendario))}
              dudas={[...cm.dudas, ...(propuesta?.dudas ?? [])]}
              cal={cal}
              cambiar={(x) => setCamposCal({ ...cal, ...x })}
              calendario={calendario}
              yaEnCalendario={yaEnCalendario}
              puedeContarAlAceptar={puedeContarAlAceptar}
              textoAnadir="Añadir al calendario de la banda, enlazado con el aviso"
              deAviso
            />
          )}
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

/** The body of the sheet: what happens to the mission's notice, the milestone it serves and whether the crew takes it on */
function CartelMision({
  plan, aviso, cerradoAntes, acepta, setAcepta, hito, setHito, gruposHito, nuevo, contactos,
}: {
  plan: PlanCartel
  aviso: string
  cerradoAntes: string
  acepta: boolean; setAcepta: (v: boolean) => void
  hito: string; setHito: (v: string) => void
  gruposHito: ReturnType<typeof hitosElegibles>
  nuevo: CamposNuevo
  contactos: { id: string; nombre: string }[]
}) {
  if (plan === 'sin-banda') {
    return (
      <div style={recuadro}>
        <p style={subtitulo}><Megaphone size={14} aria-hidden /> Cartel de la banda</p>
        <p style={{ fontSize: fs.sm, color: c.muted }}>Esta campaña no tiene una banda que puedas editar: no hay panel donde añadir la misión.</p>
      </div>
    )
  }
  const fila = (texto: string, checked: boolean, set: (v: boolean) => void, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
      <span style={{ fontSize: fs.sm, color: c.text }}>{texto}</span>
      <Switch checked={checked} onChange={() => set(!checked)} label={label} />
    </label>
  )
  const filaAcepta = fila('La banda ya la acepta (si no, queda pendiente de aceptar en el Cartel)', acepta, setAcepta, 'La banda ya la acepta')
  return (
    <div style={recuadro}>
      <p style={subtitulo}><Megaphone size={14} aria-hidden /> Cartel de la banda</p>
      {plan === 'aceptado' && <p style={{ fontSize: fs.sm, color: c.text }}>«{aviso}» ya está en el panel: la banda la aceptó.</p>}
      {plan === 'publicado' && (
        <>
          <p style={{ fontSize: fs.sm, color: c.text }}>«{aviso}» ya está en el panel, pendiente de aceptar.</p>
          {filaAcepta}
        </>
      )}
      {plan === 'borrador' && (
        <>
          <p style={{ fontSize: fs.sm, color: c.text }}>Se publica tu borrador «{aviso}».</p>
          {filaAcepta}
        </>
      )}
      {plan === 'nuevo' && (
        <>
          {cerradoAntes && <p style={{ fontSize: fs.xs, color: c.muted }}>Su aviso anterior está cerrado: {cerradoAntes}.</p>}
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
          {filaAcepta}
          <p style={{ fontSize: fs.xs, color: c.muted }}>El resto (lugar, pago, plazo, notas) se completa luego en La banda › Cartel.</p>
        </>
      )}
      {gruposHito.length > 0 && (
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
