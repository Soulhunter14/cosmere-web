/**
 * «Metas» tab: the crew's goals (Manual · Cap. 8 › Metas y recompensas de organización) and the organization upgrades it got by concluding
 * them. Up to the catalog's cap of active goals (our rule: 3); each one has named milestones, met in any order, is carried by one or more
 * characters, makes the crew suffer a harm while active and hides its reward until concluded (only the director sees it before).
 * The director creates, edits, marks, concludes, abandons and deletes them; the players it is shared with read them.
 * Spec: docs/banda/propuesta-metas.md
 */
import { useState } from 'react'
import { Check, Flag, Lock, Pencil, Plus, Target, Trash2, TriangleAlert, Trophy } from 'lucide-react'
import { Badge, Button, Card, ConfirmDialog, Disclosure, EmptyState, ErrorMessage, IconButton, SectionTitle, Switch } from '../../components/ui'
import type { CatalogoBanda } from '../../lib/banda/tipos'
import type { Era } from '../../types'
import type { ToneName } from '../../theme'
import { buttonReset, c, font, fs, radius, tone } from '../../theme'
import {
  metaCumplida, perjuiciosActivos, type Actor, type BandaEstado, type BandaSecretos, type EstadoMeta, type MejoraOrganizacion, type MetaBanda, type RecompensaMeta,
} from './estado'
import {
  abandonarMeta, borrarMeta, marcarHito, metasActivas, nombreMejoraOrganizacion, nombreRecompensa, nombresAsignados, quitarMejoraOrganizacion,
  topeMetas, usarVentaja, ventajaDeMejora, type OpBanda,
} from './operaciones'
import { textoSuave, useEjecutar } from './etiquetas'
import { TextoRegla } from './piezas'
import { ConcluirMetaSheet, MetaSheet } from './hojasMetas'
import { PerjuiciosActivos } from './PerjuiciosActivos'

const ESTADO: Record<EstadoMeta, { label: string; tono: ToneName }> = {
  activa: { label: 'En marcha', tono: 'gold' },
  concluida: { label: 'Concluida', tono: 'esmeralda' },
  abandonada: { label: 'Abandonada', tono: 'cuarzo' },
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

type Confirmacion = { tipo: 'abandonar' | 'borrar'; meta: MetaBanda } | { tipo: 'quitar-mejora'; mejora: MejoraOrganizacion }

export function PanelMetas({ banda, secretos, catalogo, era, editable, actores, aplicar }: {
  banda: BandaEstado
  /** The director's private part (the hidden rewards); null for a player */
  secretos: BandaSecretos | null
  catalogo: CatalogoBanda
  era: Era | null
  /** The director */
  editable: boolean
  actores: Actor[]
  aplicar: (op: OpBanda) => void
}) {
  const [editando, setEditando] = useState<MetaBanda | 'nueva' | null>(null)
  const [concluyendo, setConcluyendo] = useState<MetaBanda | null>(null)
  const [confirmar, setConfirmar] = useState<Confirmacion | null>(null)
  const { error, ejecutar } = useEjecutar(aplicar)

  const activas = metasActivas(banda)
  const tope = topeMetas(banda, catalogo)
  const cerradas = banda.metas.filter((m) => m.estado !== 'activa').sort((a, b) => (b.cerradaEn ?? '').localeCompare(a.cerradaEn ?? ''))
  const hayHueco = activas.length < tope

  const confirmado = () => {
    if (!confirmar) return
    if (confirmar.tipo === 'quitar-mejora') ejecutar(quitarMejoraOrganizacion(confirmar.mejora.id))
    else ejecutar(confirmar.tipo === 'abandonar' ? abandonarMeta(confirmar.meta.id) : borrarMeta(confirmar.meta.id))
    setConfirmar(null)
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <PerjuiciosActivos perjuicios={perjuiciosActivos(banda)} />
      <section style={{ display: 'grid', gap: 10 }}>
        <SectionTitle
          as="h3"
          action={editable ? (
            <Button size="sm" icon={<Plus size={15} aria-hidden />} onClick={() => setEditando('nueva')} disabled={!hayHueco}>Nueva meta</Button>
          ) : undefined}
        >
          Metas en marcha
        </SectionTitle>
        <p style={textoSuave}>
          {activas.length} de {tope} · la banda persigue como máximo {tope} {tope === 1 ? 'meta' : 'metas'} a la vez.
          {editable && !hayHueco && ' Para empezar otra, concluye o abandona una.'}
        </p>
        {activas.length === 0 ? (
          <EmptyState
            icon={<Target size={28} aria-hidden />}
            title="Ninguna meta en marcha"
            description="Una meta de banda tiene sus hitos y la llevan uno o varios personajes. Mientras sigue activa la banda sufre un perjuicio, y al concluirla descubre su recompensa."
          />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {activas.map((m) => (
              <TarjetaMeta
                key={m.id}
                meta={m}
                mejora={null}
                oculta={secretos?.recompensasMetas[m.id] ?? null}
                banda={banda}
                catalogo={catalogo}
                editable={editable}
                onHito={(hitoId, hecho) => ejecutar(marcarHito(m.id, hitoId, hecho))}
                onEditar={() => setEditando(m)}
                onConcluir={() => setConcluyendo(m)}
                onAbandonar={() => setConfirmar({ tipo: 'abandonar', meta: m })}
                onBorrar={() => setConfirmar({ tipo: 'borrar', meta: m })}
              />
            ))}
          </div>
        )}
      </section>
      {error && <ErrorMessage message={error} />}

      <section style={{ display: 'grid', gap: 10 }}>
        <SectionTitle as="h3">Mejoras de la banda</SectionTitle>
        {banda.mejorasOrganizacion.length === 0 ? (
          <p style={textoSuave}>Aún ninguna: llegan al concluir metas.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {banda.mejorasOrganizacion.map((mo) => {
              const def = catalogo.mejorasOrganizacion.find((d) => d.id === mo.mejora)
              const meta = mo.metaId ? banda.metas.find((m) => m.id === mo.metaId) : undefined
              const nombre = nombreMejoraOrganizacion(mo, catalogo)
              const usada = banda.ventajasUsadas.includes(ventajaDeMejora(mo.mejora))
              return (
                <li key={mo.id} style={{ padding: '10px 12px', borderRadius: radius.md, background: c.s1, border: `1px solid ${c.border}`, display: 'grid', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontWeight: 650, color: c.text }}>{nombre}</span>
                      {mo.detalle && <span style={{ color: c.muted }}> · {mo.detalle}</span>}
                      <p style={{ ...textoSuave, fontSize: fs.xs }}>
                        {meta ? `Por la meta «${meta.titulo}»` : 'Recibida'} · {fecha(mo.en)}
                      </p>
                    </div>
                    {editable && (
                      <IconButton label={`Quitar ${nombre}`} onClick={() => setConfirmar({ tipo: 'quitar-mejora', mejora: mo })}><Trash2 size={18} aria-hidden /></IconButton>
                    )}
                  </div>
                  {def && <TextoRegla texto={def.efecto} casero={def.casero} origen={def.origen} era={era} conFuente={false} />}
                  {def?.unaVezPorSesion && (
                    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, opacity: editable ? 1 : 0.8 }}>
                      <span style={{ fontSize: fs.sm, color: c.text }}>{usada ? 'Usada esta sesión' : 'Disponible esta sesión'}</span>
                      {editable
                        ? <Switch checked={usada} onChange={(si) => ejecutar(usarVentaja(ventajaDeMejora(mo.mejora), si))} label={`${nombre}: usada esta sesión`} />
                        : <Badge tone={usada ? 'cuarzo' : 'esmeralda'}>{usada ? 'Usada' : 'Disponible'}</Badge>}
                    </label>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {cerradas.length > 0 && (
        <Disclosure title={`Metas cerradas (${cerradas.length})`}>
          <div style={{ display: 'grid', gap: 10 }}>
            {cerradas.map((m) => (
              <TarjetaMeta
                key={m.id}
                meta={m}
                mejora={banda.mejorasOrganizacion.find((x) => x.metaId === m.id) ?? null}
                oculta={null}
                banda={banda}
                catalogo={catalogo}
                editable={editable}
                onBorrar={() => setConfirmar({ tipo: 'borrar', meta: m })}
              />
            ))}
          </div>
        </Disclosure>
      )}

      {catalogo.reglasMetas.length > 0 && (
        <Disclosure title="Cómo funcionan las metas de banda">
          <div style={{ display: 'grid', gap: 14 }}>
            {catalogo.reglasMetas.map((r) => (
              <div key={r.titulo} style={{ display: 'grid', gap: 4 }}>
                <span style={{ fontWeight: 650, color: c.text }}>{r.titulo}</span>
                <TextoRegla texto={r.texto} casero={r.casero} origen={r.origen} cita={r.cita} era={era} />
              </div>
            ))}
            {catalogo.mejorasOrganizacion.map((d) => (
              <div key={d.id} style={{ display: 'grid', gap: 4 }}>
                <span style={{ fontWeight: 650, color: c.text }}>{d.nombre}</span>
                <TextoRegla texto={d.descripcion} origen={d.origen} era={era} conFuente={false} />
                <TextoRegla texto={d.efecto} casero={d.casero} origen={d.origen} cita={d.cita} era={era} />
              </div>
            ))}
          </div>
        </Disclosure>
      )}

      {editando && secretos && (
        <MetaSheet
          key={editando === 'nueva' ? 'nueva' : editando.id}
          meta={editando === 'nueva' ? null : editando}
          banda={banda}
          secretos={secretos}
          catalogo={catalogo}
          era={era}
          actores={actores}
          onClose={() => setEditando(null)}
          aplicar={aplicar}
        />
      )}
      {concluyendo && secretos && (
        <ConcluirMetaSheet meta={concluyendo} banda={banda} secretos={secretos} catalogo={catalogo} era={era} onClose={() => setConcluyendo(null)} aplicar={aplicar} />
      )}
      <ConfirmDialog
        open={!!confirmar}
        title={!confirmar ? '' : confirmar.tipo === 'quitar-mejora'
          ? `¿Quitar ${nombreMejoraOrganizacion(confirmar.mejora, catalogo)}?`
          : `¿${confirmar.tipo === 'abandonar' ? 'Abandonar' : 'Borrar'} la meta «${confirmar.meta.titulo}»?`}
        message={!confirmar ? undefined : confirmar.tipo === 'abandonar'
          ? 'Queda entre las metas cerradas, sin recompensa, y deja hueco para otra.'
          : confirmar.tipo === 'borrar'
            ? 'Desaparece de la lista; queda en el registro. Si la concluisteis, la mejora que dio se conserva.'
            : 'Desaparece de las mejoras de la banda. Lo que hizo (la escala, una mejora del refugio) se corrige a mano.'}
        confirmLabel={confirmar?.tipo === 'abandonar' ? 'Abandonar' : confirmar?.tipo === 'borrar' ? 'Borrar' : 'Quitar'}
        icon={confirmar?.tipo === 'abandonar' ? 'ban' : undefined}
        onConfirm={confirmado}
        onCancel={() => setConfirmar(null)}
      />
    </div>
  )
}

function TarjetaMeta({ meta, mejora, oculta, banda, catalogo, editable, onHito, onEditar, onConcluir, onAbandonar, onBorrar }: {
  meta: MetaBanda
  /** The upgrade a concluded goal gave (goals concluded before the reward was revealed on the goal itself) */
  mejora: MejoraOrganizacion | null
  /** The hidden reward of an active goal (only the director) */
  oculta: RecompensaMeta | null
  banda: BandaEstado
  catalogo: CatalogoBanda
  editable: boolean
  onHito?: (hitoId: string, hecho: boolean) => void
  onEditar?: () => void
  onConcluir?: () => void
  onAbandonar?: () => void
  onBorrar: () => void
}) {
  const activa = meta.estado === 'activa'
  const hechos = meta.hitos.filter((h) => h.hecho).length
  const cumplida = metaCumplida(meta)
  const quien = nombresAsignados(meta)
  const estado = ESTADO[meta.estado]
  const marcable = editable && activa && !!onHito

  return (
    <Card padding={14} style={{ display: 'grid', gap: 10, ...(activa && cumplida ? { borderColor: tone.gold.border } : {}) }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h4 style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text, lineHeight: 1.25 }}>{meta.titulo}</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <Badge tone={estado.tono}>{estado.label}</Badge>
            <Badge tone={cumplida ? 'esmeralda' : 'cuarzo'}>Hitos {hechos}/{meta.hitos.length}</Badge>
          </div>
        </div>
        {editable && (
          <div style={{ display: 'flex', gap: 2 }}>
            {activa && onEditar && <IconButton label={`Editar «${meta.titulo}»`} onClick={onEditar}><Pencil size={18} aria-hidden /></IconButton>}
            {activa && onAbandonar && <IconButton label={`Abandonar «${meta.titulo}»`} onClick={onAbandonar}><Flag size={18} aria-hidden /></IconButton>}
            <IconButton label={`Borrar «${meta.titulo}»`} onClick={onBorrar}><Trash2 size={18} aria-hidden /></IconButton>
          </div>
        )}
      </div>
      <p style={textoSuave}>{quien ? <>La lleva <strong style={{ color: c.text }}>{quien}</strong></> : 'Sin asignar a ningún personaje'}</p>
      {meta.descripcion && <p style={{ ...textoSuave, whiteSpace: 'pre-line' }}>{meta.descripcion}</p>}
      {activa && meta.perjuicio && (
        <p style={{ ...textoSuave, display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 10px', borderRadius: radius.md, background: tone.rubi.bg, border: `1px solid ${tone.rubi.border}`, color: c.text }}>
          <TriangleAlert size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: tone.rubi.fg }} />
          <span><strong>Mientras siga activa:</strong> {meta.perjuicio}</span>
        </p>
      )}
      {activa && editable && (
        <p style={{ ...textoSuave, display: 'flex', gap: 6, alignItems: 'flex-start', color: 'var(--gm)' }}>
          <Lock size={14} aria-hidden style={{ flexShrink: 0, marginTop: 3 }} />
          <span>
            <span className="sr-only">Solo el director: </span>
            {oculta
              ? <>Recompensa oculta: <strong>{nombreRecompensa(oculta, banda, catalogo) || 'sin nombre'}</strong>{oculta.detalle ? ` (${oculta.detalle})` : ''}</>
              : 'Recompensa por decidir.'}
          </span>
        </p>
      )}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }} aria-label={`Hitos de «${meta.titulo}»`}>
        {meta.hitos.map((h) => {
          const contenido = (
            <>
              <span
                aria-hidden
                style={{
                  width: 26, height: 26, flexShrink: 0, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  background: h.hecho ? c.brandFill : c.s2, border: `1.5px solid ${h.hecho ? c.brandFill : c.borderStrong}`,
                  color: h.hecho ? c.onBrand : c.muted, transition: 'background var(--dur-2), border-color var(--dur-2)',
                }}
              >
                {h.hecho && <Check size={15} strokeWidth={3} />}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: fs.base, color: h.hecho ? c.muted : c.text, textDecoration: h.hecho ? 'line-through' : 'none' }}>{h.texto}</span>
                {h.hecho && h.en && <span style={{ display: 'block', fontSize: fs.xs, color: c.subtle }}>Cumplido el {fecha(h.en)}</span>}
                {activa && !h.hecho && h.perjuicio && (
                  <span style={{ display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: fs.xs, lineHeight: 1.45, color: c.muted, marginTop: 2 }}>
                    <TriangleAlert size={13} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: tone.rubi.fg }} />
                    <span><span className="sr-only">Perjuicio hasta cumplirlo: </span>{h.perjuicio}</span>
                  </span>
                )}
              </span>
            </>
          )
          const estilo = { display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '4px 6px', borderRadius: radius.md, width: '100%', textAlign: 'left' as const }
          return (
            <li key={h.id}>
              {marcable ? (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={h.hecho}
                  className="ui-row"
                  onClick={() => onHito?.(h.id, !h.hecho)}
                  style={{ ...buttonReset, ...estilo, cursor: 'pointer' }}
                >
                  {contenido}
                </button>
              ) : (
                <div style={estilo}><span className="sr-only">{h.hecho ? 'Cumplido: ' : 'Pendiente: '}</span>{contenido}</div>
              )}
            </li>
          )
        })}
      </ul>

      {activa && editable && onConcluir && (
        cumplida ? (
          <div><Button icon={<Trophy size={16} aria-hidden />} onClick={onConcluir}>Concluir</Button></div>
        ) : (
          <p style={{ ...textoSuave, fontSize: fs.xs }}>Cuando estén todos los hitos, podrás concluirla y revelar su recompensa.</p>
        )
      )}
      {!activa && (
        <p style={{ ...textoSuave, fontSize: fs.xs }}>
          {meta.estado === 'concluida' ? 'Concluida' : 'Abandonada'}{meta.cerradaEn ? ` el ${fecha(meta.cerradaEn)}` : ''}
          {meta.recompensa
            ? <> · la banda ganó <strong style={{ color: c.text }}>{meta.recompensa.nombre}</strong>{meta.recompensa.detalle ? ` (${meta.recompensa.detalle})` : ''}</>
            : mejora && <> · la banda ganó <strong style={{ color: c.text }}>{nombreMejoraOrganizacion(mejora, catalogo)}</strong>{mejora.detalle ? ` (${mejora.detalle})` : ''}</>}
        </p>
      )}
    </Card>
  )
}
