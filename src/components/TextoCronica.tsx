/**
 * The text of a chronicle, as the Diario and «Lo sucedido» of La banda show it: paragraphs, `- ` lists and [[mentions]] of PJ, NPC,
 * spren and factions as chips; and the session number in the book's gold medallion.
 */
import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { CosmereIcon } from './CosmereIcon'
import { c, font, numeral, radius } from '../theme'
import type { DiaryMentionType } from '../types'
import { MENTION_STYLE } from '../lib/menciones'

const listReset: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 }

/** Inline [[mention]] inside the chronicle text (also «who was there» in a place of «Lo sucedido») */
export function MentionChip({ type, display }: { type: DiaryMentionType; display: string }) {
  const s = MENTION_STYLE[type]
  const Icon = s.icon
  return (
    <span
      style={{
        display: 'inline',
        padding: '1px 7px 2px',
        borderRadius: radius.xs,
        background: s.tone.bg,
        border: `1px solid ${s.tone.border}`,
        color: s.tone.fg,
        fontFamily: font.ui,
        fontSize: '0.8em',
        fontWeight: 600,
        letterSpacing: '0.005em',
        whiteSpace: 'nowrap',
      }}
    >
      {Icon && <Icon size="0.95em" aria-hidden style={{ display: 'inline-block', verticalAlign: '-0.12em', marginRight: 4 }} />}
      {s.label && <span className="sr-only">{s.label}: </span>}
      {display}
    </span>
  )
}

// ── Body renderer ──────────────────────────────────────────────────────────
// Mention parsing is unchanged ([[pj - …]], [[npc - …]], [[spren - …]], [[facción - …]], anything else = unknown).
// Lines are grouped into real blocks so the markup is valid: paragraphs (<p>, single line breaks kept as <br/>)
// and '- ' bullet lines (<ul><li>).

function renderBody(body: string): ReactNode[] {
  const parts = body.split(/(\[\[[^\]]+\]\])/g)

  const blocks: ReactNode[] = []
  let paragraph: ReactNode[][] = []
  let list: ReactNode[][] = []
  let line: ReactNode[] = []
  let lineText = ''
  let lineHasMention = false
  let lineIsItem = false
  let lineStarted = false

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const lines = paragraph
    blocks.push(
      <p key={`b${blocks.length}`}>
        {lines.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{l}</Fragment>)}
      </p>,
    )
    paragraph = []
  }
  const flushList = () => {
    if (list.length === 0) return
    const items = list
    blocks.push(
      <ul key={`b${blocks.length}`} style={{ ...listReset, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((l, k) => (
          <li key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, paddingLeft: 2 }}>
            <CosmereIcon name="ornamento-rombo" size={8} style={{ color: c.goldOrnament }} />
            <span style={{ minWidth: 0 }}>{l}</span>
          </li>
        ))}
      </ul>,
    )
    list = []
  }
  const endLine = () => {
    if (!lineHasMention && lineText.trim() === '') {
      flushParagraph()
      flushList()
    } else if (lineIsItem) {
      flushParagraph()
      list.push(line)
    } else {
      flushList()
      paragraph.push(line)
    }
    line = []
    lineText = ''
    lineHasMention = false
    lineIsItem = false
    lineStarted = false
  }

  parts.forEach((part, i) => {
    const match = part.match(/^\[\[([^\]]+)\]\]$/)
    if (!match) {
      part.split('\n').forEach((text, j) => {
        if (j > 0) endLine()
        let shown = text
        if (!lineStarted && text.startsWith('- ')) {
          lineIsItem = true
          shown = text.slice(2)
        }
        if (text !== '') lineStarted = true
        lineText += text
        if (shown) line.push(<Fragment key={`${i}-${j}`}>{shown}</Fragment>)
      })
      return
    }

    const raw = match[1].trim()
    const lower = raw.toLowerCase()
    let type: DiaryMentionType = 'unknown'
    let display = raw

    if (lower.startsWith('pj -')) { type = 'pj'; display = raw.replace(/^pj\s*-\s*/i, '') }
    else if (lower.startsWith('npc -')) { type = 'npc'; display = raw.replace(/^npc\s*-\s*/i, '') }
    else if (lower.startsWith('spren -')) { type = 'spren'; display = raw.replace(/^spren\s*-\s*/i, '') }
    else if (/^facci[oó]n\s*-/i.test(lower)) { type = 'faction'; display = raw.replace(/^facci[oó]n\s*-\s*/i, '') }

    lineHasMention = true
    lineStarted = true
    line.push(<MentionChip key={i} type={type} display={display} />)
  })
  endLine()
  flushParagraph()
  flushList()
  return blocks
}

/** A chronicle's text: paragraphs, `- ` lists and [[mentions]] as chips */
export function TextoCronica({ texto }: { texto: string }) {
  return <>{renderBody(texto)}</>
}

// ── Session number inside the book's gold medallion ────────────────────────

export function SessionMedallion({ n, size = 44 }: { n: number; size?: number }) {
  return (
    <span
      aria-hidden
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        background: 'radial-gradient(circle at 50% 35%, var(--gold-bg), transparent 70%)',
        color: c.goldOrnament,
      }}
    >
      <CosmereIcon name="ornamento-medallon" size={size} square style={{ position: 'absolute', inset: 0 }} />
      <span style={{ ...numeral, position: 'relative', fontSize: Math.round(size * 0.34), letterSpacing: 0, color: c.text }}>
        {String(n).padStart(2, '0')}
      </span>
    </span>
  )
}
