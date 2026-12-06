import client from './client'
import type { LineaTranscripcion } from '../types'

type EstadoNota = Exclude<LineaTranscripcion['estado'], ''>

// «Transcripción» of the GM screen (TranscripcionController): lines of the session's call and notes taken from them. Director only.
export const transcripcionApi = {
  /** Oldest first: the lines after `despuesDe` (an id), or the last ones when it is absent */
  list: (campaignId: number, despuesDe?: number) =>
    client
      .get<LineaTranscripcion[]>(`/campaigns/${campaignId}/gm-screen/transcripcion`, { params: despuesDe ? { despuesDe } : undefined })
      .then((r) => r.data),

  setEstado: (campaignId: number, lineId: number, estado: EstadoNota) =>
    client.patch<LineaTranscripcion>(`/campaigns/${campaignId}/gm-screen/transcripcion/${lineId}`, { estado }).then((r) => r.data),

  clear: (campaignId: number) => client.delete(`/campaigns/${campaignId}/gm-screen/transcripcion`),
}
