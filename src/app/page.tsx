import { getConfig } from '@/lib/config';
import { ContentError, getBibtexContent, getMarkdownContent, requireTomlContent } from '@/lib/content';
import { validateHero, validateNews } from '@/lib/validateContent';
import { parseBibTeX } from '@/lib/bibtexParser';
import { obfuscateEmail } from '@/lib/email';
import HomePageClient, { type HomePageLocaleData, type SectionConfig } from '@/components/home/HomePageClient';
import { getRuntimeI18nConfig } from '@/lib/i18n/config';

function processSections(sections: SectionConfig[], locale?: string): SectionConfig[] {
  return sections.map((section: SectionConfig) => {
    switch (section.type) {
      case 'markdown':
        return {
          ...section,
          content: section.source ? getMarkdownContent(section.source, locale) : '',
        };
      case 'publications': {
        const bibtex = getBibtexContent('publications.bib', locale);
        const allPubs = parseBibTeX(bibtex, locale);
        const filteredPubs = section.filter === 'selected'
          ? allPubs.filter((p) => p.selected)
          : allPubs;
        return {
          ...section,
          publications: filteredPubs.slice(0, section.limit || 5),
        };
      }
      case 'list': {
        const items = section.source
          ? validateNews(requireTomlContent(section.source, locale), section.source)
          : [];
        return { ...section, items };
      }
      default:
        return section;
    }
  });
}

function loadPageDataForLocale(locale: string | undefined): HomePageLocaleData {
  const localeConfig = getConfig(locale);
  const aboutConfig = requireTomlContent<{ sections?: SectionConfig[] }>('about.toml', locale);
  const hero = validateHero(aboutConfig, 'about.toml');

  const bioMarkdown = getMarkdownContent(hero.bio, locale);
  if (!bioMarkdown.trim()) {
    throw new ContentError(`content/about.toml: hero.bio: "${hero.bio}" is missing or empty`);
  }

  // The address never reaches the client: only an obfuscated token and a "[at]" fallback do.
  const { email, ...social } = localeConfig.social;

  return {
    author: localeConfig.author,
    social,
    emailToken: email ? obfuscateEmail(email) : undefined,
    emailFallback: email ? email.replace('@', ' [at] ').replaceAll('.', ' [dot] ') : undefined,
    hero: { headline: hero.headline, roleMarkdown: hero.role, bioMarkdown },
    pagesToShow: [{
      type: 'about',
      id: 'about',
      sections: processSections(aboutConfig.sections || [], locale),
    }],
  };
}

export default function Home() {
  const baseConfig = getConfig();
  const runtimeI18n = getRuntimeI18nConfig(baseConfig.i18n);
  const targetLocales = runtimeI18n.enabled ? runtimeI18n.locales : [runtimeI18n.defaultLocale];

  const dataByLocale: Record<string, HomePageLocaleData> = {};

  for (const locale of targetLocales) {
    dataByLocale[locale] = loadPageDataForLocale(locale);
  }

  if (!dataByLocale[runtimeI18n.defaultLocale]) {
    dataByLocale[runtimeI18n.defaultLocale] = loadPageDataForLocale(undefined);
  }

  return <HomePageClient dataByLocale={dataByLocale} defaultLocale={runtimeI18n.defaultLocale} />;
}
