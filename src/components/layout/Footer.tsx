interface FooterProps {
  /** Build date, e.g. "1 December 2026". */
  lastUpdated: string;
  ownerName: string;
}

/** Rendered at build time (server component), so the year and date are the deploy's. */
export default function Footer({ lastUpdated, ownerName }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 border-t border-rule">
      <div className="mx-auto flex max-w-[1040px] flex-col gap-2 px-4 py-8 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © {year} {ownerName}
        </p>
        <p>Last updated {lastUpdated}</p>
        <p>
          <a
            href="https://github.com/xyjoey/PRISM"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-neutral-300 underline-offset-[4px] transition-colors hover:text-accent hover:decoration-accent"
          >
            Built on PRISM
          </a>
        </p>
      </div>
    </footer>
  );
}
