/**
 * Everything related with a side mission, for the reserve: its state, its notice on the crew's board (with the goal milestone it serves),
 * its events on the calendar and where its scenes are; and the director's actions to prepare, edit or link its notice. A mission is the
 * `# Grupo` of its scenes; the crew sheet links to it from the notice's and the event's private part. Spec:
 * docs/pantalla-director/misiones-activar.md §4 (T8)
 */
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Link2, Megaphone, Pencil, Plus } from 'lucide-react'
import { Badge, Button, ErrorMessage, Field, Select, Sheet, Spinner } from '../../components/ui'
import { c, fs, pill, tone } from '../../theme'
import { usePantalla } from './contexto'
import { situacionMision } from './reserva'
import { ESTADO_MISION, estadoMision, tituloAvisoDe } from './mision'
import { insigniaEvento } from './TarjetaBanda'
import { avisoCerrado, type Aviso, type AvisoPrivado, type BandaEstado, type BandaSecretos } from '../banda/estado'
import { eventosDeMision } from '../banda/calendario'
import { avisoDeMision, claveMision, enlaceDeValor, hitosElegibles, textoHito, valorHito } from '../banda/misiones'
import { vincularMision } from '../banda/operaciones'
import { ESTADO_AVISO, useEjecutar } from '../banda/etiquetas'
import { AvisoSheet } from '../banda/hojasCartel'
import { useBanda } from '../banda/useBanda'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const fila: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: fs.sm, color: c.text }
const rotulo: CSSProperties = { fontSize: fs.xs, fontWeight: 650, color: c.subtle, minWidth: 72 }
const escenas = (n: number) => `${n} escena${n === 1 ? '' : 's'}`

export type DatosBanda = { banda: BandaEstado; secretos: BandaSecretos }

/**
 * Missions the crew sheet knows (a notice or an event linked with them) whose scenes are no longer in the reserve: the reserve lists them
 * under «Activas y cerradas». In the order the board and the calendar have them, without repeats
 */
export function misionesFueraDeReserva(d: DatosBanda, gruposReserva: string[]): string[] {
  const vistas = new Set(gruposReserva.map(claveMision).filter(Boolean))
  const fuera: string[] = []
  const anadir = (m: string) => {
    const k = claveMision(m)
    if (!k || vistas.has(k)) return
    vistas.add(k)
    fuera.push(m.trim())
  }
  for (const a of [...d.secretos.borradores, ...d.banda.cartel]) anadir(d.secretos.cartel[a.id]?.mision ?? '')
  for (const p of Object.values(d.secretos.calendario.privados)) anadir(p.mision)
  return fuera
}

type Accion = { tipo: 'nuevo' } | { tipo: 'editar'; aviso: Aviso; borrador: boolean } | { tipo: 'vincular' }

/** The «Relacionado» block of a mission: state, notice, milestone, calendar and scenes, with the director's actions on the notice */
export function RelacionMision({ grupo, datos }: { grupo: string; datos: DatosBanda | null }) {
  const { estado, cId } = usePantalla()
  const [accion, setAccion] = useState<Accion | null>(null)
  const s = situacionMision(estado, grupo)
  const am = datos ? avisoDeMision(datos.banda, datos.secretos, grupo) : null
  const est = ESTADO_MISION[estadoMision(s, am)]
  const eventos = datos ? eventosDeMision(datos.banda, datos.secretos, grupo) : []
  const hito = am ? textoHito(datos!.banda.metas, am.aviso.hito) : ''
  const vigente = am && (am.borrador || !avisoCerrado(am.aviso)) ? am : null
  const sesion = [
    s.enSesion.length > 0 && `${escenas(s.enSesion.length)} en la sesión`,
    s.archivadas.length > 0 && `${escenas(s.archivadas.length)} ya ${s.archivadas.length === 1 ? 'jugada' : 'jugadas'}`,
  ].filter(Boolean).join(' · ')

  return (
    <div style={stack(6)}>
      <span style={{ ...pill(tone[est.tono]), fontSize: fs.xs, alignSelf: 'flex-start' }}>{est.label}</span>
      {datos && (
        <div style={fila}>
          <span style={rotulo}>Aviso</span>
          {am ? (
            <>
              <span style={{ fontWeight: 600 }}>{am.aviso.titulo}</span>
              <Badge tone={am.borrador ? 'cuarzo' : ESTADO_AVISO[am.aviso.estado].tono}>{am.borrador ? 'Borrador' : ESTADO_AVISO[am.aviso.estado].label}</Badge>
              <Link to={`/campaigns/${cId}/banda?pestana=cartel`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: c.brand, minHeight: 32 }}>
                Ver en el Cartel <ArrowRight size={14} aria-hidden />
              </Link>
            </>
          ) : (
            <span style={{ color: c.muted }}>Sin aviso en el Cartel</span>
          )}
        </div>
      )}
      {hito && (
        <div style={fila}><span style={rotulo}>Hito</span><span>{hito}</span></div>
      )}
      {eventos.length > 0 && (
        <div style={fila}>
          <span style={rotulo}>Calendario</span>
          {eventos.map((v) => {
            const ins = insigniaEvento(v, datos!.banda.calendario)
            return <Badge key={v.evento.id} tone={ins.tono}>{v.evento.titulo}: {ins.texto}</Badge>
          })}
        </div>
      )}
      {sesion && (
        <div style={fila}><span style={rotulo}>Escenas</span><span>{sesion}</span></div>
      )}
      {datos && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {vigente ? (
            <Button size="sm" variant="ghost" icon={<Pencil size={14} aria-hidden />} onClick={() => setAccion({ tipo: 'editar', aviso: vigente.aviso, borrador: vigente.borrador })}>
              Editar aviso
            </Button>
          ) : (
            <Button size="sm" variant="ghost" icon={<Plus size={14} aria-hidden />} onClick={() => setAccion({ tipo: 'nuevo' })}>Preparar aviso</Button>
          )}
          <Button size="sm" variant="ghost" icon={<Link2 size={14} aria-hidden />} onClick={() => setAccion({ tipo: 'vincular' })}>Vincular aviso</Button>
        </div>
      )}
      {accion && <HojasAvisoMision grupo={grupo} accion={accion} onClose={() => setAccion(null)} />}
    </div>
  )
}

/** The sheets of a mission's notice, with the crew sheet loaded only while one is open */
function HojasAvisoMision({ grupo, accion, onClose }: { grupo: string; accion: Accion; onClose: () => void }) {
  const { cId } = usePantalla()
  const b = useBanda(cId)
  if (b.carga !== 'lista' || !b.doc || !b.existe || !b.editable) {
    return (
      <Sheet open onClose={onClose} title="Aviso de la misión" footer={<Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cerrar</Button>}>
        {b.carga === 'cargando' ? <Spinner label="Cargando la banda…" /> : <p style={{ fontSize: fs.sm, color: c.muted }}>Esta campaña no tiene una banda que puedas editar.</p>}
      </Sheet>
    )
  }
  const { banda, secretos } = b.doc
  if (accion.tipo === 'vincular') return <HojaVincularAviso grupo={grupo} datos={b.doc} aplicar={b.aplicar} onClose={onClose} />
  const privadoNuevo: AvisoPrivado = { verdad: null, notas: '', siCaduca: '', diaLimite: null, mision: grupo }
  const aviso = accion.tipo === 'editar' ? accion.aviso : null
  return (
    <AvisoSheet
      aviso={aviso}
      tituloInicial={tituloAvisoDe(grupo)}
      privado={aviso ? (secretos.cartel[aviso.id] ?? privadoNuevo) : privadoNuevo}
      publicado={accion.tipo === 'editar' && !accion.borrador}
      contactos={banda.contactos}
      calendario={banda.calendario}
      metas={banda.metas}
      campaignId={cId}
      onClose={onClose}
      aplicar={b.aplicar}
    />
  )
}

/** Links a notice already written (a draft, on the board or closed) with the mission, and with a goal milestone */
function HojaVincularAviso({ grupo, datos, aplicar, onClose }: {
  grupo: string
  datos: DatosBanda
  aplicar: Parameters<typeof useEjecutar>[0]
  onClose: () => void
}) {
  const { banda, secretos } = datos
  const actual = avisoDeMision(banda, secretos, grupo)
  const opciones = [
    ...secretos.borradores.map((a) => ({ a, grupo: 'Borradores' })),
    ...banda.cartel.filter((a) => !avisoCerrado(a)).map((a) => ({ a, grupo: 'En el cartel' })),
    ...banda.cartel.filter(avisoCerrado).map((a) => ({ a, grupo: 'Archivo' })),
  ]
  const [id, setId] = useState(actual?.aviso.id ?? '')
  const elegido = opciones.find((o) => o.a.id === id)?.a ?? null
  const [hito, setHito] = useState(valorHito(actual?.aviso.hito ?? null))
  const { error, ejecutar } = useEjecutar(aplicar)
  const grupos = hitosElegibles(banda.metas, elegido?.hito ?? null)
  const misionDe = (a: Aviso) => secretos.cartel[a.id]?.mision ?? ''

  const elegir = (v: string) => {
    setId(v)
    const a = opciones.find((o) => o.a.id === v)?.a
    setHito(valorHito(a?.hito ?? null))
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Vincular un aviso con «${grupo}»`}
      description="El aviso guarda la misión en tu parte privada; el hito lo ven los jugadores."
      footer={
        <>
          {actual && (
            <Button variant="ghost" size="lg" onClick={() => ejecutar(vincularMision(actual.aviso.id, '', actual.aviso.hito), onClose)}>Quitar el enlace</Button>
          )}
          <Button variant="secondary" size="lg" style={{ flex: 1 }} onClick={onClose}>Cancelar</Button>
          <Button size="lg" style={{ flex: 1 }} disabled={!elegido} onClick={() => elegido && ejecutar(vincularMision(elegido.id, grupo, enlaceDeValor(hito)), onClose)}>
            Vincular
          </Button>
        </>
      }
    >
      <div style={stack(14)}>
        {opciones.length === 0 ? (
          <p style={{ fontSize: fs.sm, color: c.muted, display: 'flex', alignItems: 'center', gap: 6 }}><Megaphone size={14} aria-hidden /> El Cartel está vacío: prepara un aviso nuevo.</p>
        ) : (
          <Field label="Aviso">
            <Select value={id} onChange={(e) => elegir(e.target.value)}>
              <option value="">Elige un aviso</option>
              {['Borradores', 'En el cartel', 'Archivo'].map((g) => {
                const del = opciones.filter((o) => o.grupo === g)
                return del.length === 0 ? null : (
                  <optgroup key={g} label={g}>
                    {del.map(({ a }) => {
                      const m = misionDe(a)
                      return <option key={a.id} value={a.id}>{a.titulo}{m && claveMision(m) !== claveMision(grupo) ? ` (ahora: ${m})` : ''}</option>
                    })}
                  </optgroup>
                )
              })}
            </Select>
          </Field>
        )}
        {elegido && grupos.length > 0 && (
          <Field label="Hito de una meta" hint="El hito al que sirve el aviso. Lo ven los jugadores.">
            <Select value={hito} onChange={(e) => setHito(e.target.value)}>
              <option value="">Ninguno</option>
              {grupos.map((g) => (
                <optgroup key={g.meta.id} label={g.meta.titulo}>
                  {g.hitos.map((h) => <option key={h.id} value={valorHito({ metaId: g.meta.id, hitoId: h.id })}>{h.texto || 'Hito sin nombre'}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
        )}
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}
