import Image from 'next/image';
import { PenUnderline } from '@/components/pen/Marks';
import EmailLink from '@/components/ui/EmailLink';
import { Markdown, Marked } from '@/components/ui/Markdown';
import type { SiteConfig } from '@/lib/config';

/** The `[hero]` table of content/about.toml, with the bio file read. */
export interface IntroContent {
  tagline: string;
  roleMarkdown: string;
  bioMarkdown: string;
}

interface IntroProps {
  name: string;
  avatar: string;
  hero: IntroContent;
  social: Omit<SiteConfig['social'], 'email'>;
  emailToken?: string;
  emailFallback?: string;
}

function asUrl(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/** The top of the homepage: who Reza is, where they study and what they work on, beside the portrait. */
export default function Intro({ name, avatar, hero, social, emailToken, emailFallback }: IntroProps) {
  const links: Array<{ label: string; href: string }> = [
    { label: 'CV', href: '/cv/' },
    { label: 'Google Scholar', href: asUrl(social.google_scholar) ?? '' },
    { label: 'GitHub', href: asUrl(social.github) ?? '' },
    { label: 'LinkedIn', href: asUrl(social.linkedin) ?? '' },
  ].filter((link) => link.href);

  return (
    <header className="intro">
      {/* A print of the portrait, taped to the sheet. */}
      <figure className="photo">
        <span className="tape" aria-hidden="true" />
        <Image src={avatar} alt={name} width={320} height={400} priority />
      </figure>
      <h1 id="hero-name">
        {name}
        <PenUnderline />
      </h1>
      <p className="role">
        <Markdown inline>{hero.roleMarkdown}</Markdown>
      </p>
      <p className="tagline">
        <Marked text={hero.tagline} />
      </p>
      <div className="bio">
        <Markdown>{hero.bioMarkdown}</Markdown>
      </div>
      <ul className="links" aria-label="Contact and profiles">
        {emailToken && emailFallback && (
          <li>
            <EmailLink token={emailToken} fallbackText={emailFallback} />
          </li>
        )}
        {links.map((link) => (
          <li key={link.label}>
            <a href={link.href} {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </header>
  );
}
