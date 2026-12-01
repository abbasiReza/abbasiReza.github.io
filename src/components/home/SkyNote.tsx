import ReactMarkdown from 'react-markdown';
import NightLink from '@/components/home/sky/NightLink';
import { modelLabel } from '@/lib/clipSky';
import type { ClipSkyData, SkyCredit } from '@/lib/skyTypes';

/** Each photographer once, linked to the first of their photos. */
function photographers(data: ClipSkyData): SkyCredit[] {
  const seen = new Map<string, SkyCredit>();
  for (const pair of data.pairs) {
    if (!seen.has(pair.credit.author)) seen.set(pair.credit.author, pair.credit);
  }
  return [...seen.values()];
}

/** "What am I looking at?": the method, the model, and the photo credits, collapsed under the band. */
export default function SkyNote({ data }: { data: ClipSkyData }) {
  const credits = photographers(data);
  return (
    <div className="mx-auto max-w-[1040px] px-4 pb-8 sm:px-6">
      <details className="max-w-[72ch] border-t border-night-ink/10 pt-4 text-night-soft">
        <summary className="cursor-pointer font-mono text-[0.75rem] uppercase tracking-[0.14em] text-night-muted transition-colors hover:text-night-ink">
          What am I looking at?
        </summary>
        <div className="mt-3 space-y-3 text-[0.9375rem] leading-relaxed">
          <ReactMarkdown components={{ a: NightLink }}>{data.note}</ReactMarkdown>
          <p className="font-mono text-[0.75rem] text-night-muted">
            {modelLabel(data)} · {data.method} · computed {data.created}
          </p>
          <p className="text-[0.8125rem] text-night-muted">
            Photos from <NightLink href="https://unsplash.com">Unsplash</NightLink> by{' '}
            {credits.map((credit, i) => (
              <span key={credit.author}>
                {i > 0 && (i === credits.length - 1 ? ' and ' : ', ')}
                {credit.url ? <NightLink href={credit.url}>{credit.author}</NightLink> : credit.author}
              </span>
            ))}
            .
          </p>
        </div>
      </details>
    </div>
  );
}
