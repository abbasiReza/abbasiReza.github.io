import Link from 'next/link';
import { Row } from '@/components/layout/Row';
import { Sheet } from '@/components/layout/Sheet';
import { PenUnderline } from '@/components/pen/Marks';

export default function NotFound() {
  return (
    <Sheet
      current=""
      lead={
        <header className="page-title">
          <p className="hand lost" aria-hidden="true">
            404
          </p>
          <div className="title-line">
            <h1>
              Page not found
              <PenUnderline />
            </h1>
          </div>
          <p className="standfirst">The page you are looking for may have moved when this site was redesigned.</p>
        </header>
      }
    >
      <Row>
        <p className="entry">
          <Link href="/">Back to the first page</Link>
        </p>
      </Row>
    </Sheet>
  );
}
