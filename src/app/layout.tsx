import type { Metadata, Viewport } from 'next';
import { Reenie_Beanie, STIX_Two_Text } from 'next/font/google';
import './globals.css';
import './sheet.css';
import './pages.css';
import './subpages.css';
import './print.css';
import { PenFilter } from '@/components/pen/Marks';
import { LocaleProvider } from '@/components/ui/LocaleProvider';
import { getConfig, getSiteUrl } from '@/lib/config';
import { getTomlContent } from '@/lib/content';
import { validateTimeline } from '@/lib/validateContent';
import { getRuntimeI18nConfig } from '@/lib/i18n/config';

// Fonts are downloaded at build time and served from this site (no runtime requests to Google).
// The print: STIX Two Text, the typeface of scientific journals. It sets all content.
const print = STIX_Two_Text({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-print',
});

// The pen: a ballpoint scrawl, used only for navigation, headings, dates and notes.
const hand = Reenie_Beanie({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-hand',
});

// The browser's own chrome follows the sheet: white paper by day, the dark one at night.
export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#17181b' },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const config = getConfig();
  const siteUrl = getSiteUrl(config);
  const title = config.site.title;
  const description = config.site.description;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: `%s · ${title}`,
    },
    description,
    keywords: [config.author.name, config.author.institution, 'multimodal representation learning', 'computer vision'],
    authors: [{ name: config.author.name, url: siteUrl }],
    creator: config.author.name,
    icons: {
      icon: config.site.favicon,
    },
    openGraph: {
      type: 'website',
      locale: 'en_US',
      url: siteUrl,
      siteName: title,
      title,
      description,
      images: [{ url: '/og.jpg', width: 1200, height: 630, alt: `${title}: ${description}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/og.jpg'],
    },
  };
}

/** schema.org Person for search engines. Deliberately has no email. */
function buildPersonJsonLd(): string {
  const config = getConfig();
  const siteUrl = getSiteUrl(config);
  const timeline = getTomlContent<unknown>('timeline.toml');
  const pastPlaces = timeline ? validateTimeline(timeline, 'timeline.toml').slice(1).map((item) => item.place) : [];
  const profiles = [config.social.google_scholar, config.social.github, config.social.linkedin].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  );

  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: config.author.name,
    jobTitle: config.author.title,
    url: siteUrl,
    image: `${siteUrl}/avatar2.jpg`,
    affiliation: { '@type': 'CollegeOrUniversity', name: config.author.institution },
    alumniOf: pastPlaces.map((name) => ({ '@type': 'CollegeOrUniversity', name })),
    sameAs: profiles,
  };
  // "<" is escaped so the JSON can never close the surrounding <script>.
  return JSON.stringify(person).replace(/</g, '\\u003c');
}

function buildLocaleBootstrapScript(config: ReturnType<typeof getRuntimeI18nConfig>): string {
  const serializedConfig = JSON.stringify(config).replace(/</g, '\\u003c');

  return `
    try {
      const cfg = ${serializedConfig};
      const storageKey = 'locale-storage';
      const normalize = (value) => typeof value === 'string' ? value.trim().replace('_', '-').toLowerCase() : '';
      const matchLocale = (candidate) => {
        const normalized = normalize(candidate);
        if (!normalized) return null;
        if (cfg.locales.includes(normalized)) return normalized;
        const language = normalized.split('-')[0];
        if (cfg.locales.includes(language)) return language;
        return null;
      };

      let resolved = null;

      if (!cfg.enabled) {
        resolved = cfg.defaultLocale;
      } else if (cfg.persist) {
        resolved = matchLocale(localStorage.getItem(storageKey));
      }

      if (!resolved) {
        if (cfg.mode === 'fixed') {
          resolved = cfg.fixedLocale;
        } else {
          resolved = matchLocale(navigator.language);
        }
      }

      if (!resolved) {
        resolved = cfg.defaultLocale;
      }

      const root = document.documentElement;
      root.lang = resolved;
      root.setAttribute('data-locale', resolved);

      if (cfg.persist) {
        localStorage.setItem(storageKey, resolved);
      }
    } catch (e) {
      const root = document.documentElement;
      root.lang = '${config.defaultLocale}';
      root.setAttribute('data-locale', '${config.defaultLocale}');
    }
  `;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const config = getConfig();
  const runtimeI18n = getRuntimeI18nConfig(config.i18n);

  return (
    <html lang={runtimeI18n.defaultLocale} className={`${print.variable} ${hand.variable}`} suppressHydrationWarning>
      <head>
        <link rel="icon" href={config.site.favicon} type="image/svg+xml" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: buildPersonJsonLd() }} />
        <script
          dangerouslySetInnerHTML={{
            __html: buildLocaleBootstrapScript(runtimeI18n),
          }}
        />
        {/* Without JavaScript the publications filter and "find" line cannot work, so they are not shown. */}
        <noscript>
          <style>{'.tools{display:none}'}</style>
        </noscript>
      </head>
      <body>
        {/* Each page draws its own sheet (src/components/layout/Sheet.tsx): the margin navigation knows which page it is on. */}
        <PenFilter />
        <LocaleProvider config={runtimeI18n}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
