/**
 * The event a guion proposes for the crew's calendar, as the director checks and changes it before saving: shared by «Añadir al panel de
 * la banda» (a mission, linked with its notice) and «Eventos de esta escena» (an event of a scene, maybe linked with a contact).
 * Spec: docs/pantalla-director/guion-formato.md «El calendario de una misión» and «Eventos de una escena»
 */
import type { CSSProperties } from 'react'
import { CalendarDays } from 'lucide-react'
import { Field, Input, Select, Switch } from '../../components/ui'
import { c, eyebrow, fs, radius, tone } from '../../theme'
import type { MomentoDia } from '../banda/estado'
import { MOMENTO_CORTO, cuandoEvento, fechaCorta, type EventoVisto } from '../banda/calendario'
import { CampoDia } from '../banda/hojasCalendario'
import { datosEvento, eventoDe, type CalPantalla, type CamposCalendario } from './camposCalendario'

const recuadro: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, padding: 12, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }
const subtitulo: CSSProperties = { ...eyebrow, color: c.subtle, display: 'flex', alignItems: 'center', gap: 6 }

/** The crew's calendar in a sheet: what the guion says, and the event it proposes (or the ones already there) */
export function CalendarioPropuesto({
  textoGuion, dudas, cal, cambiar, calendario, yaEnCalendario, puedeContarAlAceptar, textoAnadir, deAviso,
}: {
  /** What the guion says, in words */
  textoGuion: string
  /** Lines or dates it did not understand */
  dudas: string[]
  cal: CamposCalendario
  cambiar: (x: Partial<CamposCalendario>) => void
  calendario: CalPantalla
  yaEnCalendario: EventoVisto[]
  puedeContarAlAceptar: boolean
  /** The switch to add it («Añadir al calendario de la banda, enlazado con el aviso»); null = no switch (the sheet only adds it) */
  textoAnadir: string | null
  /** It is linked with a notice, whose deadline it sets */
  deAviso: boolean
}) {
  const fila = (texto: string, checked: boolean, set: (v: boolean) => void, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
      <span style={{ fontSize: fs.sm, color: c.text }}>{texto}</span>
      <Switch checked={checked} onChange={() => set(!checked)} label={label} />
    </label>
  )
  const d = datosEvento(cal, '', null)
  const valido = Number.isInteger(d.desde) && d.desde >= 1
  const resumen = valido ? cuandoEvento(eventoDe(d), calendario) : ''
  const plazo = !deAviso ? '' : d.hasta !== null
    ? ` El plazo del aviso acaba el ${fechaCorta(calendario, d.hasta)} (los jugadores no lo ven).`
    : ' El aviso no tiene plazo: se cierra a mano.'
  return (
    <div style={recuadro}>
      <p style={subtitulo}><CalendarDays size={14} aria-hidden /> Calendario de la banda</p>
      <p style={{ fontSize: fs.sm, color: c.muted }}>El guion dice: {textoGuion}.</p>
      {dudas.length > 0 && (
        <p style={{ fontSize: fs.xs, color: tone.topacio.fg }}>
          No entiendo {dudas.map((x) => `«${x}»`).join(', ')}: se usa lo de por defecto.
        </p>
      )}
      {yaEnCalendario.length > 0 ? (
        <p style={{ fontSize: fs.sm, color: c.text }}>
          Ya está en el calendario: {yaEnCalendario.map((v) => cuandoEvento(v.evento, calendario)).join(' · ')}. No se añade otro.
        </p>
      ) : (
        <>
          {textoAnadir !== null && fila(textoAnadir, cal.anadir, (v) => cambiar({ anadir: v }), 'Añadir al calendario')}
          {(cal.anadir || textoAnadir === null) && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12, alignItems: 'start' }}>
                <CampoDia label="Primer día" valor={cal.desde} onCambio={(v) => cambiar({ desde: v })} hoy={calendario.dia} cal={calendario} />
                <CampoDia
                  label="Último día"
                  hint="Vacío: sin plazo."
                  valor={cal.hasta}
                  onCambio={(v) => cambiar({ hasta: v })}
                  hoy={calendario.dia}
                  cal={calendario}
                />
                <Field label="Se repite cada" hint="Días. Vacío: no se repite.">
                  <Input inputMode="numeric" value={cal.cada} onChange={(e) => cambiar({ cada: e.target.value.replace(/\D/g, '').slice(0, 3) })} placeholder="—" />
                </Field>
                <Field label="Momento del día">
                  <Select value={cal.momento} onChange={(e) => cambiar({ momento: e.target.value as CamposCalendario['momento'] })}>
                    <option value="sin">Cualquiera</option>
                    {(Object.keys(MOMENTO_CORTO) as MomentoDia[]).map((m) => <option key={m} value={m}>{MOMENTO_CORTO[m]}</option>)}
                  </Select>
                </Field>
              </div>
              {puedeContarAlAceptar && fila(
                'Contar desde que la banda la acepte (si la acepta otro día, el evento y el plazo se mueven solos)',
                cal.alAceptar, (v) => cambiar({ alAceptar: v }), 'Contar desde la aceptación',
              )}
              {fila('Los jugadores lo ven en el calendario', cal.visible, (v) => cambiar({ visible: v }), 'Los jugadores ven el evento')}
              {resumen && <p style={{ fontSize: fs.xs, color: c.muted }}>{resumen}.{plazo}</p>}
            </>
          )}
        </>
      )}
    </div>
  )
}
