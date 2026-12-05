/**
 * Helpers for a `Tabs` strip that may not fit its container (it already scrolls horizontally, with no visible scrollbar): edge fades
 * so the hidden tabs are discoverable, and the selected tab kept in view. The strip is looked up as the `[role="tablist"]` inside
 * `wrapRef`, a `position: relative` wrapper that also holds the fades.
 */
import { useEffect, useState, type CSSProperties, type RefObject } from 'react'
import { radius } from '../theme'

/** Which edges of the strip still hide tabs. `active` is false while the strip is not mounted (closed sheet, page still loading). */
export function useScrollFades(wrapRef: RefObject<HTMLDivElement | null>, active: boolean) {
  const [fades, setFades] = useState({ start: false, end: false })
  useEffect(() => {
    if (!active) return
    const el = wrapRef.current?.querySelector<HTMLElement>('[role="tablist"]')
    if (!el) return
    const update = () => {
      const start = el.scrollLeft > 2
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      setFades((f) => (f.start === start && f.end === end ? f : { start, end }))
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    return () => { ro.disconnect(); el.removeEventListener('scroll', update) }
  }, [wrapRef, active])
  return fades
}

/** Scrolls the strip just enough for the selected tab to be whole and clear of the fades, whenever `selected` changes. */
export function useKeepSelectedTabVisible(wrapRef: RefObject<HTMLDivElement | null>, active: boolean, selected: string) {
  useEffect(() => {
    if (!active) return
    const list = wrapRef.current?.querySelector<HTMLElement>('[role="tablist"]')
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !tab) return
    const lr = list.getBoundingClientRect()
    const tr = tab.getBoundingClientRect()
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    if (tr.left < lr.left + 28) list.scrollBy({ left: tr.left - lr.left - 28, behavior })
    else if (tr.right > lr.right - 28) list.scrollBy({ left: tr.right - lr.right + 28, behavior })
  }, [wrapRef, active, selected])
}

/** The fade laid over one edge of the strip, in the strip's own colour; `r` is the strip's corner radius. */
export const fadeEdge = (side: 'left' | 'right', r: number = radius.full): CSSProperties => ({
  position: 'absolute', top: 1, bottom: 1, [side]: 1, width: 32, pointerEvents: 'none',
  borderRadius: side === 'left' ? `${r}px 0 0 ${r}px` : `0 ${r}px ${r}px 0`,
  background: `linear-gradient(${side === 'left' ? '90deg' : '270deg'}, var(--surface-1) 30%, transparent)`,
})
