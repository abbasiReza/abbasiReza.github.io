import About from '@/components/home/About';
import Education from '@/components/home/Education';
import Intro, { type IntroContent } from '@/components/home/Intro';
import News, { type NewsItem } from '@/components/home/News';
import SelectedResearch from '@/components/home/SelectedResearch';
import { Sheet } from '@/components/layout/Sheet';
import type { SiteConfig } from '@/lib/config';
import type { TimelineItem } from '@/lib/validateContent';
import type { Publication } from '@/types/publication';

/** A homepage section from content/about.toml, with its data loaded on the server. */
export interface SectionConfig {
  id: string;
  type: 'markdown' | 'publications' | 'list' | 'timeline';
  title?: string;
  source?: string;
  filter?: string;
  limit?: number;
  content?: string;
  /** Publications only: "date" (default) or "first-author" (the owner's first-author papers first). */
  order?: string;
  publications?: Publication[];
  items?: NewsItem[];
  timeline?: TimelineItem[];
}

export interface PageData {
  type: 'about';
  id: string;
  sections: SectionConfig[];
}

export interface HomePageLocaleData {
  author: SiteConfig['author'];
  social: Omit<SiteConfig['social'], 'email'>;
  emailToken?: string;
  emailFallback?: string;
  hero: IntroContent;
  pagesToShow: PageData[];
}

function renderSection(section: SectionConfig) {
  switch (section.type) {
    case 'markdown':
      return <About key={section.id} content={section.content || ''} title={section.title} />;
    case 'publications':
      return (
        <SelectedResearch
          key={section.id}
          sectionId={section.id}
          publications={section.publications || []}
          title={section.title}
        />
      );
    case 'list':
      return <News key={section.id} items={section.items || []} title={section.title} limit={section.limit} />;
    case 'timeline':
      return <Education key={section.id} items={section.timeline || []} title={section.title} />;
    default:
      return null;
  }
}

/** The homepage, rendered on the server: who Reza is, then the sections in content/about.toml's order. */
export default function HomePage({ data }: { data: HomePageLocaleData }) {
  return (
    <Sheet
      current="/"
      lead={
        <Intro
          name={data.author.name}
          avatar={data.author.avatar}
          hero={data.hero}
          social={data.social}
          emailToken={data.emailToken}
          emailFallback={data.emailFallback}
        />
      }
    >
      {data.pagesToShow.flatMap((page) => page.sections.map(renderSection))}
    </Sheet>
  );
}
