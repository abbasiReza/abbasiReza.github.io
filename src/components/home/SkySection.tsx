import ReactMarkdown from 'react-markdown';
import ClipSky from '@/components/home/sky/ClipSky';
import NightLink from '@/components/home/sky/NightLink';
import StillGlobe from '@/components/home/sky/StillGlobe';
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

/** The CLIP sky band: what the globe shows on the left, the turning globe on the right (text first on phones). */
export default function SkySection({ sky }: { sky: ClipSkyData }) {
  const credits = photographers(sky);
  const label = `A globe of ${sky.pairs.length * 2} stars: ${sky.pairs.length} photos and their captions, placed on a sphere by CLIP ViT-L/14.`;

  return (
    <section aria-labelledby="clip-sky-title" data-clip-sky className="night-band">
      <div className="mx-auto grid max-w-[1040px] items-center gap-8 px-4 pb-12 pt-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] md:gap-12 md:pb-16 md:pt-12">
        <div className="min-w-0">
          <h2
            id="clip-sky-title"
            className="flex items-center gap-3 font-mono text-[0.8125rem] font-medium uppercase tracking-[0.2em] text-night-muted"
          >
            <span aria-hidden="true" className="h-px w-6 bg-night-coral" />
            CLIP’s shared space
          </h2>
          <div className="mt-6 max-w-[46ch] space-y-4 text-night-soft text-pretty">
            <ReactMarkdown components={{ a: NightLink }}>{sky.note}</ReactMarkdown>
          </div>
          <p className="mt-5 font-mono text-[0.75rem] leading-relaxed text-night-muted">
            {modelLabel(sky)} · {sky.method}
          </p>
          <details className="mt-3 text-[0.8125rem] text-night-muted">
            <summary className="cursor-pointer font-mono text-[0.75rem] uppercase tracking-[0.12em] transition-colors hover:text-night-ink">
              Photos from Unsplash · credits
            </summary>
            <p className="mt-2 leading-relaxed">
              By{' '}
              {credits.map((credit, i) => (
                <span key={credit.author}>
                  {i > 0 && (i === credits.length - 1 ? ' and ' : ', ')}
                  {credit.url ? <NightLink href={credit.url}>{credit.author}</NightLink> : credit.author}
                </span>
              ))}
              .
            </p>
          </details>
        </div>

        <figure className="mx-auto w-full max-w-[460px]">
          <ClipSky pairs={sky.pairs.map(({ id, caption, photo, image, text }) => ({ id, caption, photo, image, text }))}>
            <StillGlobe data={sky} label={label} />
          </ClipSky>
        </figure>
      </div>
    </section>
  );
}
