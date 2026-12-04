import { PageTitle, Sheet } from '@/components/layout/Sheet';
import CvPage from '@/components/pages/CvPage';
import ProjectsPage from '@/components/pages/ProjectsPage';
import PublicationsList from '@/components/publications/PublicationsList';
import type { CardPageConfig, PublicationPageConfig, TextPageConfig } from '@/types/page';
import type { Publication } from '@/types/publication';

export type DynamicPageLocaleData =
  | { type: 'publication'; config: PublicationPageConfig; publications: Publication[] }
  | { type: 'text'; config: TextPageConfig; content: string; publications?: Publication[] }
  | { type: 'card'; config: CardPageConfig };

interface DynamicPageProps {
  data: DynamicPageLocaleData;
  /** The page's own address, e.g. "/publications/": the margin navigation circles it. */
  current: string;
}

/** Publications, CV and Projects pages, rendered on the server (the publications list hydrates for its filter). */
export default function DynamicPage({ data, current }: DynamicPageProps) {
  if (data.type === 'publication') {
    return (
      <Sheet current={current} lead={<PageTitle title={data.config.title} description={data.config.description} />}>
        <PublicationsList publications={data.publications} />
      </Sheet>
    );
  }
  if (data.type === 'text') {
    return <CvPage config={data.config} content={data.content} publications={data.publications} current={current} />;
  }
  return <ProjectsPage config={data.config} current={current} />;
}
