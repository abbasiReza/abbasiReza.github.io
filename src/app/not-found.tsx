import Link from 'next/link';

const linkClass =
  'underline decoration-neutral-300 underline-offset-[4px] transition-colors hover:text-accent hover:decoration-accent';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[1040px] flex-col justify-center px-4 py-24 sm:px-6">
      <p className="font-mono text-[0.8125rem] font-medium uppercase tracking-[0.2em] text-muted">404</p>
      <h1 className="mt-4 font-serif text-[clamp(2.25rem,5vw,3.25rem)] font-semibold leading-tight tracking-[-0.02em] text-foreground">
        Page not found<span className="text-rouge">.</span>
      </h1>
      <p className="mt-4 max-w-[52ch] text-neutral-700">
        The page you are looking for may have moved when this site was redesigned.
      </p>
      <p className="mt-8 flex gap-6 font-mono text-[0.8125rem] uppercase tracking-[0.12em]">
        <Link href="/" className={linkClass}>
          Home
        </Link>
        <Link href="/publications/" className={linkClass}>
          Publications
        </Link>
      </p>
    </div>
  );
}
