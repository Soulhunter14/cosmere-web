import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gmScreenApi } from '../../api/gmScreen'

/** Groups of the missions of the GM screen (reserve and session), for linking an event to one: only the director reads them */
export function useMisionesPantalla(campaignId: number): string[] {
  const q = useQuery({
    queryKey: ['gm-screen-misiones', campaignId],
    queryFn: () => gmScreenApi.get(campaignId),
    staleTime: 60_000,
    retry: false,
  })
  return useMemo(() => {
    const estado = (q.data?.state ?? {}) as { reserva?: unknown; escenasPropias?: unknown }
    const escenas = [estado.reserva, estado.escenasPropias].flatMap((l) => (Array.isArray(l) ? l : []))
    // Each scene keeps its mission in a `grupo:` line of its Markdown (docs/pantalla-director/guion-formato.md)
    const grupoDe = (e: unknown) => {
      const md = e && typeof e === 'object' ? (e as { md?: unknown }).md : null
      return typeof md === 'string' ? (/^grupo:[ \t]*(.+)$/m.exec(md)?.[1] ?? '').trim() : ''
    }
    const grupos = escenas.map(grupoDe)
    return [...new Set(grupos.filter(Boolean))].sort((a, b) => a.localeCompare(b))
  }, [q.data])
}
