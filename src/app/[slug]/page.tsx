import { notFound } from 'next/navigation';
import { getPageConfig, requirePublicFile, requireReferencedFile } from '@/lib/content';
import { validateCardPage } from '@/lib/validateContent';
import { getConfig } from '@/lib/config';
import { parseBibTeX } from '@/lib/bibtexParser';
import DynamicPage, { type DynamicPageLocaleData } from '@/components/pages/DynamicPage';
import {
  BasePageConfig,
  PublicationPageConfig,
  TextPageConfig,
} from '@/types/page';

import { Metadata } from 'next';

function loadDynamicPageData(slug: string, locale?: string): DynamicPageLocaleData | null {
  const pageConfig = getPageConfig(slug, locale) as BasePageConfig | null;

  if (!pageConfig) {
    return null;
  }

  // A mistyped `source` or `pdf` fails the build, naming the page's file, instead of deploying a blank page.
  if (pageConfig.type === 'publication') {
    const pubConfig = pageConfig as PublicationPageConfig;
    const bibtex = requireReferencedFile(pubConfig.source, `${slug}.toml`, 'source', locale);
    return {
      type: 'publication',
      config: pubConfig,
      publications: parseBibTeX(bibtex, locale),
    };
  }

  if (pageConfig.type === 'text') {
    const textConfig = pageConfig as TextPageConfig;
    const content = requireReferencedFile(textConfig.source, `${slug}.toml`, 'source', locale);
    if (textConfig.pdf) {
      requirePublicFile(textConfig.pdf, `${slug}.toml`, 'pdf');
    }
    // The CV lists every paper from the bibliography, so it never falls behind the Publications page.
    const publications = textConfig.publications
      ? parseBibTeX(requireReferencedFile(textConfig.publications, `${slug}.toml`, 'publications', locale), locale)
      : undefined;
    return {
      type: 'text',
      config: textConfig,
      content,
      publications,
    };
  }

  if (pageConfig.type === 'card') {
    return {
      type: 'card',
      config: validateCardPage(pageConfig, `${slug}.toml`),
    };
  }

  return null;
}

export function generateStaticParams() {
  const config = getConfig();
  return config.navigation
    .filter((nav) => nav.type === 'page' && nav.target !== 'about')
    .map((nav) => ({
      slug: nav.target,
    }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const pageConfig = getPageConfig(slug) as BasePageConfig | null;

  if (!pageConfig) {
    return {};
  }

  return {
    title: pageConfig.title,
    description: pageConfig.description,
  };
}

// i18n is off, so each page is built once from content/.
export default async function SlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = loadDynamicPageData(slug);

  if (!data) {
    notFound();
  }

  return <DynamicPage data={data} current={`/${slug}/`} />;
}
