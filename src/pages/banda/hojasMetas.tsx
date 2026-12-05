/**
 * Sheets of the crew's goals (director): create or edit a goal with its named milestones, who carries it, the harm the crew suffers while
 * it is active and its hidden reward; and conclude it, which reveals the reward (the director may still change it then).
 * Spec: docs/banda/propuesta-metas.md
 */
import { useState } from 'react'
import { Lock, Plus, TriangleAlert, X } from 'lucide-react'
import { Badge, Button, ErrorMessage, Field, IconButton, Input, Segmented, Select, Sheet, Switch, Textarea } from '../../components/ui'
import type { CatalogoBanda } from '../../lib/banda/tipos'
import type { Era } from '../../types'
import { c, fs, radius, tone } from '../../theme'
import { nuevoId, type Actor, type BandaEstado, type BandaSecretos, type MetaBanda, type RecompensaMeta, type TipoRecompensa } from './estado'
import {
  capacidadUsada, concluirMeta, guardarMeta, mejorasPosiblesEn, motivoMejoraNoDisponible, nombreRecompensa, topeMetas, type OpBanda,
} from './operaciones'
import { textoSuave, useEjecutar } from './etiquetas'
import { TextoRegla } from './piezas'

/** Milestones a new goal starts with (the book's goals have three) */
const HITOS_INICIALES = 3
const MAX_HITOS = 6

/** «Por decidir» in the creation sheet: no hidden reward yet */
type TipoElegido = TipoRecompensa | 'ninguna'

const TIPOS: { value: TipoElegido; label: string }[] = [
  { value: 'mejora-refugio', label: 'Mejora de refugio' },
  { value: 'mejora-organizacion', label: 'De organización' },
  { value: 'otra', label: 'Otra' },
]

/** A reward to start from: the main refuge with its first possible upgrade, or the first organization upgrade still available */
function recompensaInicial(tipo: TipoRecompensa, banda: BandaEstado, catalogo: CatalogoBanda, era: Era | null): RecompensaMeta {
  const refugio = banda.refugios.find((r) => r.principal && r.estado !== 'perdido') ?? banda.refugios.find((r) => r.estado !== 'perdido')
  const mejoraRefugio = mejorasPosiblesEn(refugio, catalogo, era)[0]?.id ?? null
  const mejora = catalogo.mejorasOrganizacion.find((d) => !motivoMejoraNoDisponible(banda, d, catalogo))?.id ?? 'propia'
  return { tipo, nombre: '', detalle: '', mejora, refugioId: refugio?.id ?? null, mejoraRefugio, yaHecha: false }
}

/** Another type of reward, keeping what was chosen and filling the refuge when there is none yet */
function cambiarTipo(r: RecompensaMeta | null, tipo: TipoRecompensa, banda: BandaEstado, catalogo: CatalogoBanda, era: Era | null): RecompensaMeta {
  const inicial = recompensaInicial(tipo, banda, catalogo, era)
  if (!r) return inicial
  return { ...r, tipo, refugioId: r.refugioId ?? inicial.refugioId, mejoraRefugio: r.mejoraRefugio ?? inicial.mejoraRefugio, mejora: r.mejora ?? inicial.mejora }
}

export function MetaSheet({ meta, banda, secretos, catalogo, era, actores, onClose, aplicar }: {
  /** null: a new goal */
  meta: MetaBanda | null
  banda: BandaEstado
  secretos: BandaSecretos
  catalogo: CatalogoBanda
  era: Era | null
  /** Who can carry it: the living characters */
  actores: Actor[]
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const [titulo, setTitulo] = useState(meta?.titulo ?? '')
  const [descripcion, setDescripcion] = useState(meta?.descripcion ?? '')
  const [perjuicio, setPerjuicio] = useState(meta?.perjuicio ?? '')
  // Every milestone gets its id now, so editing one keeps whether it was met
  const [hitos, setHitos] = useState(() => meta
    ? meta.hitos.map((h) => ({ id: h.id, texto: h.texto, hecho: h.hecho, perjuicio: h.perjuicio }))
    : Array.from({ length: HITOS_INICIALES }, () => ({ id: nuevoId(), texto: '', hecho: false, perjuicio: '' })))
  const [asignadaA, setAsignadaA] = useState(meta?.asignadaA ?? [])
  const guardada = meta ? secretos.recompensasMetas[meta.id] : undefined
  const [recompensa, setRecompensa] = useState<RecompensaMeta | null>(guardada ?? (meta ? null : recompensaInicial('mejora-refugio', banda, catalogo, era)))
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

  const tope = topeMetas(banda, catalogo)
  const activas = banda.metas.filter((m) => m.estado === 'activa').length
  const guardar = () => ejecutar(guardarMeta({ id: meta?.id, titulo, descripcion, hitos, asignadaA, perjuicio, recompensa }), onClose)

  return (
    <Sheet
      open
      onClose={onClose}
      title={meta ? `Editar «${meta.titulo}»` : 'Nueva meta de banda'}
      description={meta ? undefined : `Metas activas: ${activas} de ${tope}.`}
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

        <fieldset style={grupo}>
          <legend style={leyenda}>Hitos</legend>
          <p style={{ ...textoSuave, fontSize: fs.xs, marginTop: -4 }}>
            Se cumplen en cualquier orden. Los vacíos no se guardan. Cada hito puede llevar un perjuicio que la banda sufre hasta cumplirlo; lo ven los jugadores.
          </p>
          {hitos.map((h, i) => (
            <div key={h.id} style={{ display: 'grid', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 28, paddingRight: hitos.length > 1 ? 50 : 0 }}>
                <TriangleAlert size={15} aria-hidden style={{ flexShrink: 0, color: tone.rubi.fg }} />
                <Input
                  aria-label={`Perjuicio hasta cumplir el hito ${i + 1} (opcional)`}
                  value={h.perjuicio}
                  onChange={(e) => setHitos((l) => l.map((x) => (x.id === h.id ? { ...x, perjuicio: e.target.value } : x)))}
                  placeholder={h.hecho ? 'Cumplido: su perjuicio ya no se aplica' : 'Perjuicio hasta cumplirlo (opcional)'}
                  maxLength={300}
                  style={{ flex: 1, fontSize: fs.sm }}
                />
              </div>
            </div>
          ))}
          {hitos.length < MAX_HITOS && (
            <div>
              <Button size="sm" variant="ghost" icon={<Plus size={15} aria-hidden />} onClick={() => setHitos((l) => [...l, { id: nuevoId(), texto: '', hecho: false, perjuicio: '' }])}>
                Añadir hito
              </Button>
            </div>
          )}
        </fieldset>

        <Field label="Perjuicio de toda la meta" hint="Opcional: el que dura mientras siga activa, cumpla los hitos que cumpla. Lo ven los jugadores.">
          <Textarea value={perjuicio} onChange={(e) => setPerjuicio(e.target.value)} rows={2} maxLength={300} placeholder="La barcaza hace agua: dormir a bordo no es un descanso tranquilo." />
        </Field>

        <fieldset style={grupo}>
          <legend style={{ ...leyenda, display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} aria-hidden /> Recompensa (oculta)</legend>
          <p style={{ ...textoSuave, fontSize: fs.xs, marginTop: -4 }}>Solo la ves tú. Los jugadores la descubren al concluir la meta.</p>
          <Segmented<TipoElegido>
            size="sm"
            ariaLabel="Tipo de recompensa"
            value={recompensa?.tipo ?? 'ninguna'}
            onChange={(t) => setRecompensa(t === 'ninguna' ? null : cambiarTipo(recompensa, t, banda, catalogo, era))}
            options={[...TIPOS, { value: 'ninguna', label: 'Por decidir' }]}
          />
          {recompensa && <CamposRecompensa valor={recompensa} onChange={setRecompensa} banda={banda} catalogo={catalogo} era={era} />}
        </fieldset>

        <fieldset style={grupo}>
          <legend style={leyenda}>Quién la lleva</legend>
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

const grupo = { border: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 } as const
const leyenda = { fontSize: fs.sm, fontWeight: 650, color: c.text, marginBottom: 6 } as const

const EJEMPLOS = ['Conseguir materiales', 'Reparar la barcaza', 'Una licencia para navegar por el río']

/** The fields of a reward of a given type: the refuge and its upgrade, the organization upgrade, or the words; plus its name and detail */
function CamposRecompensa({ valor, onChange, banda, catalogo, era }: {
  valor: RecompensaMeta
  onChange: (r: RecompensaMeta) => void
  banda: BandaEstado
  catalogo: CatalogoBanda
  era: Era | null
}) {
  const set = (cambio: Partial<RecompensaMeta>) => onChange({ ...valor, ...cambio })
  const refugios = banda.refugios.filter((r) => r.estado !== 'perdido')
  const def = valor.tipo === 'mejora-organizacion' ? catalogo.mejorasOrganizacion.find((d) => d.id === valor.mejora) : undefined
  const conRefugio = valor.tipo === 'mejora-refugio' || def?.aplicacion === 'refugio'
  const refugio = refugios.find((r) => r.id === valor.refugioId)
  const posibles = mejorasPosiblesEn(refugio, catalogo, era)
  const defRefugio = catalogo.mejorasRefugio.find((d) => d.id === valor.mejoraRefugio)
  const capacidad = refugio ? (catalogo.tiposRefugio.find((t) => t.id === refugio.tipo)?.capacidad ?? 0) : 0
  const nombrePropio = valor.tipo === 'otra' || (valor.tipo === 'mejora-organizacion' && valor.mejora === 'propia')
  const porDefecto = nombreRecompensa({ ...valor, nombre: '' }, banda, catalogo)

  const elegirRefugio = (id: string) => {
    const r = refugios.find((x) => x.id === id)
    const lista = mejorasPosiblesEn(r, catalogo, era)
    set({ refugioId: r ? r.id : null, mejoraRefugio: lista.some((d) => d.id === valor.mejoraRefugio) ? valor.mejoraRefugio : (lista[0]?.id ?? null) })
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {valor.tipo === 'mejora-organizacion' && (
        <>
          <Field label="Mejora de organización">
            <Select value={valor.mejora ?? ''} onChange={(e) => set({ mejora: e.target.value })}>
              {catalogo.mejorasOrganizacion.map((d) => {
                const motivo = motivoMejoraNoDisponible(banda, d, catalogo)
                return <option key={d.id} value={d.id} disabled={!!motivo}>{d.nombre}{motivo ? ` (${motivo.replace(/\.$/, '')})` : ''}</option>
              })}
              <option value="propia">Una mejora única (pactada con la mesa)</option>
            </Select>
          </Field>
          {def && (
            <div style={{ padding: 12, borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}`, display: 'grid', gap: 8 }}>
              <TextoRegla texto={def.efecto} casero={def.casero} origen={def.origen} cita={def.cita} era={era} />
              {def.vecesMax && def.vecesMax > 1 && (
                <div><Badge tone="cuarzo">Elegida {banda.mejorasOrganizacion.filter((m) => m.mejora === def.id).length} de {def.vecesMax} veces</Badge></div>
              )}
              {def.aplicacion === 'escala' && <p style={{ ...textoSuave, color: c.text }}>Sube la escala en 1 (ahora {banda.escala}).</p>}
            </div>
          )}
        </>
      )}

      {conRefugio && (
        refugios.length === 0 ? (
          <p style={{ ...textoSuave, color: tone.topacio.fg }}>
            {valor.tipo === 'mejora-refugio' ? 'La banda aún no tiene refugio: créalo en la pestaña Refugio.' : 'Sin refugio: al concluir, crea el refugio nuevo en la pestaña Refugio.'}
          </p>
        ) : (
          <>
            <Field label="Refugio">
              <Select value={valor.refugioId ?? 'nuevo'} onChange={(e) => elegirRefugio(e.target.value)}>
                {refugios.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                {valor.tipo === 'mejora-organizacion' && <option value="nuevo">Un refugio nuevo (se crea después)</option>}
              </Select>
            </Field>
            {refugio && (posibles.length === 0 ? (
              <p style={{ ...textoSuave, color: tone.topacio.fg }}>{refugio.nombre} no admite más mejoras del catálogo.</p>
            ) : (
              <>
                <Field label="Mejora del refugio" hint={`Gratis. ${refugio.nombre}: ${capacidadUsada(refugio)}/${capacidad} mejoras ahora.`}>
                  <Select value={valor.mejoraRefugio ?? ''} onChange={(e) => set({ mejoraRefugio: e.target.value })}>
                    {!posibles.some((d) => d.id === valor.mejoraRefugio) && <option value={valor.mejoraRefugio ?? ''}>Elige…</option>}
                    {posibles.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
                  </Select>
                </Field>
                {defRefugio && <TextoRegla texto={defRefugio.efecto} casero={defRefugio.casero} origen={defRefugio.origen} cita={defRefugio.cita} era={era} />}
                {defRefugio && defRefugio.semanas > 0 && (
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ fontSize: fs.base, color: c.text }}>Llega ya construida (sin sus {defRefugio.semanas} {defRefugio.semanas === 1 ? 'semana' : 'semanas'} de obra)</span>
                    <Switch checked={valor.yaHecha} onChange={(yaHecha) => set({ yaHecha })} label="Llega ya construida" />
                  </label>
                )}
              </>
            ))}
          </>
        )
      )}

      {valor.tipo === 'otra' && (
        <p style={{ ...textoSuave, fontSize: fs.xs }}>Solo se cuenta: si es un trabajador o un contacto, añádelo después en su pestaña.</p>
      )}

      <Field
        label={nombrePropio ? 'Recompensa' : 'Nombre que verán los jugadores'}
        hint={nombrePropio ? undefined : `Opcional; si lo dejas vacío, «${porDefecto || 'el de la mejora'}».`}
      >
        <Input
          value={valor.nombre}
          onChange={(e) => set({ nombre: e.target.value })}
          placeholder={nombrePropio ? (valor.tipo === 'otra' ? 'Hesta entra en la banda como carpintera' : 'Amigos en el puerto') : 'Un Escondrijo seguro'}
          maxLength={100}
        />
      </Field>
      <Field label="Detalle" hint="Opcional; también se revela al concluir.">
        <Input value={valor.detalle} onChange={(e) => set({ detalle: e.target.value })} maxLength={160} />
      </Field>
    </div>
  )
}

export function ConcluirMetaSheet({ meta, banda, secretos, catalogo, era, onClose, aplicar }: {
  meta: MetaBanda
  banda: BandaEstado
  secretos: BandaSecretos
  catalogo: CatalogoBanda
  era: Era | null
  onClose: () => void
  aplicar: (op: OpBanda) => void
}) {
  const prevista = secretos.recompensasMetas[meta.id]
  const [recompensa, setRecompensa] = useState<RecompensaMeta>(prevista ?? recompensaInicial('mejora-organizacion', banda, catalogo, era))
  const { error, ejecutar } = useEjecutar(aplicar)
  const nombre = nombreRecompensa(recompensa, banda, catalogo)

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Concluir «${meta.titulo}»`}
      description={prevista
        ? `Se revela la recompensa prevista${nombreRecompensa(prevista, banda, catalogo) ? `: «${nombreRecompensa(prevista, banda, catalogo)}»` : ''}. Aún puedes cambiarla.`
        : 'Esta meta no tenía recompensa prevista: elígela ahora.'}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => ejecutar(concluirMeta(meta.id, recompensa), onClose)} disabled={!nombre}>Concluir y revelar</Button>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <Segmented<TipoRecompensa>
          size="sm"
          ariaLabel="Tipo de recompensa"
          value={recompensa.tipo}
          onChange={(t) => setRecompensa(cambiarTipo(recompensa, t, banda, catalogo, era))}
          options={TIPOS.filter((t): t is { value: TipoRecompensa; label: string } => t.value !== 'ninguna')}
        />
        <CamposRecompensa valor={recompensa} onChange={setRecompensa} banda={banda} catalogo={catalogo} era={era} />
        {error && <ErrorMessage message={error} />}
      </div>
    </Sheet>
  )
}
