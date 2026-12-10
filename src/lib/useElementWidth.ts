import { useEffect, useRef, useState } from 'react'

/**
 * Tracks the rendered width of an element so SVG charts can draw in real
 * pixels instead of stretching a fixed viewBox (which distorts tick labels).
 */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setWidth(el.getBoundingClientRect().width)
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return [ref, width] as const
}
