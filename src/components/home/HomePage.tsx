import Hero, { type HeroContent } from '@/components/home/Hero';
import About from '@/components/home/About';
import SelectedPublications from '@/components/home/SelectedPublications';
import News, { type NewsItem } from '@/components/home/News';
import Timeline from '@/components/home/Timeline';
import type { TimelineItem } from '@/lib/validateContent';
import type { SiteConfig } from '@/lib/config';
import type { Publication } from '@/types/publication';
import type { ClipSkyData } from '@/lib/skyTypes';

/** A homepage section from content/about.toml, with its data loaded on the server. */
export interface SectionConfig {
  id: string;
  type: 'markdown' | 'publications' | 'list' | 'timeline';
  title?: string;
  source?: string;
  filter?: string;
  limit?: number;
  content?: string;
  /** Publications only: the CLIP sky data shown as Fig. 1, and the sentence beside it. */
  figure?: string;
  lead?: string;
  sky?: ClipSkyData;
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
  hero: HeroContent;
  pagesToShow: PageData[];
}


function renderSection(section: SectionConfig) {
  switch (section.type) {
    case 'markdown':
      return <About key={section.id} content={section.content || ''} title={section.title} />;
    case 'publications':
      return (
        <SelectedPublications
          key={section.id}
          publications={section.publications || []}
          title={section.title}
          lead={section.lead}
          sky={section.sky}
        />
      );
    case 'list':
      return <News key={section.id} items={section.items || []} title={section.title} limit={section.limit} />;
    case 'timeline':
      return <Timeline key={section.id} items={section.timeline || []} title={section.title} />;
    default:
      return null;
  }
}

/** The homepage, rendered on the server: who Reza is, then the sections (Selected research opens with Fig. 1, the CLIP sky). */
export default function HomePage({ data }: { data: HomePageLocaleData }) {
  return (
    <>
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6">
        <Hero
          name={data.author.name}
          avatar={data.author.avatar}
          hero={data.hero}
          social={data.social}
          emailToken={data.emailToken}
          emailFallback={data.emailFallback}
        />
      </div>
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6">
        {data.pagesToShow.map((page) => (
          <div key={page.id} className="space-y-16 py-14 md:space-y-20 md:py-20">
            {page.sections.map(renderSection)}
          </div>
        ))}
      </div>
    </>
  );
}
