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
    const eyebrow = root.current?.querySelectorAll('[data-reveal="eyebrow"]');
    if (eyebrow && eyebrow.length > 0) timeline.from(eyebrow, { y: 10, opacity: 0, duration: 0.4 });

    const title = root.current?.querySelectorAll('[data-reveal="title"]');
    if (title && title.length > 0) timeline.from(title, { y: 20, opacity: 0, duration: 0.55 }, eyebrow && eyebrow.length > 0 ? '-=0.22' : '+=0');

    const body = root.current?.querySelectorAll('[data-reveal="body"]');
    if (body && body.length > 0) timeline.from(body, { y: 12, opacity: 0, duration: 0.4 }, (eyebrow?.length || title?.length) ? '-=0.25' : '+=0');

    const actions = root.current?.querySelectorAll('[data-reveal="actions"]');
    if (actions && actions.length > 0) timeline.from(actions, { y: 10, opacity: 0, duration: 0.35 }, (eyebrow?.length || title?.length || body?.length) ? '-=0.22' : '+=0');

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
