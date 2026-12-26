'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { GhostCoreHero } from '@/components/landing/ghost-core-hero';
import { InteractiveWorkbench } from '@/components/landing/interactive-workbench';
import { SequenceDemoPanel } from '@/components/landing/sequence-demo-panel';
import { GhostDoodleFooter } from '@/components/landing/ghost-doodle-footer';
import { WhyChooseGhost } from '@/components/landing/why-choose-ghost';
import { AnimatedPipelineBeam } from '@/components/motion/animated-pipeline-beam';
import { LiveGuardrailPulse } from '@/components/motion/live-guardrail-pulse';
import { ProcessStepper } from '@/components/ui/process-stepper-line-art';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export interface LandingPageClientProps {
  isAuthenticated?: boolean;
}

export function LandingPageClient({ isAuthenticated = false }: LandingPageClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [heroQueryInput, setHeroQueryInput] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('js-ready');

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        smoothWheel: true,
      });

      lenis.on('scroll', ScrollTrigger.update);
      const tickerCallback = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);

      const scope = containerRef.current;
      const revealTargets = scope
        ? gsap.utils.toArray<HTMLElement>('.reveal-up', scope)
        : [];

      revealTargets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.92) {
          el.classList.add('is-visible');
          return;
        }

        ScrollTrigger.create({
          trigger: el,
          start: 'top 88%',
          once: true,
          onEnter: () => el.classList.add('is-visible'),
        });
      });

      const parallaxTargets = scope
        ? gsap.utils.toArray<HTMLElement>('[data-parallax]', scope)
        : [];

      parallaxTargets.forEach((el) => {
        const speed = Number(el.dataset.parallax || 24);
        gsap.fromTo(
          el,
          { y: speed },
          {
            y: -speed,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          }
        );
      });

      ScrollTrigger.refresh();

      return () => {
        gsap.ticker.remove(tickerCallback);
        lenis.destroy();
      };
    });

    return () => {
      mm.revert();
      root.classList.remove('js-ready');
    };
  }, []);

  const trimmedHeroQuery = heroQueryInput.trim();
  const claimHref = trimmedHeroQuery
    ? `/signup?claim=${encodeURIComponent(trimmedHeroQuery)}`
    : '/signup';

  return (
    <div
      ref={containerRef}
      className="min-h-screen w-full overflow-x-clip bg-[var(--surface-void)] font-body text-[var(--ink-primary)] antialiased selection:bg-[var(--signal-emerald)] selection:text-[var(--signal-emerald-ink)]"
    >
      {/* Warm Paper Isometric Core Hero & Sticky Navbar */}
      <GhostCoreHero isAuthenticated={isAuthenticated} />

      <main className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {/* Live B2B Directory Workbench */}
        <section id="directory" className="scroll-mt-24 border-t border-[var(--surface-hairline)] pt-14 pb-14 sm:pt-20 sm:pb-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-3">
              <h2 className="font-display text-[30px] font-normal leading-[1.12] tracking-[-0.025em] text-[var(--ink-primary)] [text-wrap:balance] sm:text-[40px]">
                Query the live 1M+ B2B directory.
              </h2>

              <p className="max-w-[58ch] text-base leading-[1.5] text-[var(--ink-secondary)] sm:text-[17px]">
                Search verified accounts, inspect stack gaps, and test live SMTP deliverability before launching a sequence.
              </p>
            </div>

            <Link
              href={isAuthenticated ? '/dashboard' : claimHref}
              className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
            >
              {isAuthenticated ? 'Open workspace' : 'Start free'}
            </Link>
          </div>

          <div className="mt-7" data-parallax="18">
            <InteractiveWorkbench
              onQueryChange={setHeroQueryInput}
            />
          </div>
        </section>

        {/* Scroll-driven Process Stepper (replaces static 3-step proof grid) */}
        <div
          id="deliverability"
          className="scroll-mt-20 border-t border-[var(--surface-hairline)]"
        >
          <ProcessStepper stepLength={50} />
        </div>

        {/* Visual Sequence & Spintax Studio */}
        <section id="sequences" className="reveal-up scroll-mt-20 py-16 sm:py-20">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-display text-[30px] font-normal leading-[1.15] tracking-[-0.02em] text-[var(--ink-primary)] [text-wrap:balance] sm:text-[40px]">
              Outreach built around real stack gaps.
            </h2>
            <p className="mt-3 max-w-[58ch] text-base leading-[1.5] text-[var(--ink-secondary)]">
              Branch follow-ups on opens and replies while generating unique Spintax copy for every recipient in your sending pool.
            </p>
          </div>

          <div data-parallax="22">
            <SequenceDemoPanel />
          </div>
        </section>

        {/* Interactive System Architecture & Safety Gates */}
        <section id="architecture" className="reveal-up scroll-mt-20 space-y-6 py-16 sm:py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-[30px] font-normal leading-[1.15] tracking-[-0.02em] text-[var(--ink-primary)] [text-wrap:balance] sm:text-[40px]">
              One calm core behind every signal.
            </h2>
            <p className="mt-3 max-w-[58ch] text-base leading-[1.5] text-[var(--ink-secondary)]">
              Explore the live request path from scraping to verified outreach, with budget, prompt, and bounce guardrails built in.
            </p>
          </div>
          <AnimatedPipelineBeam />
          <LiveGuardrailPulse />
        </section>

        {/* Why Choose Ghost AI — 8-Card Interactive Bento */}
        <WhyChooseGhost />

        {/* Closing Action Band */}
        <section className="reveal-up border-t border-[var(--surface-hairline)] py-16 sm:py-20">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-[30px] font-normal leading-[1.15] tracking-[-0.02em] text-[var(--ink-primary)] [text-wrap:balance] sm:text-[40px]">
                Start prospecting with live records.
              </h2>
              <p className="mt-3 max-w-[54ch] text-base leading-[1.5] text-[var(--ink-secondary)]">
                Create a workspace to unlock full contact profiles, run live SMTP checks, and launch your first sequence.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href={isAuthenticated ? '/dashboard' : '/login'}
                className="inline-flex h-[44px] items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                {isAuthenticated ? 'Open workspace' : 'Sign in'}
              </Link>
              <Link
                href={isAuthenticated ? '/dashboard/database' : claimHref}
                className="inline-flex h-[44px] items-center justify-center rounded-full bg-[var(--signal-emerald)] px-6 text-sm font-medium text-[var(--signal-emerald-ink)] transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                {isAuthenticated ? 'Search directory' : 'Start free'}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Interactive Ghost AI Doodle Crew Footer */}
      <GhostDoodleFooter
        preset="auto"
        actions={[
          {
            label: isAuthenticated ? 'Open Workspace' : 'Claim Free Leads',
            href: isAuthenticated ? '/dashboard/database' : claimHref,
            icon: 'bolt',
            variant: 'solid',
          },
          {
            label: 'Explore Directory',
            href: '#directory',
            icon: 'target',
            variant: 'outline',
          },
        ]}
      />
    </div>
  );
}
