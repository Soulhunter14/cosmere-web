import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { AudioLines, NotebookPen, RotateCcw, Trash2, X } from 'lucide-react'
import { transcripcionApi } from '../../api/transcripcion'
import { Button, ConfirmDialog, EmptyState, Segmented } from '../../components/ui'
import { c, eyebrow, font, fs, numeral, pill, radius, shadow, tone } from '../../theme'
import type { LineaTranscripcion } from '../../types'
import { usePantalla } from './contexto'
import { hora } from './exportar'
import { ETIQUETAS_APUNTE } from './meta'
import { Tesela } from './piezas'

const stack = (gap: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap })
const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }
const tarjeta: CSSProperties = { padding: 14, borderRadius: radius.lg, background: c.s1, border: `1px solid ${c.border}`, boxShadow: shadow[1] }
const fila: CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 10px', borderRadius: radius.md, background: c.s1, border: `1px solid ${c.border}` }

/** How often the tab asks for new lines while it is on screen */
const CADA_MS = 5000
/** A line that arrived less than this ago means the call is being heard right now */
const EN_DIRECTO_MS = 90_000

type Vista = 'notas' | 'voz'

/**
 * The lines of the campaign: the last ones when the tab opens, then only the new ones every few seconds (not while the page is
 * hidden). `cambiar` replaces one line after the director acts on it.
 */
function useTranscripcion(cId: number) {
  const [lineas, setLineas] = useState<LineaTranscripcion[]>([])
  const [cargada, setCargada] = useState(false)
  const [error, setError] = useState(false)
  /** When the last new line arrived (ms of this device), to tell a live call from a quiet one */
  const [llegoEn, setLlegoEn] = useState<number | null>(null)
  const ultimo = useRef(0)

  const leer = useCallback(async () => {
    try {
      const nuevas = await transcripcionApi.list(cId, ultimo.current || undefined)
      setError(false)
      setCargada(true)
      if (nuevas.length === 0) return
      ultimo.current = Math.max(ultimo.current, ...nuevas.map((l) => l.id))
      setLlegoEn(Date.now())
      setLineas((ant) => {
        const vistos = new Set(ant.map((l) => l.id))
        return [...ant, ...nuevas.filter((l) => !vistos.has(l.id))]
      })
    } catch {
      setError(true)
    }
  }, [cId])

  // The screen belongs to one campaign: `cId` does not change while the tab is mounted
  useEffect(() => {
    const primera = setTimeout(() => { void leer() }, 0)
    const t = setInterval(() => { if (!document.hidden) void leer() }, CADA_MS)
    return () => { clearTimeout(primera); clearInterval(t) }
  }, [leer])

  const cambiar = (l: LineaTranscripcion) => setLineas((ant) => ant.map((x) => (x.id === l.id ? l : x)))
  const vaciar = () => { ultimo.current = 0; setLineas([]); setLlegoEn(null) }
  return { lineas, cargada, error, llegoEn, cambiar, vaciar }
}

/** «Transcripción»: what is heard on the session's call and the notes taken from it; a note goes to the log only when the director says so */
export function PanelTranscripcion() {
  const { cId, anotar, soloLectura } = usePantalla()
  const { lineas, cargada, error, llegoEn, cambiar, vaciar } = useTranscripcion(cId)
  const [vista, setVista] = useState<Vista>('notas')
  const [vaciando, setVaciando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  // Ticks every few seconds so «hace 40 s» and the live dot stay true while nothing arrives
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), CADA_MS)
    return () => clearInterval(t)
  }, [])

  const notas = lineas.filter((l) => l.tipo === 'nota')
  const voz = lineas.filter((l) => l.tipo === 'voz')
  const pendientes = notas.filter((n) => n.estado === 'pendiente')
  const ultima = lineas.at(-1) ?? null
  const enDirecto = llegoEn !== null && ahora - llegoEn < EN_DIRECTO_MS

  /** The note goes to the open session of the log (one is opened if none), with its tag when the log knows it */
  const aLaBitacora = async (n: LineaTranscripcion) => {
    const conocida = (ETIQUETAS_APUNTE as readonly string[]).includes(n.etiqueta)
    const actualizada = await transcripcionApi.setEstado(cId, n.id, 'bitacora')
    anotar({ tipo: 'apunte', etiqueta: conocida ? n.etiqueta : 'Apunte', texto: conocida || !n.etiqueta ? n.texto : `${n.etiqueta}: ${n.texto}` })
    cambiar(actualizada)
  }

  const accion = async (f: () => Promise<void>, fallo: string) => {
    setOcupado(true)
    setAviso(null)
    try {
      await f()
    } catch {
      setAviso(fallo)
    } finally {
      setOcupado(false)
    }
  }

  const todasALaBitacora = () =>
    accion(async () => {
      for (const n of pendientes) await aLaBitacora(n)
      setAviso(`${pendientes.length} nota${pendientes.length === 1 ? '' : 's'} pasada${pendientes.length === 1 ? '' : 's'} a la Bitácora.`)
    }, 'No se pudieron pasar todas: las que faltan siguen pendientes.')

  const estadoLlamada = !cargada
    ? 'Leyendo…'
    : error
      ? 'No se puede leer la transcripción: se reintenta sola.'
      : !ultima
        ? 'Aún no ha llegado nada.'
        : enDirecto
          ? `Recibiendo · última línea dicha a las ${hora(ultima.en)}`
          : `Sin líneas nuevas · la última se dijo a las ${hora(ultima.en)}`

  return (
    <div style={stack(16)}>
      <section aria-label="Estado de la transcripción" style={{ ...tarjeta, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Tesela t={enDirecto ? tone.esmeralda : tone.cuarzo} tam={36}><AudioLines size={18} /></Tesela>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontFamily: font.display, fontSize: fs.lg, fontWeight: 600, color: c.text, lineHeight: 1.2 }}>Transcripción de la llamada</h2>
          <p role="status" style={{ fontSize: fs.sm, color: error ? tone.rubi.fg : c.muted, marginTop: 2 }}>
            {enDirecto && <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: radius.full, background: tone.esmeralda.fg, marginRight: 6, verticalAlign: '1px' }} />}
            {estadoLlamada}
          </p>
        </div>
      </section>

      {cargada && lineas.length === 0 ? (
        <EmptyState
          title="Sin transcripción"
          description="Envía a Claude a la llamada de la sesión: lo que se oiga y las notas que saque aparecerán aquí. La pestaña se actualiza cada 5 segundos."
          style={{ padding: '24px 16px' }}
        />
      ) : lineas.length > 0 && (
        <>
          <Segmented<Vista>
            ariaLabel="Qué ver"
            size="sm"
            value={vista}
            onChange={setVista}
            options={[
              { value: 'notas', label: `Notas${pendientes.length ? ` · ${pendientes.length} por revisar` : ''}` },
              { value: 'voz', label: `Lo que se oye · ${voz.length}` },
            ]}
          />

          <p role="status" className={aviso ? undefined : 'sr-only'} style={{ fontSize: fs.sm, color: c.muted }}>{aviso}</p>

          {vista === 'notas' ? (
            notas.length === 0 ? (
              <p style={{ fontSize: fs.sm, color: c.subtle }}>Todavía no hay notas: de momento solo llega lo que se oye.</p>
            ) : (
              <section aria-label="Notas" style={stack(8)}>
                {pendientes.length > 1 && !soloLectura && (
                  <Button size="sm" variant="secondary" icon={<NotebookPen size={15} aria-hidden />} onClick={todasALaBitacora} disabled={ocupado} style={{ alignSelf: 'flex-start' }}>
                    Pasar las {pendientes.length} a la Bitácora
                  </Button>
                )}
                <ol aria-label="Notas de la llamada" style={{ ...listReset, ...stack(6) }}>
                  {[...notas].reverse().map((n) => (
                    <FilaNota
                      key={n.id}
                      nota={n}
                      ocupado={ocupado || soloLectura}
                      onBitacora={() => accion(() => aLaBitacora(n), 'No se pudo pasar la nota a la Bitácora.')}
                      onEstado={(estado) => accion(async () => cambiar(await transcripcionApi.setEstado(cId, n.id, estado)), 'No se pudo cambiar la nota.')}
                    />
                  ))}
                </ol>
              </section>
            )
          ) : voz.length === 0 ? (
            <p style={{ fontSize: fs.sm, color: c.subtle }}>Todavía no ha llegado nada de lo que se oye.</p>
          ) : (
            <ol aria-label="Lo que se oye en la llamada" style={{ ...listReset, ...stack(4) }}>
              {[...voz].reverse().map((l) => (
                <li key={l.id} style={{ display: 'flex', gap: 10, padding: '6px 10px', borderRadius: radius.md, background: c.s1, border: `1px solid ${c.border}` }}>
                  <time dateTime={l.en} style={{ ...numeral, fontSize: fs.sm, fontWeight: 600, color: c.subtle, minWidth: 42 }}>{hora(l.en)}</time>
                  <p style={{ flex: 1, minWidth: 0, fontSize: fs.sm + 1, color: c.text, lineHeight: 1.5 }}>
                    {l.quien && <span style={{ ...eyebrow, fontSize: fs.xs, marginRight: 6 }}>{l.quien}</span>}
                    {l.texto}
                  </p>
                </li>
              ))}
            </ol>
          )}

          {!soloLectura && (
            <Button size="sm" variant="danger" icon={<Trash2 size={15} aria-hidden />} onClick={() => setVaciando(true)} disabled={ocupado} style={{ alignSelf: 'flex-end' }}>
              Vaciar la transcripción
            </Button>
          )}
        </>
      )}

      <ConfirmDialog
        open={vaciando}
        title="¿Vaciar la transcripción?"
        message={`Se borran las ${lineas.length} líneas (lo que se oyó y las notas). Lo que ya pasaste a la Bitácora se queda en la Bitácora.`}
        confirmLabel="Vaciar"
        onConfirm={() => {
          setVaciando(false)
          void accion(async () => { await transcripcionApi.clear(cId); vaciar() }, 'No se pudo vaciar la transcripción.')
        }}
        onCancel={() => setVaciando(false)}
      />
    </div>
  )
}

function FilaNota({
  nota: n, ocupado, onBitacora, onEstado,
}: { nota: LineaTranscripcion; ocupado: boolean; onBitacora: () => void; onEstado: (e: 'pendiente' | 'descartada') => void }) {
  const descartada = n.estado === 'descartada'
  return (
    <li style={{ ...fila, opacity: descartada ? 0.55 : 1 }}>
      <time dateTime={n.en} style={{ ...numeral, fontSize: fs.sm, fontWeight: 600, color: c.subtle, minWidth: 42, paddingTop: 4 }}>{hora(n.en)}</time>
      <div style={{ flex: 1, minWidth: 0, ...stack(6) }}>
        <p style={{ fontSize: fs.sm + 1, color: c.text, lineHeight: 1.5, textDecoration: descartada ? 'line-through' : undefined }}>
          {n.etiqueta && <span style={{ ...pill(tone.cuarzo), marginRight: 6, verticalAlign: '1px' }}>{n.etiqueta}</span>}
          {n.texto}
        </p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {n.estado === 'pendiente' && (
            <>
              <Button size="sm" icon={<NotebookPen size={14} aria-hidden />} onClick={onBitacora} disabled={ocupado}>A la Bitácora</Button>
              <Button size="sm" variant="ghost" icon={<X size={14} aria-hidden />} onClick={() => onEstado('descartada')} disabled={ocupado}>Descartar</Button>
            </>
          )}
          {n.estado === 'bitacora' && <span style={pill(tone.esmeralda)}>En la Bitácora</span>}
          {descartada && (
            <Button size="sm" variant="ghost" icon={<RotateCcw size={14} aria-hidden />} onClick={() => onEstado('pendiente')} disabled={ocupado}>Recuperar</Button>
          )}
        </div>
      </div>
    </li>
  )
}
