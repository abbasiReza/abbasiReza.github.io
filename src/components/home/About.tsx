import { Row } from '@/components/layout/Row';
import { Markdown } from '@/components/ui/Markdown';

interface AboutProps {
  content: string;
  title?: string;
}

/** A free-form Markdown section on the homepage (type = "markdown" in content/about.toml). */
export default function About({ content, title = 'About' }: AboutProps) {
  return (
    <section aria-labelledby="about-section">
      <Row>
        <h2 id="about-section" className="hand">
          {title}
        </h2>
      </Row>
      <Row>
        <div className="prose">
          <Markdown>{content}</Markdown>
        </div>
      </Row>
    </section>
  );
}
