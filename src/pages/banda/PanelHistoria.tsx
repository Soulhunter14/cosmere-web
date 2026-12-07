/**
 * «Lo sucedido»: the story so far, session by session and scene by scene, for everyone who sees the crew. The director uploads one
 * Markdown file per session (never edited here) and can take a session out. Spec: docs/banda/propuesta-lo-sucedido.md.
 */
import { useState, type CSSProperties } from 'react'
import { BookOpenText, FileUp, Trash2, Upload } from 'lucide-react'
import { Button, ConfirmDialog, Disclosure, EmptyState, ErrorMessage, Field, IconButton, Sheet, Textarea } from '../../components/ui'
import { CosmereIcon } from '../../components/CosmereIcon'
import { SessionMedallion, TextoCronica } from '../../components/TextoCronica'
import { buttonReset, c, eyebrow, font, fs, radius, titleText, tone } from '../../theme'
import type { BandaEstado, SesionHistoria } from './estado'
import { leerSesion, partirSesion, quitarSesionHistoria, subirSesionHistoria, type SesionLeida } from './historia'
import type { OpBanda } from './operaciones'
import { textoSuave, useEjecutar } from './etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }

/** Long reading text, like a chronicle of the Diario but a size smaller: it is read on a phone at the table */
const lectura: CSSProperties = {
  ...stack(10),
  fontFamily: font.display,
  fontSize: fs.md + 1,
  lineHeight: 1.6,
  color: c.text,
  overflowWrap: 'break-word',
}

const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })

export function PanelHistoria({ banda, editable, aplicar }: {
  banda: BandaEstado
  editable: boolean
  aplicar: (op: OpBanda) => void
}) {
  const [subir, setSubir] = useState(false)
  const [quitar, setQuitar] = useState<SesionHistoria | null>(null)
  const { error, ejecutar } = useEjecutar(aplicar)
  // Newest first: the last session is what the table wants to remember
  const sesiones = [...banda.historia].reverse()

  return (
    <div style={stack(14)}>
      {editable && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Button size="sm" icon={<Upload size={15} aria-hidden />} onClick={() => setSubir(true)}>Subir una sesión</Button>
          <span style={{ ...textoSuave, fontSize: fs.xs }}>Un .md por sesión; volver a subir una la sustituye.</span>
        </div>
      )}
      {error && <ErrorMessage message={error} />}

      {sesiones.length === 0 ? (
        <EmptyState
          icon={<BookOpenText size={28} aria-hidden />}
          title="Aún no hay nada contado"
          description={editable
            ? 'Sube el .md de una sesión: cada «## » es una escena, contada de principio a fin.'
            : 'El director contará aquí lo sucedido, sesión a sesión.'}
        />
      ) : (
        sesiones.map((s, i) => (
          <SesionCard key={s.id} sesion={s} abierta={i === 0} editable={editable} onQuitar={() => setQuitar(s)} />
        ))
      )}

      {subir && <SubirSesionSheet onClose={() => setSubir(false)} historia={banda.historia} aplicar={aplicar} />}
      <ConfirmDialog
        open={!!quitar}
        title={quitar ? `¿Quitar la sesión ${quitar.numero}?` : ''}
        message={quitar && <>Los jugadores dejarán de ver <strong>«{quitar.titulo}»</strong> en Lo sucedido. Puedes volver a subir su .md cuando quieras.</>}
        confirmLabel="Quitar"
        onConfirm={() => { if (quitar) ejecutar(quitarSesionHistoria(quitar.id)); setQuitar(null) }}
        onCancel={() => setQuitar(null)}
      />
    </div>
  )
}

function SesionCard({ sesion, abierta, editable, onQuitar }: {
  sesion: SesionHistoria
  abierta: boolean
  editable: boolean
  onQuitar: () => void
}) {
  const { entrada, escenas, pendiente } = partirSesion(sesion.md)
  const resumen = [sesion.fecha, `${escenas.length} escena${escenas.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')
  return (
    <Disclosure
      defaultOpen={abierta}
      accent={c.goldOrnament}
      icon={<SessionMedallion n={sesion.numero} size={38} />}
      title={<><span style={{ ...eyebrow, display: 'block', color: c.gold, marginBottom: 2 }}>Sesión {sesion.numero}</span>{sesion.titulo}</>}
      summary={resumen}
    >
      <div style={stack(18)}>
        {entrada && <div style={{ ...lectura, fontStyle: 'italic', color: c.muted }}><TextoCronica texto={entrada} /></div>}

        {escenas.length > 1 && (
          <nav aria-label={`Escenas de la sesión ${sesion.numero}`}>
            <ol style={{ ...listReset, ...stack(2), padding: '10px 12px', borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }}>
              {escenas.map((e, k) => (
                <li key={k} style={{ display: 'flex', gap: 8, fontSize: fs.sm, lineHeight: 1.5 }}>
                  <span style={{ color: c.gold, fontVariantNumeric: 'tabular-nums', minWidth: 18 }}>{k + 1}.</span>
                  <button
                    type="button"
                    onClick={() => document.getElementById(`${sesion.id}-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    style={{ ...buttonReset, color: c.text, textAlign: 'left', cursor: 'pointer' }}
                  >
                    {e.titulo}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {escenas.map((e, k) => (
          <section key={k} id={`${sesion.id}-${k}`} aria-labelledby={`${sesion.id}-${k}-t`} style={{ ...stack(8), scrollMarginTop: 80 }}>
            {k > 0 && (
              <CosmereIcon
                name="ornamento-filete"
                size={5}
                style={{ display: 'flex', width: '60%', height: 'auto', aspectRatio: '384.77 / 5.2', color: c.goldOrnament, margin: '0 auto 6px', opacity: 0.7 }}
              />
            )}
            <div>
              <span style={{ ...eyebrow, display: 'block', color: c.gold, marginBottom: 3 }}>Escena {k + 1}</span>
              <h4 id={`${sesion.id}-${k}-t`} style={{ ...titleText, margin: 0, fontSize: fs.lg, color: c.text }}>{e.titulo}</h4>
            </div>
            <div style={lectura}><TextoCronica texto={e.texto} /></div>
          </section>
        ))}

        {pendiente && (
          <section aria-label="Quedó pendiente" style={{ ...stack(8), padding: '12px 14px', borderRadius: radius.md, background: tone.topacio.bg, border: `1px solid ${tone.topacio.border}` }}>
            <span style={{ ...eyebrow, color: tone.topacio.fg }}>Quedó pendiente</span>
            <div style={{ ...lectura, fontSize: fs.md }}><TextoCronica texto={pendiente} /></div>
          </section>
        )}

        {editable && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: `1px solid ${c.border}`, paddingTop: 10 }}>
            <span style={{ ...textoSuave, fontSize: fs.xs, flex: 1 }}>Subida por {sesion.autor || 'el director'} el {fechaCorta(sesion.subidaEn)}</span>
            <IconButton label={`Quitar la sesión ${sesion.numero}`} size={36} onClick={onQuitar}><Trash2 size={16} aria-hidden /></IconButton>
          </div>
        )}
      </div>
    </Disclosure>
  )
}

/** Upload one session: a .md file or its text pasted, a preview of how it splits into scenes, and publish */
function SubirSesionSheet({ onClose, historia, aplicar }: {
  onClose: () => void
  historia: SesionHistoria[]
  aplicar: (op: OpBanda) => void
}) {
  const [texto, setTexto] = useState('')
  const [archivo, setArchivo] = useState<string | null>(null)
  const { error, ejecutar } = useEjecutar(aplicar)

  let leida: SesionLeida | null = null
  let fallo: string | null = null
  if (texto.trim()) {
    try { leida = leerSesion(texto) } catch (e) { fallo = e instanceof Error ? e.message : 'No se puede leer.' }
  }
  const partida = leida ? partirSesion(leida.md) : null
  const previa = leida ? historia.find((h) => h.numero === leida.numero) : undefined

  const elegir = async (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    setArchivo(f.name)
    setTexto(await f.text())
  }

  return (
    <Sheet
      open
      onClose={onClose}
      maxWidth={560}
      title="Subir una sesión"
      description="Lo verán todos los que ven la banda. El formato está en docs/banda/propuesta-lo-sucedido.md."
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button icon={<Upload size={15} aria-hidden />} disabled={!leida} onClick={() => leida && ejecutar(subirSesionHistoria(leida), onClose)}>
            {leida ? (previa ? `Sustituir la sesión ${leida.numero}` : `Publicar la sesión ${leida.numero}`) : 'Publicar'}
          </Button>
        </div>
      }
    >
      <div style={stack(14)}>
        <label className="ui-btn ui-btn--secondary" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '0 14px', borderRadius: radius.md, cursor: 'pointer', fontWeight: 650, fontSize: fs.sm }}>
          <FileUp size={16} aria-hidden /> {archivo ? `Otro archivo (ahora: ${archivo})` : 'Elegir el archivo .md'}
          <input type="file" accept=".md,text/markdown,text/plain" className="sr-only" onChange={(e) => { void elegir(e.target.files); e.target.value = '' }} />
        </label>
        <Field label="O pega el texto">
          <Textarea value={texto} onChange={(e) => { setTexto(e.target.value); setArchivo(null) }} rows={6} placeholder={'---\nsesion: 1\ntitulo: …\nfecha: …\n---\n\n## La primera escena\n…'} />
        </Field>

        {fallo && <ErrorMessage message={fallo} />}
        {error && <ErrorMessage message={error} />}
        {leida && partida && (
          <div style={{ ...stack(8), padding: '12px 14px', borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }}>
            <span style={{ ...eyebrow, color: c.gold }}>Sesión {leida.numero}{leida.fecha ? ` · ${leida.fecha}` : ''}</span>
            <strong style={{ fontFamily: font.display, fontSize: fs.lg }}>{leida.titulo}</strong>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: fs.sm, lineHeight: 1.5 }}>
              {partida.escenas.map((e, k) => <li key={k}>{e.titulo}</li>)}
            </ol>
            <span style={{ ...textoSuave, fontSize: fs.xs }}>
              {partida.pendiente ? 'Con «Quedó pendiente».' : 'Sin «Quedó pendiente».'}
              {previa && ` Ya hay una sesión ${previa.numero} («${previa.titulo}»): se sustituye.`}
            </span>
          </div>
        )}
      </div>
    </Sheet>
  )
}
