import { gsap } from 'gsap'
import { useEffect, useRef } from 'react'

const getPrefersReduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useGSAPOnce(cb: () => void | (() => void), deps: any[] = []) {
  const run = useRef(false)
  useEffect(() => {
    if (getPrefersReduced()) return
    if (!run.current) {
      run.current = true
      const cleanup = cb()
      return () => { if (typeof cleanup === 'function') cleanup() }
    }
  }, deps)
}

export const animateCountUp = (el: HTMLElement | null, to: number, duration = 0.8, money = false, delay = 0) => {
  if (!el || getPrefersReduced()) {
    if (el) el.textContent = money ? `Rs ${new Intl.NumberFormat('en-IN').format(Math.round(to/100))}` : new Intl.NumberFormat('en-IN').format(to)
    return
  }
  const obj = { v: 0 }
  gsap.to(obj, {
    v: to,
    duration,
    delay,
    ease: 'power2.out',
    onUpdate: () => {
      const v = Math.round(obj.v)
      el.textContent = money ? `Rs ${new Intl.NumberFormat('en-IN').format(Math.round(v/100))}` : new Intl.NumberFormat('en-IN').format(v)
    }
  })
}

export const slidePill = (pill: HTMLElement | null | undefined, target: HTMLElement | null | undefined, duration = 0.3) => {
  if (!pill || !target || getPrefersReduced()) return
  const { top, height } = target.getBoundingClientRect()
  const parentTop = (pill.parentElement?.getBoundingClientRect().top || 0)
  gsap.to(pill, { y: top - parentTop, height, duration, ease: 'power3.out' })
}

export const fadeUp = (selector: string, stagger = 0.05) => {
  if (getPrefersReduced()) return
  gsap.from(selector, { y: 12, opacity: 0, duration: 0.4, stagger, ease: 'power2.out' })
}

export const dashboardEntrance = (
  opts: { hero: string; heroInner: string; stats: string; panels: string },
  timing: { panelsAt?: number; panelsStagger?: number } = {},
) => {
  if (getPrefersReduced()) return
  const { panelsAt = 0.45, panelsStagger = 0.08 } = timing
  const root = document.documentElement
  root.classList.add('dx-entering')
  const tl = gsap.timeline({
    defaults: { ease: 'power3.out', clearProps: 'transform,opacity' },
    onComplete: () => root.classList.remove('dx-entering'),
  })
  tl.from(opts.hero, { y: 18, opacity: 0, duration: 0.5 }, 0)
    .from(opts.heroInner, { y: 10, opacity: 0, duration: 0.4, stagger: 0.06 }, 0.08)
    .from(opts.stats, { y: 16, scale: 0.97, opacity: 0, duration: 0.45, stagger: 0.08 }, 0.15)
    .from(opts.panels, { y: 16, opacity: 0, duration: 0.4, stagger: panelsStagger }, panelsAt)
  return tl
}

export const drawPath = (selector: string) => {
  if (getPrefersReduced()) return
  const nodes = document.querySelectorAll<SVGPathElement>(selector)
  nodes.forEach(path => {
    const len = path.getTotalLength()
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len })
    gsap.to(path, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.out' })
  })
}

export const toastIn = (el: HTMLElement | null) => {
  if (!el || getPrefersReduced()) return
  gsap.fromTo(el, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: 'power2.out' })
}
