'use client';

import { useState, type ReactNode } from 'react';
import SectionHeader from '@/components/home/SectionHeader';
import type { BindingDemoData } from '@/lib/bindingDemo';

interface BindingDemoProps {
  data: BindingDemoData;
  title?: string;
  /** The note, rendered from Markdown on the server. */
  note: ReactNode;
}

// Underline colours for colour words in captions (decorative; the words themselves carry the meaning).
const WORD_COLOURS: Record<string, string> = {
  red: '#c62828',
  blue: '#2f5bd1',
  green: '#1f8a4c',
  yellow: '#d4a200',
};

function Caption({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((word, index) => (
        <span key={`${word}-${index}`}>
          {index > 0 && ' '}
          {WORD_COLOURS[word] ? (
            <span
              className="underline decoration-[3px] underline-offset-[6px]"
              style={{ textDecorationColor: WORD_COLOURS[word] }}
            >
              {word}
            </span>
          ) : (
            word
          )}
        </span>
      ))}
    </>
  );
}

/** "ViT-L-14" → "ViT-L/14", "openai" → "OpenAI CLIP". */
function modelLabel(data: BindingDemoData): string {
  const model = data.model.replace(/-(\d+)$/, '/$1');
  return data.pretrained === 'openai' ? `OpenAI CLIP ${model}` : `CLIP ${model} (${data.pretrained})`;
}

export default function BindingDemo({ data, title = 'Try it: the binding problem', note }: BindingDemoProps) {
  // Open on the middle example (the median scene), the most representative one.
  const [exampleIndex, setExampleIndex] = useState(Math.floor((data.examples.length - 1) / 2));
  const [swapped, setSwapped] = useState(false);

  const example = data.examples[exampleIndex];
  const correct = example.captions.find((caption) => caption.correct) ?? example.captions[0];
  const wrong = example.captions.find((caption) => !caption.correct) ?? example.captions[1];
  const shown = swapped ? wrong : correct;
  const percent = Math.round(shown.prob * 100);

  return (
    <section aria-labelledby="binding-demo">
      <SectionHeader id="binding-demo" title={title} />
      <div className="grid items-start gap-8 md:grid-cols-[300px_minmax(0,1fr)] md:gap-12">
        <figure className="min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static demo image, swapped by state */}
          <img
            src={example.image}
            alt={example.alt}
            width={300}
            height={300}
            className="w-full max-w-[300px] rounded-[3px] border border-rule bg-card"
          />
          <div role="radiogroup" aria-label="Choose an example" className="mt-3 flex gap-2">
            {data.examples.map((item, index) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={index === exampleIndex}
                aria-label={`Example ${index + 1}: ${item.alt}`}
                onClick={() => {
                  setExampleIndex(index);
                  setSwapped(false);
                }}
                className={`overflow-hidden rounded-[3px] border-2 transition-colors ${
                  index === exampleIndex ? 'border-accent' : 'border-transparent hover:border-rule'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- decorative thumbnail */}
                <img src={item.image} alt="" width={56} height={56} className="block h-14 w-14" />
              </button>
            ))}
          </div>
        </figure>

        <div className="min-w-0">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted">
            {swapped ? 'Colours swapped: now wrong' : 'Correct caption'}
          </p>
          <p className="mt-2 font-serif text-[clamp(1.5rem,3vw,2rem)] font-semibold leading-snug text-foreground">
            “<Caption text={shown.text} />”
          </p>

          <div className="mt-6 max-w-md">
            <div className="flex items-baseline justify-between font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted">
              <span>CLIP prefers this caption</span>
              <span className="text-foreground">{percent}%</span>
            </div>
            <div className="relative mt-2">
              <div
                role="meter"
                aria-label="CLIP's preference for this caption over the other"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-valuetext={`${percent}%`}
                className="h-3 w-full overflow-hidden rounded-full bg-neutral-200"
              >
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span aria-hidden="true" className="absolute left-1/2 top-[-4px] h-5 w-px bg-foreground/60" />
            </div>
            <div aria-hidden="true" className="mt-1.5 flex justify-between font-mono text-[0.6875rem] text-muted">
              <span>0%</span>
              <span>50% = coin flip</span>
              <span>100%</span>
            </div>
            <p className="mt-2 font-mono text-[0.75rem] text-muted">cosine similarity {shown.cosine.toFixed(3)}</p>
          </div>

          <button
            type="button"
            aria-pressed={swapped}
            onClick={() => setSwapped((value) => !value)}
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-foreground px-4 py-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-foreground transition-colors hover:bg-foreground hover:text-background"
          >
            <span aria-hidden="true">⇄</span> Swap the colours
          </button>
          <p aria-live="polite" className="sr-only">
            {`CLIP's preference for this caption over the other: ${percent}%`}
          </p>

          <div className="mt-6 max-w-[62ch] space-y-3 text-neutral-700">{note}</div>
          <p className="mt-4 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted">
            {modelLabel(data)} · scores computed offline on {data.created}
          </p>
        </div>
      </div>
    </section>
  );
}
