import ReactMarkdown from 'react-markdown';
import ClipSky from '@/components/home/sky/ClipSky';
import StillGlobe from '@/components/home/sky/StillGlobe';
import MarkdownLink from '@/components/ui/MarkdownLink';
import { modelLabel } from '@/lib/clipSky';
import type { ClipSkyData, SkyCredit } from '@/lib/skyTypes';

/** Each photographer once, linked to the first of their photos. */
function photographers(sky: ClipSkyData): SkyCredit[] {
  const seen = new Map<string, SkyCredit>();
  for (const pair of sky.pairs) {
    if (!seen.has(pair.credit.author)) seen.set(pair.credit.author, pair.credit);
  }
  return [...seen.values()];
}

/** "Photos from Unsplash" only when every photo links there (own photos have no link). */
function creditsLabel(credits: SkyCredit[]): string {
  const onUnsplash = (credit: SkyCredit) => Boolean(credit.url && /(^|\.)unsplash\.com$/.test(new URL(credit.url).hostname));
  return credits.every(onUnsplash) ? 'Photos from Unsplash' : 'Photo credits';
}

interface ResearchFigureProps {
  sky: ClipSkyData;
  /** One sentence tying the figure to the papers below (`lead` in content/about.toml). */
  lead?: string;
}

/**
 * Fig. 1 of Selected research: the CLIP sky, drawn in the page's ink. The lead and the note sit on the
 * left and the globe on the right; on phones the order is lead, globe, note.
 */
export default function ResearchFigure({ sky, lead }: ResearchFigureProps) {
  const credits = photographers(sky);
  const label = `Fig. 1: a globe of ${sky.pairs.length * 2} stars, ${sky.pairs.length} photos and their captions, placed on a sphere by CLIP ViT-L/14.`;

  return (
    <div
      data-clip-sky
      className="mb-14 grid items-start gap-x-12 gap-y-6 md:mb-20 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:grid-rows-[auto_1fr]"
    >
      {lead && (
        <p className="max-w-[34ch] font-serif text-[1.375rem] leading-snug text-foreground text-pretty md:col-start-1 md:row-start-1 md:mt-6 md:text-[1.5rem]">
          {/* Keep "Fig. 1" on one line. */}
          {lead.replace(/Fig\. (?=\d)/g, 'Fig.\u00a0')}
        </p>
      )}
      <figure className="mx-auto w-full max-w-[440px] md:col-start-2 md:row-span-2 md:row-start-1">
        <ClipSky pairs={sky.pairs.map(({ id, caption, photo, image, text }) => ({ id, caption, photo, image, text }))}>
          <StillGlobe data={sky} label={label} />
        </ClipSky>
      </figure>
      <div className="min-w-0 md:col-start-1 md:row-start-2">
        <div className="max-w-[52ch] space-y-4 text-[0.9375rem] leading-relaxed text-neutral-700 text-pretty">
          <ReactMarkdown components={{ a: MarkdownLink }}>{sky.note}</ReactMarkdown>
        </div>
        <p className="mt-5 font-mono text-[0.75rem] leading-relaxed text-muted">
          {modelLabel(sky)} · {sky.method}
        </p>
        <details className="mt-3 text-[0.8125rem] text-muted">
          <summary className="cursor-pointer font-mono text-[0.75rem] uppercase tracking-[0.12em] transition-colors hover:text-foreground">
            {creditsLabel(credits)}
          </summary>
          <p className="mt-2 leading-relaxed">
            By{' '}
            {credits.map((credit, i) => (
              <span key={credit.author}>
                {i > 0 && (i === credits.length - 1 ? ' and ' : ', ')}
                {credit.url ? <MarkdownLink href={credit.url}>{credit.author}</MarkdownLink> : credit.author}
              </span>
            ))}
            .
          </p>
        </details>
      </div>
    </div>
  );
}
