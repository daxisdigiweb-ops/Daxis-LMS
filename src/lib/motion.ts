import { gsap } from 'gsap'
import { useEffect, useRef } from 'react'

const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useGSAPOnce(cb: () => void | (() => void), deps: any[] = []) {
  const run = useRef(false)
  useEffect(() => {
    if (prefersReduced) return
    if (!run.current) {
      run.current = true
      const cleanup = cb()
      return () => { if (typeof cleanup === 'function') cleanup() }
    }
  }, deps)
}

export const animateCountUp = (el: HTMLElement | null, to: number, duration = 0.8) => {
  if (!el || prefersReduced) { if (el) el.textContent = new Intl.NumberFormat('en-IN').format(to); return }
  gsap.fromTo(el, { innerText: 0 }, {
    innerText: to,
    duration,
    snap: { innerText: 1 },
    ease: 'power2.out',
    onUpdate: () => {
      const v = Number(el!.textContent || '0')
      el!.textContent = new Intl.NumberFormat('en-IN').format(v)
    }
  })
}

export const slidePill = (pill: HTMLElement | null | undefined, target: HTMLElement | null | undefined, duration = 0.3) => {
  if (!pill || !target || prefersReduced) return
  const { top, height } = target.getBoundingClientRect()
  const parentTop = (pill.parentElement?.getBoundingClientRect().top || 0)
  gsap.to(pill, { y: top - parentTop, height, duration, ease: 'power3.out' })
}

export const fadeUp = (selector: string, stagger = 0.05) => {
  if (prefersReduced) return
  gsap.from(selector, { y: 12, opacity: 0, duration: 0.4, stagger, ease: 'power2.out' })
}

export const drawPath = (selector: string) => {
  if (prefersReduced) return
  gsap.from(selector, { drawSVG: '0% 0%', duration: 0.8, ease: 'power2.out' })
}

export const toastIn = (el: HTMLElement | null) => {
  if (!el || prefersReduced) return
  gsap.fromTo(el, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: 'power2.out' })
}
