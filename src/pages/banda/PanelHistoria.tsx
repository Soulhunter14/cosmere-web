/**
 * «Lo sucedido»: the story so far, a ship's log told session by session and folded by place (who was there and a summary; the
 * whole text when opened), for everyone who sees the crew. The director uploads one
 * Markdown file per session (never edited here) and can take a session out. Spec: docs/banda/propuesta-lo-sucedido.md.
 */
import { useState, type CSSProperties } from 'react'
import { BookOpenText, FileUp, MapPin, Trash2, Upload } from 'lucide-react'
import { Button, ConfirmDialog, Disclosure, EmptyState, ErrorMessage, Field, IconButton, Sheet, Textarea } from '../../components/ui'
import { MentionChip, SessionMedallion, TextoCronica } from '../../components/TextoCronica'
import { c, eyebrow, font, fs, radius } from '../../theme'
import type { BandaEstado, SesionHistoria } from './estado'
import { leerSesion, partirSesion, quitarSesionHistoria, subirSesionHistoria, type LugarHistoria, type SesionLeida } from './historia'
import type { OpBanda } from './operaciones'
import { textoSuave, useEjecutar } from './etiquetas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })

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
            ? 'Sube el .md de una sesión: cada «## » es un lugar, con su resumen en «> » y los personajes que estuvieron.'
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
  const { entrada, lugares } = partirSesion(sesion.md)
  return (
    <Disclosure
      defaultOpen={abierta}
      accent={c.goldOrnament}
      icon={<SessionMedallion n={sesion.numero} size={38} />}
      title={<><span style={{ ...eyebrow, display: 'block', color: c.gold, marginBottom: 2 }}>Sesión {sesion.numero}</span>{sesion.titulo}</>}
      summary={sesion.fecha || undefined}
    >
      <div style={stack(16)}>
        {entrada && <div style={{ ...lectura, fontStyle: 'italic', color: c.muted }}><TextoCronica texto={entrada} /></div>}

        <div style={stack(8)}>
          {lugares.map((l, k) => <LugarCard key={k} lugar={l} />)}
        </div>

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

/** One place, folded: where and when, who was there and its summary; the whole text when opened */
function LugarCard({ lugar }: { lugar: LugarHistoria }) {
  const sinNada = !lugar.resumen && lugar.personajes.length === 0
  return (
    <Disclosure
      headingLevel={4}
      accent={c.goldOrnament}
      style={{ background: c.s2 }}
      icon={<MapPin size={18} aria-hidden />}
      title={<>{lugar.momento && <span style={{ ...eyebrow, display: 'block', color: c.gold, marginBottom: 2 }}>{lugar.momento}</span>}{lugar.lugar}</>}
      summary={sinNada ? undefined : (
        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
          {lugar.personajes.length > 0 && (
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: fs.md }}>
              {lugar.personajes.map((p) => <MentionChip key={p} type="pj" display={p} />)}
            </span>
          )}
          {lugar.resumen && <span style={{ fontFamily: font.display, fontSize: fs.md, lineHeight: 1.5, color: c.text }}>{lugar.resumen}</span>}
        </span>
      )}
    >
      <div style={lectura}><TextoCronica texto={lugar.texto} /></div>
    </Disclosure>
  )
}

/** Upload one session: a .md file or its text pasted, a preview of how it splits into places, and publish */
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
              {partida.lugares.map((l, k) => (
                <li key={k}>
                  {l.lugar}{l.momento && ` · ${l.momento}`}
                  {(l.personajes.length > 0 || !l.resumen) && (
                    <span style={{ ...textoSuave, fontSize: fs.xs }}>
                      {' — '}{[l.personajes.join(', '), l.resumen ? '' : 'sin resumen'].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {previa && <span style={{ ...textoSuave, fontSize: fs.xs }}>Ya hay una sesión {previa.numero} («{previa.titulo}»): se sustituye.</span>}
          </div>
        )}
      </div>
    </Sheet>
  )
}
