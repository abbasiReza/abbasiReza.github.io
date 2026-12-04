import { Children, type ReactNode } from 'react';
import type { Components } from 'react-markdown';
import { Row } from '@/components/layout/Row';
import { PageTitle, Sheet } from '@/components/layout/Sheet';
import CvPublications from '@/components/pages/CvPublications';
import { PenArrow } from '@/components/pen/Marks';
import { Markdown } from '@/components/ui/Markdown';
import { splitAtPublications, splitPeriod } from '@/lib/cv';
import type { TextPageConfig } from '@/types/page';
import type { Publication } from '@/types/publication';

interface CvPageProps {
  config: TextPageConfig;
  content: string;
  /** Set when the page's .toml names a bibliography: listed in full at the Markdown's <!-- publications --> line. */
  publications?: Publication[];
  current: string;
}

/**
 * An entry heading such as "### PhD, EPFL · 2026–present". The period after the last " · " is
 * written in the margin; on paper (and in the PDF) it goes back to the end of the line.
 */
function EntryHeading({ children }: { children?: ReactNode }) {
  const parts = Children.toArray(children);
  const last = parts[parts.length - 1];
  if (typeof last === 'string') {
    const { title, period } = splitPeriod(last);
    if (period) {
      return (
        <h3>
          {parts.slice(0, -1)}
          {title}
          <span className="when hand">
            <span className="sr-only"> · </span>
            {period}
          </span>
        </h3>
      );
    }
  }
  return <h3>{children}</h3>;
}

// "##" headings are written by hand; "###" headings give their period to the margin.
const CV_COMPONENTS: Components = {
  h2: ({ children }) => <h2 className="hand">{children}</h2>,
  h3: ({ children }) => <EntryHeading>{children}</EntryHeading>,
};

/** A Markdown page (type = "text"), used for the CV. Offers the PDF when `pdf` is set. */
export default function CvPage({ config, content, publications, current }: CvPageProps) {
  // Throws (failing the build, naming the file) if the Markdown lost its <!-- publications --> line.
  const parts = publications ? splitAtPublications(content, config.source) : null;

  return (
    <Sheet
      current={current}
      lead={
        <PageTitle
          title={config.title}
          description={config.description}
          aside={
            config.pdf && (
              <a href={config.pdf} className="hand side" data-print-hide>
                as a PDF
                <PenArrow />
              </a>
            )
          }
        />
      }
    >
      <Row>
        <div className="cv-body">
          {parts && publications ? (
            <>
              <Markdown components={CV_COMPONENTS}>{parts.before}</Markdown>
              <CvPublications publications={publications} />
              <Markdown components={CV_COMPONENTS}>{parts.after}</Markdown>
            </>
          ) : (
            <Markdown components={CV_COMPONENTS}>{content}</Markdown>
          )}
        </div>
      </Row>
    </Sheet>
  );
}
