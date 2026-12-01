import Hero, { type HeroContent } from '@/components/home/Hero';
import About from '@/components/home/About';
import SelectedPublications from '@/components/home/SelectedPublications';
import News, { type NewsItem } from '@/components/home/News';
import Timeline from '@/components/home/Timeline';
import BindingDemo from '@/components/home/BindingDemo';
import MarkdownLink from '@/components/ui/MarkdownLink';
import ReactMarkdown from 'react-markdown';
import type { BindingDemoData } from '@/lib/bindingDemo';
import type { TimelineItem } from '@/lib/validateContent';
import type { SiteConfig } from '@/lib/config';
import type { Publication } from '@/types/publication';

/** A homepage section from content/about.toml, with its data loaded on the server. */
export interface SectionConfig {
  id: string;
  type: 'markdown' | 'publications' | 'list' | 'timeline' | 'demo';
  title?: string;
  source?: string;
  filter?: string;
  limit?: number;
  content?: string;
  publications?: Publication[];
  items?: NewsItem[];
  timeline?: TimelineItem[];
  demo?: BindingDemoData;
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
        <SelectedPublications key={section.id} publications={section.publications || []} title={section.title} />
      );
    case 'list':
      return <News key={section.id} items={section.items || []} title={section.title} limit={section.limit} />;
    case 'timeline':
      return <Timeline key={section.id} items={section.timeline || []} title={section.title} />;
    case 'demo':
      // The note is Markdown rendered here on the server; only the interactive part hydrates.
      return section.demo ? (
        <BindingDemo
          key={section.id}
          data={section.demo}
          title={section.title}
          note={<ReactMarkdown components={{ a: MarkdownLink }}>{section.demo.note}</ReactMarkdown>}
        />
      ) : null;
    default:
      return null;
  }
}

/** The homepage, rendered on the server; only the email link and BibTeX buttons hydrate. */
export default function HomePage({ data }: { data: HomePageLocaleData }) {

  return (
    <div className="mx-auto max-w-[1040px] px-4 sm:px-6">
      <Hero
        name={data.author.name}
        avatar={data.author.avatar}
        hero={data.hero}
        social={data.social}
        emailToken={data.emailToken}
        emailFallback={data.emailFallback}
      />
      {data.pagesToShow.map((page) => (
        <div key={page.id} className="space-y-16 py-14 md:space-y-20 md:py-20">
          {page.sections.map(renderSection)}
        </div>
      ))}
    </div>
  );
}
