import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import SectionHeader from '@/components/home/SectionHeader';
import MarkdownLink from '@/components/ui/MarkdownLink';

interface IntroProps {
  name: string;
  avatar: string;
  bioMarkdown: string;
}

/** The About block under the hero band: the bio and the portrait. */
export default function Intro({ name, avatar, bioMarkdown }: IntroProps) {
  return (
    <section aria-labelledby="intro">
      <SectionHeader id="intro" title="About" />
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_240px] md:gap-14">
        <div className="max-w-[62ch] space-y-4 text-neutral-700 text-pretty">
          <ReactMarkdown components={{ a: MarkdownLink }}>{bioMarkdown}</ReactMarkdown>
        </div>
        <figure className="order-first md:order-none">
          <Image
            src={avatar}
            alt={name}
            width={320}
            height={400}
            className="h-auto w-32 rounded-[3px] border border-rule bg-card object-cover shadow-[6px_6px_0_0_var(--rule)] sm:w-40 md:w-full"
          />
        </figure>
      </div>
    </section>
  );
}
