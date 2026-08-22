'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function MotionShell({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (reducedMotion()) return undefined;
    let cancelled = false;
    let scroll: { destroy: () => void } | null = null;
    import('locomotive-scroll').then(({ default: LocomotiveScroll }) => {
      if (cancelled) return;
      scroll = new LocomotiveScroll({ lenisOptions: { lerp: 0.08, duration: 1.1, smoothWheel: true }, scrollCallback: () => ScrollTrigger.update() });
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    }).catch((error) => console.warn('Smooth scrolling unavailable:', error));
    return () => { cancelled = true; scroll?.destroy(); };
  }, []);

  useGSAP(() => {
    if (reducedMotion()) return;
    const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
    timeline.from('[data-reveal="eyebrow"]', { y: 10, opacity: 0, duration: 0.4 })
      .from('[data-reveal="title"]', { y: 20, opacity: 0, duration: 0.55 }, '-=0.22')
      .from('[data-reveal="body"]', { y: 12, opacity: 0, duration: 0.4 }, '-=0.25')
      .from('[data-reveal="actions"]', { y: 10, opacity: 0, duration: 0.35 }, '-=0.22');

    gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((group) => {
      gsap.from(group.children, { y: 16, opacity: 0, duration: 0.45, stagger: 0.055, delay: 0.1, ease: 'power3.out', scrollTrigger: { trigger: group, start: 'top 88%', once: true } });
    });
    gsap.utils.toArray<HTMLElement>('[data-scroll-reveal]').forEach((element) => {
      gsap.from(element, { y: 22, opacity: 0, duration: 0.55, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 90%', once: true } });
    });
    gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((element) => {
      gsap.to(element, { y: Number(element.dataset.parallax || 20), ease: 'none', scrollTrigger: { trigger: element, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }, { scope: root, dependencies: [pathname], revertOnUpdate: true });

  return <div ref={root}>{children}</div>;
}
