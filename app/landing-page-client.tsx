'use client';

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Search } from 'lucide-react';
import { GhostCoreHero } from '@/components/landing/ghost-core-hero';
import { InteractiveWorkbench } from '@/components/landing/interactive-workbench';
import { SequenceDemoPanel } from '@/components/landing/sequence-demo-panel';
import { GhostDoodleFooter } from '@/components/landing/ghost-doodle-footer';
import { WhyChooseGhost } from '@/components/landing/why-choose-ghost';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export interface LandingPageClientProps {
  isAuthenticated?: boolean;
}

interface ProofStep {
  step: string;
  title: string;
  description: string;
  endpoint: string;
}

const VERIFICATION_STEPS: ReadonlyArray<ProofStep> = [
  {
    step: '01',
    title: 'Indexed account discovery',
    description:
      'Queries verified business records across vertical directories while auditing public sites for frameworks and missing conversion pixels.',
    endpoint: 'GET /api/b2b-database/search',
  },
  {
    step: '02',
    title: 'Waterfall pattern inference',
    description:
      'Resolves decision-maker addresses through sequential provider lookups and deterministic domain pattern scoring.',
    endpoint: 'POST /api/enrichment/waterfall',
  },
  {
    step: '03',
    title: 'Live MX and RCPT TO probe',
    description:
      'Connects directly to recipient mail exchangers over RFC-5321 to identify catch-all domains and invalid mailboxes before sending.',
    endpoint: 'HELO 250 / RCPT TO 250',
  },
];

export function LandingPageClient({ isAuthenticated = false }: LandingPageClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [heroQueryInput, setHeroQueryInput] = useState('');
  const [heroSearch, setHeroSearch] = useState<{ query: string; nonce: number }>({
    query: '',
    nonce: 0,
  });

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

  const handleHeroSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHeroSearch((prev) => ({
      query: heroQueryInput.trim(),
      nonce: prev.nonce + 1,
    }));
  };

  const trimmedHeroQuery = heroQueryInput.trim();
  const claimHref = trimmedHeroQuery
    ? `/signup?claim=${encodeURIComponent(trimmedHeroQuery)}`
    : '/signup';

  const landingThemeVars = {
    '--surface-void': '#f8f7f3',
    '--surface-carbon': '#ffffff',
    '--surface-obsidian': '#f2efe9',
    '--surface-hairline': 'rgba(23, 23, 23, 0.09)',
    '--ink-primary': '#171717',
    '--ink-secondary': '#5c5852',
    '--ink-tertiary': '#74716c',
    '--signal-emerald': '#ff7a2f',
    '--signal-emerald-ink': '#ffffff',
    '--signal-amber': '#d97706',
    '--signal-crimson': '#dc2626',
    '--font-body': "var(--font-onest), 'Onest', ui-sans-serif, system-ui, sans-serif",
  } as CSSProperties;

  return (
    <div
      ref={containerRef}
      style={landingThemeVars}
      className="min-h-screen w-full overflow-x-clip bg-[var(--surface-void)] font-body text-[var(--ink-primary)] antialiased selection:bg-[var(--signal-emerald)] selection:text-[var(--signal-emerald-ink)]"
    >
      {/* Warm Paper Isometric Core Hero & Sticky Navbar */}
      <GhostCoreHero isAuthenticated={isAuthenticated} />

      <main className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {/* Live B2B Directory Workbench */}
        <section id="directory" className="scroll-mt-24 border-t border-[var(--surface-hairline)] pt-14 pb-14 sm:pt-20 sm:pb-20">
          <div className="space-y-4">
            <h2 className="font-display text-[30px] font-normal leading-[1.12] tracking-[-0.025em] text-[var(--ink-primary)] [text-wrap:balance] sm:text-[40px]">
              Query the live 1M+ B2B directory.
            </h2>

            <p className="max-w-[58ch] text-base leading-[1.5] text-[var(--ink-secondary)] sm:text-[17px]">
              Search verified accounts, inspect stack gaps, and test live SMTP deliverability before launching a sequence.
            </p>

            <form
              onSubmit={handleHeroSubmit}
              className="flex max-w-2xl flex-col gap-3 pt-1 sm:flex-row sm:items-center"
            >
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
                />
                <input
                  type="search"
                  value={heroQueryInput}
                  onChange={(event) => setHeroQueryInput(event.target.value)}
                  placeholder="Dentists in Miami, HVAC in Austin, or domain"
                  aria-label="Search live B2B directory"
                  className="h-[44px] w-full rounded-[16px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] pl-11 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)] sm:text-base"
                />
              </div>

              <button
                type="submit"
                className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--signal-emerald)] px-6 text-sm font-medium text-[var(--signal-emerald-ink)] transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                Search live directory
              </button>

              <Link
                href={isAuthenticated ? '/dashboard' : claimHref}
                className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]"
              >
                {isAuthenticated ? 'Open workspace' : 'Start free'}
              </Link>
            </form>
          </div>

          <div className="mt-7" data-parallax="18">
            <InteractiveWorkbench
              initialQuery={heroSearch.query}
              searchNonce={heroSearch.nonce}
              onQueryChange={setHeroQueryInput}
            />
          </div>
        </section>

        {/* Waterfall & SMTP Proof */}
        <section
          id="deliverability"
          className="reveal-up scroll-mt-20 border-t border-[var(--surface-hairline)] py-16 sm:py-20"
        >
          <div className="mb-10 max-w-2xl sm:mb-12">
            <h2 className="font-display text-[30px] font-normal leading-[1.15] tracking-[-0.02em] text-[var(--ink-primary)] [text-wrap:balance] sm:text-[40px]">
              Every inbox verified before dispatch.
            </h2>
            <p className="mt-3 max-w-[58ch] text-base leading-[1.5] text-[var(--ink-secondary)]">
              Discovery, enrichment waterfall, and live socket verification run in sequence so outbound volume never hits dead mailboxes.
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[var(--surface-hairline)] border-y border-[var(--surface-hairline)] md:grid-cols-3 md:divide-x md:divide-y-0">
            {VERIFICATION_STEPS.map((item, index) => (
              <div
                key={item.step}
                className={`py-7 md:py-8 ${
                  index === 0
                    ? 'md:pr-8'
                    : index === 1
                      ? 'md:px-8'
                      : 'md:pl-8'
                }`}
              >
                <span className="font-mono text-sm tabular-nums text-[var(--ink-tertiary)]">
                  {item.step}
                </span>
                <h3 className="mt-3 text-lg font-medium text-[var(--ink-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-[1.6] text-[var(--ink-secondary)]">
                  {item.description}
                </p>
                <p className="mt-4 font-mono text-xs text-[var(--ink-tertiary)]">
                  {item.endpoint}
                </p>
              </div>
            ))}
          </div>
        </section>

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
