import Image from 'next/image';
import { Row } from '@/components/layout/Row';
import { PageTitle, Sheet } from '@/components/layout/Sheet';
import { Markdown } from '@/components/ui/Markdown';
import type { CardItem, CardPageConfig } from '@/types/page';

function ProjectTitle({ item }: { item: CardItem }) {
  if (!item.link) {
    return <>{item.title}</>;
  }
  const external = /^https?:\/\//.test(item.link);
  return (
    <a href={item.link} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {item.title}
    </a>
  );
}

/**
 * A page of items (type = "card"), used for Projects. Each item's subtitle is the handwritten note
 * in the margin; its title, text and tags are in print.
 */
export default function ProjectsPage({ config, current }: { config: CardPageConfig; current: string }) {
  return (
    <Sheet
      current={current}
      lead={
        <PageTitle title={config.title} description={config.description && <Markdown inline>{config.description}</Markdown>} />
      }
    >
      {config.items.map((item) => (
        <Row key={item.title} className="project" margin={item.subtitle && <span className="hand label">{item.subtitle}</span>}>
          <article>
            {item.image && (
              <div className="fig wide">
                <Image src={item.image} alt="" width={640} height={360} sizes="(min-width: 760px) 420px, 100vw" />
              </div>
            )}
            <h2>
              <ProjectTitle item={item} />
              {item.date && <span className="small"> {item.date}</span>}
            </h2>
            {item.content && (
              <div className="prose">
                <Markdown>{item.content}</Markdown>
              </div>
            )}
            {item.tags && item.tags.length > 0 && <p className="tags">{item.tags.join(', ')}</p>}
          </article>
        </Row>
      ))}
    </Sheet>
  );
}
