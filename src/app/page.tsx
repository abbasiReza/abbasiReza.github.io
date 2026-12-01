import { getConfig } from '@/lib/config';
import { ContentError, getBibtexContent, getMarkdownContent, requireJsonContent, requireTomlContent } from '@/lib/content';
import { validateBindingDemo } from '@/lib/bindingDemo';
import { validateHero, validateNews, validateTimeline } from '@/lib/validateContent';
import { sortNewestFirst } from '@/lib/format';
import { parseBibTeX } from '@/lib/bibtexParser';
import { obfuscateEmail } from '@/lib/email';
import HomePage, { type HomePageLocaleData, type SectionConfig } from '@/components/home/HomePage';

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
          ? sortNewestFirst(validateNews(requireTomlContent(section.source, locale), section.source))
          : [];
        return { ...section, items };
      }
      case 'demo': {
        const demo = section.source
          ? validateBindingDemo(requireJsonContent(section.source, locale), section.source)
          : undefined;
        return { ...section, demo };
      }
      case 'timeline': {
        const timeline = section.source
          ? validateTimeline(requireTomlContent(section.source, locale), section.source)
          : [];
        return { ...section, timeline };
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

// i18n is off, so the homepage is built once from content/.
export default function Home() {
  return <HomePage data={loadPageDataForLocale(undefined)} />;
}
