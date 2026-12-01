'use client';

import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import EmailLink from '@/components/ui/EmailLink';
import type { SiteConfig } from '@/lib/config';

export interface HeroContent {
  headline: string;
  roleMarkdown: string;
  bioMarkdown: string;
}

interface HeroProps {
  name: string;
  avatar: string;
  hero: HeroContent;
  social: Omit<SiteConfig['social'], 'email'>;
  emailToken?: string;
  emailFallback?: string;
}

const linkClass =
  'underline decoration-1 underline-offset-[5px] decoration-neutral-300 transition-colors hover:text-accent hover:decoration-accent';

const markdownLink = ({ href, children }: { href?: string; children?: ReactNode }) => (
  <a
    href={href}
    className="text-foreground underline decoration-accent/50 underline-offset-[3px] transition-colors hover:decoration-accent"
    {...(href?.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
  >
    {children}
  </a>
);

// Staggered reveal for everything below the headline (disabled under prefers-reduced-motion).
const reveal = (step: number): CSSProperties => ({ '--i': step } as CSSProperties);

function asUrl(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export default function Hero({ name, avatar, hero, social, emailToken, emailFallback }: HeroProps) {
  const endsWithStop = hero.headline.endsWith('.');
  const headlineBody = endsWithStop ? hero.headline.slice(0, -1) : hero.headline;

  const links: Array<{ label: string; href: string }> = [
    { label: 'CV', href: '/cv/' },
    { label: 'Scholar', href: asUrl(social.google_scholar) ?? '' },
    { label: 'GitHub', href: asUrl(social.github) ?? '' },
    { label: 'LinkedIn', href: asUrl(social.linkedin) ?? '' },
  ].filter((link) => link.href);

  return (
    <section
      aria-labelledby="hero-name"
      className="grid items-start gap-10 border-b border-rule pb-14 pt-10 md:grid-cols-[minmax(0,1fr)_260px] md:gap-14 md:pb-20 md:pt-20 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="min-w-0">
        <h1
          id="hero-name"
          className="reveal font-mono text-[0.8125rem] font-medium uppercase tracking-[0.2em] text-muted"
          style={reveal(0)}
        >
          {name}
        </h1>

        <p className="mt-5 font-serif text-[clamp(2.25rem,5.4vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.022em] text-foreground text-balance">
          {headlineBody}
          {endsWithStop && <span className="text-rouge">.</span>}
        </p>

        <div className="reveal mt-6 text-lg leading-snug text-foreground md:text-xl" style={reveal(1)}>
          <ReactMarkdown components={{ p: ({ children }) => <p>{children}</p>, a: markdownLink }}>
            {hero.roleMarkdown}
          </ReactMarkdown>
        </div>

        <div className="reveal mt-5 max-w-[62ch] space-y-4 text-neutral-700 text-pretty" style={reveal(2)}>
          <ReactMarkdown components={{ a: markdownLink }}>{hero.bioMarkdown}</ReactMarkdown>
        </div>

        <ul
          className="reveal mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-[0.8125rem] uppercase tracking-[0.12em]"
          style={reveal(3)}
          aria-label="Contact and profiles"
        >
          {emailToken && emailFallback && (
            <li>
              <EmailLink token={emailToken} fallbackText={emailFallback} className={linkClass} />
            </li>
          )}
          {links.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                className={linkClass}
                {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <figure className="reveal order-first md:order-none" style={reveal(1)}>
        <Image
          src={avatar}
          alt={name}
          width={320}
          height={356}
          priority
          className="h-auto w-32 rounded-[3px] border border-rule bg-card object-cover shadow-[6px_6px_0_0_var(--rule)] sm:w-40 md:w-full"
        />
      </figure>
    </section>
  );
}
