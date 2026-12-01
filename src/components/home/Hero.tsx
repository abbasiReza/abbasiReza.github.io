import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import EmailLink from '@/components/ui/EmailLink';
import MarkdownLink from '@/components/ui/MarkdownLink';
import type { SiteConfig } from '@/lib/config';
import type { ClipSkyData } from '@/lib/skyTypes';

export interface HeroContent {
  tagline: string;
  roleMarkdown: string;
  bioMarkdown: string;
  sky: ClipSkyData;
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

function asUrl(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/** The top of the homepage: who Reza is, where they study, and what they work on, beside the portrait. */
export default function Hero({ name, avatar, hero, social, emailToken, emailFallback }: HeroProps) {
  const links: Array<{ label: string; href: string }> = [
    { label: 'CV', href: '/cv/' },
    { label: 'Scholar', href: asUrl(social.google_scholar) ?? '' },
    { label: 'GitHub', href: asUrl(social.github) ?? '' },
    { label: 'LinkedIn', href: asUrl(social.linkedin) ?? '' },
  ].filter((link) => link.href);

  return (
    <section
      aria-labelledby="hero-name"
      className="grid items-start gap-8 pb-10 pt-8 md:grid-cols-[minmax(0,1fr)_260px] md:gap-14 md:pb-10 md:pt-10 lg:grid-cols-[minmax(0,1fr)_280px]"
    >
      <div className="min-w-0">
        <h1
          id="hero-name"
          className="font-serif text-[clamp(2.4rem,5vw,3.25rem)] font-semibold leading-[1.02] tracking-[-0.022em] text-foreground"
        >
          {name}
        </h1>
        <div className="mt-3 text-lg leading-snug text-foreground md:text-xl">
          <ReactMarkdown components={{ p: ({ children }) => <p>{children}</p>, a: MarkdownLink }}>
            {hero.roleMarkdown}
          </ReactMarkdown>
        </div>
        {/* Serif on purpose: on a phone this is the largest text (the LCP element), and the serif face is preloaded. */}
        <p className="mt-5 max-w-[46ch] font-serif text-[1.25rem] leading-snug text-foreground text-pretty md:text-[1.35rem]">
          {hero.tagline}
        </p>
        <div className="mt-4 max-w-[62ch] space-y-3 text-neutral-700 text-pretty">
          <ReactMarkdown components={{ a: MarkdownLink }}>{hero.bioMarkdown}</ReactMarkdown>
        </div>
        <ul
          className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-[0.8125rem] uppercase tracking-[0.12em]"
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

      <figure className="order-first md:order-none">
        <Image
          src={avatar}
          alt={name}
          width={320}
          height={400}
          priority
          className="h-auto w-32 rounded-[3px] border border-rule bg-card object-cover shadow-[6px_6px_0_0_var(--rule)] sm:w-40 md:w-full"
        />
      </figure>
    </section>
  );
}
