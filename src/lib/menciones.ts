/** How each kind of [[mention]] of a chronicle is drawn (Diario, «Lo sucedido» of La banda) */
import { Drama, Flag, Sparkles, UserRound, type LucideIcon } from 'lucide-react'
import { tone, type Tone } from '../theme'
import type { DiaryMentionType } from '../types'

// ── Mention types: gem tone + Lucide glyph (colour is never the only cue) ──

export const MENTION_STYLE: Record<DiaryMentionType, { tone: Tone; label: string; icon: LucideIcon | null }> = {
  pj:      { tone: tone.amatista,  label: 'PJ',      icon: UserRound },
  npc:     { tone: tone.heliodoro, label: 'NPC',     icon: Drama },
  spren:   { tone: tone.esmeralda, label: 'Spren',   icon: Sparkles },
  faction: { tone: tone.rubi,      label: 'Facción', icon: Flag },
  unknown: { tone: tone.cuarzo,    label: '',        icon: null },
}
