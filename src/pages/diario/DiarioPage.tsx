import { useId, useState, type CSSProperties } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { diaryApi } from '../../api/diary'
import { Button, EmptyState, PageHeader, SectionTitle, Sheet, Spinner } from '../../components/ui'
import { CosmereIcon } from '../../components/CosmereIcon'
import { useWorldConfig } from '../../store/campaignStore'
import { buttonReset, c, eyebrow, font, fs, page, radius, shadow, titleText, type Tone } from '../../theme'
import type { DiaryEntry, DiaryMentionType } from '../../types'
import { SessionMedallion, TextoCronica } from '../../components/TextoCronica'
import { MENTION_STYLE } from '../../lib/menciones'

const LEGEND_LABELS: Record<string, string> = { pj: 'Personajes', npc: 'NPCs', spren: 'Spren', faction: 'Facciones' }

/** Small chip for participant names and legend entries */
const chip = (t: Tone): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '2px 9px',
  borderRadius: radius.full,
  background: t.bg,
  border: `1px solid ${t.border}`,
  color: t.fg,
  fontFamily: font.ui,
  fontSize: fs.xs,
  fontWeight: 600,
  lineHeight: 1.45,
  whiteSpace: 'nowrap',
})

const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }


// ── Diary entry sheet ──────────────────────────────────────────────────────

function DiaryEntrySheet({ entry, onClose }: { entry: DiaryEntry; onClose: () => void }) {
  const legendId = useId()
  const { features } = useWorldConfig()
  // Legend order. Spren mentions are a feature of the world (WorldConfig.features.mencionSpren), so its legend entry goes with it
  const legendTypes = (['pj', 'npc', 'spren', 'faction'] as DiaryMentionType[]).filter((type) => type !== 'spren' || features.mencionSpren)
  return (
    <Sheet
      open
      onClose={onClose}
      maxWidth={620}
      title={
        <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <SessionMedallion n={entry.number} size={52} />
          <span style={{ display: 'block', minWidth: 0 }}>
            <span style={{ ...eyebrow, display: 'block', color: c.gold, marginBottom: 4 }}>Sesión {entry.number}</span>
            <span style={{ ...titleText, display: 'block', fontSize: fs.xl, color: c.text }}>{entry.title}</span>
          </span>
        </span>
      }
      footer={
        <Button variant="secondary" size="lg" fullWidth onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {/* Participants */}
      {entry.participants.length > 0 && (
        <ul aria-label="Participantes" style={{ ...listReset, display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          {entry.participants.map((p) => (
            <li key={p} style={chip(MENTION_STYLE.pj.tone)}>{p}</li>
          ))}
        </ul>
      )}

      {/* Full-width gold filete under the left-aligned header: height follows the ornament's own proportions */}
      <CosmereIcon
        name="ornamento-filete"
        size={5}
        style={{ display: 'flex', width: '100%', height: 'auto', aspectRatio: '384.77 / 5.2', color: c.goldOrnament, marginBottom: 20 }}
      />

      {/* Body: long-form reading. Focusable (and focused first) so the keyboard can scroll a long chronicle. */}
      <article
        tabIndex={0}
        aria-label={`Crónica de la sesión ${entry.number}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8em',
          maxWidth: '62ch',
          fontFamily: font.display,
          fontSize: fs.lg,
          lineHeight: 1.65,
          color: c.text,
          overflowWrap: 'break-word',
        }}
      >
        <TextoCronica texto={entry.body} />
      </article>

      {/* Mention legend */}
      {entry.mentions.length > 0 && (
        <section
          aria-labelledby={legendId}
          style={{ marginTop: 28, padding: '14px 16px 16px', borderRadius: radius.md, background: c.s2, border: `1px solid ${c.border}` }}
        >
          <SectionTitle as="h3" id={legendId} style={{ marginBottom: 12 }}>En esta sesión</SectionTitle>
          <dl style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: 0 }}>
            {legendTypes.map((type) => {
              const items = entry.mentions.filter(m => m.type === type)
              if (items.length === 0) return null
              const s = MENTION_STYLE[type]
              const Icon = s.icon
              return (
                <div key={type} style={{ display: 'grid', gridTemplateColumns: '104px minmax(0, 1fr)', gap: 10, alignItems: 'start' }}>
                  <dt style={{ ...eyebrow, color: s.tone.fg, display: 'flex', alignItems: 'center', gap: 6, minHeight: 24 }}>
                    {Icon && <Icon size={14} aria-hidden />}
                    {LEGEND_LABELS[type]}
                  </dt>
                  <dd style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: 0 }}>
                    {items.map(m => (
                      <span key={m.raw} style={chip(s.tone)}>{m.display}</span>
                    ))}
                  </dd>
                </div>
              )
            })}
          </dl>
        </section>
      )}
    </Sheet>
  )
}

// ── Diary entry card ───────────────────────────────────────────────────────

function DiaryEntryCard({ entry, index, onClick }: { entry: DiaryEntry; index: number; onClick: () => void }) {
  const id = useId()

  const cleanPreview = entry.preview.replace(/\[\[([^\]]+)\]\]/g, (_, raw) => {
    return raw.replace(/^(pj|npc|spren|facci[oó]n)\s*-\s*/i, '').trim()
  })

  const hasParticipants = entry.participants.length > 0
  const describedBy = [hasParticipants && `${id}-p`, `${id}-x`].filter(Boolean).join(' ')

  return (
    <li className="rise" style={{ '--i': index } as CSSProperties}>
      <button
        type="button"
        onClick={onClick}
        aria-haspopup="dialog"
        aria-labelledby={`${id}-n ${id}-t`}
        aria-describedby={describedBy}
        className="ui-card ui-card--interactive"
        style={{
          ...buttonReset,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 14,
          width: '100%',
          padding: '16px 14px 16px 16px',
          textAlign: 'left',
          background: c.s1,
          border: `1px solid ${c.border}`,
          borderRadius: radius.lg,
          boxShadow: shadow[1],
        }}
      >
        <SessionMedallion n={entry.number} />

        <span style={{ display: 'block', flex: 1, minWidth: 0 }}>
          <span id={`${id}-n`} className="sr-only">Sesión {entry.number}</span>
          <span id={`${id}-t`} style={{ display: 'block', fontFamily: font.display, fontSize: 19, fontWeight: 600, lineHeight: 1.25, color: c.text }}>
            {entry.title}
          </span>

          {/* Participants */}
          {hasParticipants && (
            <span id={`${id}-p`} style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
              <span className="sr-only">Participantes:</span>
              {entry.participants.slice(0, 5).map((p) => (
                <span key={p} style={chip(MENTION_STYLE.pj.tone)}>{p}</span>
              ))}
              {entry.participants.length > 5 && (
                <span style={{ fontSize: fs.xs, fontWeight: 600, color: c.subtle, alignSelf: 'center', paddingLeft: 2 }}>
                  +{entry.participants.length - 5}
                </span>
              )}
            </span>
          )}

          <span
            id={`${id}-x`}
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              marginTop: 8,
              fontFamily: font.display,
              fontSize: fs.md,
              lineHeight: 1.45,
              color: c.muted,
            }}
          >
            {cleanPreview}
          </span>
        </span>

        <ChevronRight size={18} aria-hidden style={{ color: c.subtle, alignSelf: 'center', flexShrink: 0 }} />
      </button>
    </li>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────

export function DiarioPage() {
  const { campaignId } = useParams<{ campaignId: string }>()
  const cId = Number(campaignId)
  const [selected, setSelected] = useState<DiaryEntry | null>(null)
  const cfg = useWorldConfig()

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['diary', cId],
    queryFn: () => diaryApi.getAll(cId),
  })

  if (isLoading) return <Spinner />

  return (
    <div style={page}>
      <PageHeader
        title="Diario de campaña"
        subtitle={`${entries.length} ${entries.length !== 1 ? 'sesiones' : 'sesión'}`}
      />

      {entries.length === 0 ? (
        <EmptyState
          icon={<CosmereIcon name={cfg.emblema} size={28} />}
          title="El diario está vacío"
          description="Las crónicas de cada sesión aparecerán aquí."
        />
      ) : (
        <ul style={{ ...listReset, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {entries.map((e, i) => (
            <DiaryEntryCard key={e.slug} entry={e} index={i} onClick={() => setSelected(e)} />
          ))}
        </ul>
      )}

      {selected && <DiaryEntrySheet entry={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
