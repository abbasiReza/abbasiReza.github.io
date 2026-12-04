import Link from 'next/link';
import { Row } from '@/components/layout/Row';
import { PenArrow, PenBrace } from '@/components/pen/Marks';
import PaperEntry from '@/components/publications/PaperEntry';
import { firstAuthorRuns, hasEqualContribution } from '@/lib/publicationFormat';
import type { Publication } from '@/types/publication';

interface SelectedResearchProps {
  publications: Publication[];
  title?: string;
  /** The section's `id` in content/about.toml; marks its papers so the site check can count them per section. */
  sectionId?: string;
}

/**
 * The homepage's papers, each with its figure. Papers Reza led are gathered by a brace in the
 * margin, labelled "first author".
 */
export default function SelectedResearch({ publications, title = 'Selected research', sectionId }: SelectedResearchProps) {
  return (
    <section aria-labelledby="selected-research">
      <Row>
        <div className="heading-line">
          <h2 id="selected-research" className="hand">
            {title}
          </h2>
          <Link href="/publications/" className="hand side">
            all papers
            <PenArrow />
          </Link>
        </div>
      </Row>
      {firstAuthorRuns(publications).map((run) => (
        <Row
          key={run.items[0].id}
          className={run.firstAuthor ? 'led' : undefined}
          margin={
            run.firstAuthor && (
              <>
                <span className="hand note">first author</span>
                <PenBrace />
              </>
            )
          }
        >
          {run.items.map((pub) => (
            <PaperEntry key={pub.id} pub={pub} figure card={sectionId} />
          ))}
        </Row>
      ))}
      {hasEqualContribution(publications) && (
        <Row>
          <p className="small legend">* Equal contribution</p>
        </Row>
      )}
    </section>
  );
}
