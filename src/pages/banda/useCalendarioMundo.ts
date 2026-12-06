import { useMemo } from 'react'
import { useEra, useWorldConfig } from '../../store/campaignStore'
import type { CalendarioMundo } from '../../worlds/types'
import type { BandaCalendario } from './estado'

/** The book's calendar of the current campaign's era (WorldConfig.calendario); null = lunes … domingo, no dates */
export function useCalendarioMundo(): CalendarioMundo | null {
  const cfg = useWorldConfig()
  const era = useEra()
  return (era && cfg.calendario?.[era]) || null
}

/** The crew's calendar with the world's names, for the functions that write days and dates (fechas.ts) */
export function useCalVista(cal: BandaCalendario): BandaCalendario & { mundo: CalendarioMundo | null } {
  const mundo = useCalendarioMundo()
  return useMemo(() => ({ ...cal, mundo }), [cal, mundo])
}
