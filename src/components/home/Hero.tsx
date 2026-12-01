import ReactMarkdown from 'react-markdown';
import EmailLink from '@/components/ui/EmailLink';
import ClipSky from '@/components/home/sky/ClipSky';
import NightLink from '@/components/home/sky/NightLink';
import StillGlobe from '@/components/home/sky/StillGlobe';
import SkyNote from '@/components/home/SkyNote';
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
  hero: HeroContent;
  social: Omit<SiteConfig['social'], 'email'>;
  emailToken?: string;
  emailFallback?: string;
}

const linkClass =
  'underline decoration-1 underline-offset-[5px] decoration-night-ink/35 transition-colors hover:text-night-coral hover:decoration-night-coral';

function asUrl(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/** The homepage's dark hero band: who Reza is on the left, the CLIP sky on the right. */
export default function Hero({ name, hero, social, emailToken, emailFallback }: HeroProps) {
  const links: Array<{ label: string; href: string }> = [
    { label: 'CV', href: '/cv/' },
    { label: 'Scholar', href: asUrl(social.google_scholar) ?? '' },
    { label: 'GitHub', href: asUrl(social.github) ?? '' },
    { label: 'LinkedIn', href: asUrl(social.linkedin) ?? '' },
  ].filter((link) => link.href);
  const stars = hero.sky.pairs.length * 2;
  const label = `A globe of ${stars} stars: ${hero.sky.pairs.length} photos and their captions, placed on a sphere by CLIP ViT-L/14.`;

  return (
    <section aria-labelledby="hero-name" data-clip-sky className="night-band">
      <div className="mx-auto grid max-w-[1040px] items-center gap-2 px-4 pb-8 pt-4 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] md:gap-10 md:pb-10 md:pt-8">
        <div className="order-2 min-w-0 md:order-1">
          <div className="font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-night-muted">
            <ReactMarkdown components={{ p: ({ children }) => <p>{children}</p>, a: NightLink }}>
              {hero.roleMarkdown}
            </ReactMarkdown>
          </div>
          <h1
            id="hero-name"
            className="mt-4 font-serif text-[clamp(2.6rem,6vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-night-ink"
          >
            {name}
          </h1>
          {/* Serif on purpose: the tagline is the page's largest text (its LCP element), and the serif face is the preloaded one. */}
          <p className="mt-5 max-w-[38ch] font-serif text-[1.25rem] leading-snug text-night-soft text-pretty md:text-[1.4rem]">
            {hero.tagline}
          </p>
          <ul
            className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-[0.8125rem] uppercase tracking-[0.12em] text-night-ink"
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

        <figure className="order-1 mx-auto w-full max-w-[460px] md:order-2">
          <ClipSky pairs={hero.sky.pairs.map(({ id, caption, photo, image, text }) => ({ id, caption, photo, image, text }))}>
            <StillGlobe data={hero.sky} label={label} />
          </ClipSky>
        </figure>
      </div>
      <SkyNote data={hero.sky} />
    </section>
  );
}
