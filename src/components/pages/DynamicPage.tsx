import PublicationsList from '@/components/publications/PublicationsList';
import TextPage from '@/components/pages/TextPage';
import CardPage from '@/components/pages/CardPage';
import { Publication } from '@/types/publication';
import {
  PublicationPageConfig,
  TextPageConfig,
  CardPageConfig,
} from '@/types/page';

export type DynamicPageLocaleData =
  | { type: 'publication'; config: PublicationPageConfig; publications: Publication[] }
  | { type: 'text'; config: TextPageConfig; content: string; publications?: Publication[] }
  | { type: 'card'; config: CardPageConfig };

/** Publications, CV and Projects pages, rendered on the server (the publications list hydrates for search). */
export default function DynamicPage({ data: pageData }: { data: DynamicPageLocaleData }) {

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-12 sm:px-6 md:py-16">
      {pageData.type === 'publication' && (
        <PublicationsList config={pageData.config} publications={pageData.publications} />
      )}
      {pageData.type === 'text' && (
        <TextPage config={pageData.config} content={pageData.content} publications={pageData.publications} />
      )}
      {pageData.type === 'card' && (
        <CardPage config={pageData.config} />
      )}
    </div>
  );
}
