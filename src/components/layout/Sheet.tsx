import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { getConfig } from '@/lib/config';
import { PenCircle, PenUnderline } from '@/components/pen/Marks';

/** "/publications/" and "/publications" are the same page. */
function samePage(a: string, b: string): boolean {
  const trim = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);
  return trim(a) === trim(b);
}

interface SheetProps {
  /** The page's `href` in content/config.toml's navigation; "" when the page is not in it (the 404). */
  current: string;
  /** The top of the page, beside the handwritten navigation: the intro or the page title. */
  lead: ReactNode;
  /** The rows below. */
  children?: ReactNode;
}

/**
 * A sheet of paper: the handwritten navigation in the margin (the page you are on is circled), the
 * page's rows, and the date it was last updated (the build date, so it is the deploy's).
 */
export function Sheet({ current, lead, children }: SheetProps) {
  const { navigation } = getConfig();
  const now = new Date();
  const updated = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="sheet" style={{ '--nav-items': navigation.length } as CSSProperties}>
      <nav className="contents hand" aria-label="Main">
        {navigation.map((item, index) => {
          const here = samePage(item.href, current);
          const label = (
            <>
              {item.title}
              {here && <PenCircle seed={index} />}
            </>
          );
          return item.href.startsWith('/') ? (
            <Link key={item.href} href={item.href} aria-current={here ? 'page' : undefined}>
              {label}
            </Link>
          ) : (
            <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          );
        })}
      </nav>
      <main>
        <div className="row">
          <div className="margin" />
          <div className="body lead">{lead}</div>
        </div>
        {children}
      </main>
      <footer className="updated hand">
        last updated <time dateTime={now.toISOString().slice(0, 10)}>{updated}</time>
      </footer>
    </div>
  );
}

interface PageTitleProps {
  title: string;
  description?: ReactNode;
  /** Sits to the right of the title, e.g. the CV's PDF link. */
  aside?: ReactNode;
}

/** The top of a subpage: whose site this is (a link home), then the printed title, underlined in pen. */
export function PageTitle({ title, description, aside }: PageTitleProps) {
  return (
    <header className="page-title">
      <p className="running" data-print-hide>
        <Link href="/">{getConfig().author.name}</Link>
      </p>
      <div className="title-line">
        <h1>
          {title}
          <PenUnderline />
        </h1>
        {aside}
      </div>
      {description && <p className="standfirst">{description}</p>}
    </header>
  );
}
