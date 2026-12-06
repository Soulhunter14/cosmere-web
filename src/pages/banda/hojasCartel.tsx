/**
 * Sheets of the «Cartel» tab: write a notice (the director: as a draft or published at once), close one in progress and add a clue.
 * Spec: docs/banda/propuesta-cartel-misiones.md §5.4.
 */
import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Button, ErrorMessage, Field, Input, Segmented, Select, Sheet, Switch, Textarea } from '../../components/ui'
import { c, fs } from '../../theme'
import { nuevoId, type Aviso, type AvisoPrivado, type BandaCalendario, type Contacto, type MetaBanda, type TipoAviso, type VerdadRumor } from './estado'
import { useMisionesPantalla } from './useMisionesPantalla'
import { enlaceDeValor, hitosElegibles, valorHito } from './misiones'
import { cuando, fechaTexto, minuscula } from './calendario'
import { useCalVista } from './useCalendarioMundo'
import {
  anadirPista, cerrarAviso, editarAviso, guardarBorrador, publicarAviso, type DatosAviso, type DatosPrivadosAviso, type OpBanda,
} from './operaciones'
import { TIPO_AVISO, VERDAD_RUMOR, leerCantidad, useEjecutar } from './etiquetas'
import { CampoCantidad } from './piezas'

const etiqueta = { fontSize: fs.sm, fontWeight: 650, color: c.text, marginBottom: 6 } as const

/** The amount as the field shows it («12,5»), or empty */
const textoImporte = (v: number | null) => (v === null ? '' : String(v).replace('.', ','))

/**
 * Writes a notice. A new one or a draft can be saved as a draft or published; a published one (or in progress) is only corrected.
 * `aviso` null = new
 */
export function AvisoSheet({ aviso, privado, publicado, contactos, calendario, metas, campaignId, tituloInicial = '', onClose, aplicar }: {
  aviso: Aviso | null
  privado: AvisoPrivado | null
  /** It is already on the board (it is corrected, not published again) */
  publicado: boolean
  contactos: Contacto[]
  /** The crew's calendar: the deadline is one of its days */
  calendario: BandaCalendario
  /** The crew's goals: the notice may serve one of their milestones */
  metas: MetaBanda[]
  /** For the missions of the GM screen the notice may belong to */
  campaignId: number
  /** Title a new notice starts with (the GM screen prepares one for a mission) */
  tituloInicial?: string
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [id] = useState(() => aviso?.id ?? nuevoId())
  const cal = useCalVista(calendario)
  const [hito, setHito] = useState(valorHito(aviso?.hito ?? null))
  const [mision, setMision] = useState(privado?.mision ?? '')
  const misiones = useMisionesPantalla(campaignId)
  const gruposHito = hitosElegibles(metas, aviso?.hito ?? null)
  const [tipo, setTipo] = useState<TipoAviso>(aviso?.tipo ?? 'encargo')
  const [titulo, setTitulo] = useState(aviso?.titulo ?? tituloInicial)
  const [texto, setTexto] = useState(aviso?.texto ?? '')
  const [origenContacto, setOrigenContacto] = useState<string | null>(aviso?.origenContacto ?? null)
  const [origenTexto, setOrigenTexto] = useState(aviso?.origenTexto ?? '')
  const [lugar, setLugar] = useState(aviso?.lugar ?? '')
  const [recompensa, setRecompensa] = useState(aviso?.recompensa ?? '')
  const [pago, setPago] = useState(textoImporte(aviso?.pago ?? null))
  const [obligatorio, setObligatorio] = useState(aviso?.obligatorio ?? false)
  const [plazo, setPlazo] = useState(privado?.diaLimite != null ? String(privado.diaLimite) : '')
  const [plazoVisible, setPlazoVisible] = useState(aviso?.diaLimite != null)
  const [verdad, setVerdad] = useState<VerdadRumor | null>(privado?.verdad ?? null)
  const [notas, setNotas] = useState(privado?.notas ?? '')
  const [siCaduca, setSiCaduca] = useState(privado?.siCaduca ?? '')
  const { error, ejecutar } = useEjecutar(aplicar)

  const datos = (): DatosAviso => {
    const importe = leerCantidad(pago)
    const dia = plazo.trim() ? Number(plazo) : null
    return {
      tipo, titulo, texto, origenContacto, origenTexto, lugar, recompensa, pago: Number.isNaN(importe) ? null : importe, obligatorio,
      diaLimite: dia === null || Number.isNaN(dia) ? null : dia, plazoVisible, hito: enlaceDeValor(hito),
    }
  }
  const priv = (): DatosPrivadosAviso => ({ verdad, notas, siCaduca, mision })

  const guardar = () => ejecutar(publicado ? editarAviso(id, datos(), priv()) : guardarBorrador(datos(), priv(), id), onClose)
  const publicar = () => ejecutar((doc, ctx) => publicarAviso(id)(guardarBorrador(datos(), priv(), id)(doc, ctx), ctx), onClose)

  return (
    <Sheet
      open
      onClose={onClose}
      title={aviso ? `Editar: ${aviso.titulo}` : 'Nuevo aviso'}
      description={publicado ? undefined : 'Un borrador solo lo ves tú hasta que lo publicas.'}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          {publicado ? (
            <Button onClick={guardar} disabled={!titulo.trim()}>Guardar</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={guardar} disabled={!titulo.trim()}>Guardar borrador</Button>
              <Button onClick={publicar} disabled={!titulo.trim()}>Publicar</Button>
            </>
          )}
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <div>
          <p style={etiqueta}>Tipo</p>
          <Segmented<TipoAviso>
            size="sm"
            ariaLabel="Tipo de aviso"
            value={tipo}
            onChange={setTipo}
            options={(Object.keys(TIPO_AVISO) as TipoAviso[]).map((t) => ({ value: t, label: TIPO_AVISO[t].label }))}
          />
        </div>
        <Field label="Título">
          <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Cobrar la deuda de Brannoc" autoFocus maxLength={80} />
        </Field>
        <Field label="Qué se cuenta" hint="El gancho, como lo cuenta quien lo ofrece. Lo leen los jugadores.">
          <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} />
        </Field>
        <Field label="Quién lo ofrece">
          <Select value={origenContacto ?? ''} onChange={(e) => setOrigenContacto(e.target.value || null)}>
            <option value="">Otra persona (escríbela abajo)</option>
            {contactos.map((ct) => <option key={ct.id} value={ct.id}>{ct.nombre}</option>)}
          </Select>
        </Field>
        {!origenContacto && (
          <Field label="Otra persona">
            <Input value={origenTexto} onChange={(e) => setOrigenTexto(e.target.value)} placeholder="Un apostador del Foso" maxLength={80} />
          </Field>
        )}
        <Field label="Lugar">
          <Input value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="El Foso, canales de Urteau" maxLength={80} />
        </Field>
        <Field label="Recompensa anunciada" hint="Lo que se promete, en texto.">
          <Input value={recompensa} onChange={(e) => setRecompensa(e.target.value)} placeholder="150 ar y un favor de Enge" maxLength={120} />
        </Field>
        <Field label="Pago a la tesorería" hint="Se ingresa al cumplirlo. Vacío: nada automático.">
          <CampoCantidad valor={pago} onCambio={setPago} placeholder="150" />
        </Field>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ display: 'grid', gap: 2 }}>
            <span style={{ fontSize: fs.base, color: c.text }}>Obligatorio</span>
            <span style={{ fontSize: fs.xs, color: c.muted }}>Los jugadores solo pueden aceptarlo, no rechazarlo. Tú sí puedes retirarlo.</span>
          </span>
          <Switch checked={obligatorio} onChange={() => setObligatorio((v) => !v)} label="Aviso obligatorio" />
        </label>
        {gruposHito.length > 0 && (
          <Field label="Hito de una meta" hint="El hito al que sirve este aviso. Lo ven los jugadores.">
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

        <div style={{ display: 'grid', gap: 14, paddingTop: 12, borderTop: `1px solid ${c.border}` }}>
          <Field
            label="Último día del plazo"
            hint={`Un día del calendario de la banda: hoy es el ${minuscula(fechaTexto(cal, cal.dia))}. Cuando pasa ese día, si nadie lo ha aceptado, caduca. Vacío: sin plazo.`}
          >
            <Input
              inputMode="numeric"
              value={plazo}
              onChange={(e) => setPlazo(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={String(calendario.dia + 7)}
            />
          </Field>
          {plazo.trim() && Number(plazo) >= 1 && (
            <p style={{ fontSize: fs.xs, color: c.muted, marginTop: -8 }}>
              {fechaTexto(cal, Number(plazo)).replace(/^./, (x) => x.toUpperCase())}, {cuando(Number(plazo), calendario.dia)}.
            </p>
          )}
          {plazo.trim() && (
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ display: 'grid', gap: 2 }}>
                <span style={{ fontSize: fs.base, color: c.text }}>Los jugadores ven el plazo</span>
                <span style={{ fontSize: fs.xs, color: c.muted }}>Si no, solo lo sabes tú y el aviso caduca sin avisar.</span>
              </span>
              <Switch checked={plazoVisible} onChange={() => setPlazoVisible((v) => !v)} label="Los jugadores ven el plazo" />
            </label>
          )}
        </div>

        <div style={{ display: 'grid', gap: 14, paddingTop: 12, borderTop: `1px solid ${c.border}` }}>
          <p style={{ fontSize: fs.sm, color: c.muted, display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} aria-hidden /> Solo tú (nunca llega a los jugadores):</p>
          <Field label="Misión de la pantalla" hint="El «# Grupo» de la misión en la pantalla del director: la Reserva y «Añadir al panel de la banda» lo enlazan con este aviso.">
            <Input value={mision} onChange={(e) => setMision(e.target.value)} list={`misiones-aviso-${id}`} placeholder="Barcaza · Reparar" maxLength={120} />
          </Field>
          <datalist id={`misiones-aviso-${id}`}>
            {misiones.map((m) => <option key={m} value={m} />)}
          </datalist>
          {tipo === 'rumor' && (
            <div>
              <p style={etiqueta}>¿Es verdad?</p>
              <Segmented<VerdadRumor | 'sin'>
                size="sm"
                ariaLabel="Si el rumor es verdad"
                value={verdad ?? 'sin'}
                onChange={(v) => setVerdad(v === 'sin' ? null : v)}
                options={[
                  { value: 'sin', label: 'Sin decidir' },
                  ...(Object.keys(VERDAD_RUMOR) as VerdadRumor[]).map((v) => ({ value: v, label: VERDAD_RUMOR[v].label })),
                ]}
              />
            </div>
          )}
          <Field label="Notas" hint="Qué hay detrás, la recompensa real…">
            <Textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} />
          </Field>
          <Field label="Si caduca o lo rechazan" hint="Te lo recuerdan «Pasar días» y «Pasar semanas» cuando caduque.">
            <Textarea value={siCaduca} onChange={(e) => setSiCaduca(e.target.value)} rows={2} />
          </Field>
        </div>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** The director closes a notice in progress: fulfilled (with the payment) or failed, and how it ended */
export function CerrarAvisoSheet({ aviso, onClose, aplicar }: { aviso: Aviso; onClose: () => void; aplicar: (op: OpBanda) => void }) {
  const [resultado, setResultado] = useState<'cumplido' | 'fallido'>('cumplido')
  const [desenlace, setDesenlace] = useState('')
  const [pago, setPago] = useState(textoImporte(aviso.pago))
  const { error, ejecutar } = useEjecutar(aplicar)
  const cerrar = () => {
    const importe = leerCantidad(pago)
    ejecutar(cerrarAviso(aviso.id, resultado, desenlace, resultado === 'cumplido' && !Number.isNaN(importe) ? importe : null), onClose)
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Cerrar: ${aviso.titulo}`}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={cerrar}>Cerrar el aviso</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Segmented<'cumplido' | 'fallido'>
          ariaLabel="Cómo acabó"
          value={resultado}
          onChange={setResultado}
          options={[{ value: 'cumplido', label: 'Cumplido' }, { value: 'fallido', label: 'Fallido' }]}
        />
        <Field label="Desenlace" hint="Lo verán los jugadores en el archivo del cartel.">
          <Textarea value={desenlace} onChange={(e) => setDesenlace(e.target.value)} rows={3} placeholder="Brannoc pagó la mitad y huyó por los muelles" />
        </Field>
        {resultado === 'cumplido' && (
          <Field label="Pago a la tesorería" hint="Vacío o 0: no entra dinero.">
            <CampoCantidad valor={pago} onCambio={setPago} placeholder="150" />
          </Field>
        )}
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}

/** Something the crew found out about a notice in progress */
export function PistaSheet({ aviso, onClose, aplicar }: { aviso: Aviso; onClose: () => void; aplicar: (op: OpBanda) => void }) {
  const [texto, setTexto] = useState('')
  const { error, ejecutar } = useEjecutar(aplicar)
  return (
    <Sheet
      open
      onClose={onClose}
      title="Añadir una pista"
      description={aviso.titulo}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(anadirPista(aviso.id, texto), onClose)} disabled={!texto.trim()}>Añadir</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Pista">
          <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Los animales llegan en barcaza, de noche" autoFocus maxLength={160} />
        </Field>
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}
