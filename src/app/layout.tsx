import type { Metadata } from 'next';
import { IBM_Plex_Mono, Source_Sans_3, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import Navigation from '@/components/layout/Navigation';
import Footer from '@/components/layout/Footer';
import { ThemeProvider } from '@/components/ui/ThemeProvider';
import { LocaleProvider } from '@/components/ui/LocaleProvider';
import { getConfig, getSiteUrl } from '@/lib/config';
import { getTomlContent } from '@/lib/content';
import { validateTimeline } from '@/lib/validateContent';
import { getRuntimeI18nConfig } from '@/lib/i18n/config';

// Fonts are downloaded at build time and served from this site (no runtime requests to Google).
// Only the headline face is preloaded (it is the largest element above the fold).
const serif = Source_Serif_4({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-source-serif-4',
});

const sans = Source_Sans_3({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  preload: false,
  variable: '--font-source-sans-3',
});

const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  preload: false,
  variable: '--font-ibm-plex-mono',
});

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
  // Stamped at build time, so the footer always shows when the live site was last deployed.
  const lastUpdated = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <html
      lang={runtimeI18n.defaultLocale}
      className={`${serif.variable} ${sans.variable} ${mono.variable} scroll-smooth`}
      suppressHydrationWarning
    >
      <head>
        <link rel="icon" href={config.site.favicon} type="image/svg+xml" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: buildPersonJsonLd() }} />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem('theme-storage');
                const parsed = theme ? JSON.parse(theme) : null;
                const setting = parsed?.state?.theme || 'system';
                const prefersDark = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                const effective = setting === 'dark' ? 'dark' : (setting === 'light' ? 'light' : (prefersDark ? 'dark' : 'light'));
                var root = document.documentElement;
                root.classList.add(effective);
                root.setAttribute('data-theme', effective);
              } catch (e) {
                var root = document.documentElement;
                root.classList.add('light');
                root.setAttribute('data-theme', 'light');
              }
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: buildLocaleBootstrapScript(runtimeI18n),
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <LocaleProvider config={runtimeI18n}>
            <Navigation items={config.navigation} siteTitle={config.site.title} />
            <main className="min-h-[70vh]">
              {children}
            </main>
            <Footer lastUpdated={lastUpdated} ownerName={config.author.name} />
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
