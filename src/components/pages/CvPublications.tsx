import AuthorList from '@/components/publications/AuthorList';
import FormattedBibTeXText from '@/components/publications/FormattedBibTeXText';
import { cvPublicationGroups, cvVenueLine } from '@/lib/cv';
import { hasEqualContribution, paperLinks } from '@/lib/publicationFormat';
import type { Publication } from '@/types/publication';

const linkClass =
  'underline decoration-neutral-300 underline-offset-[4px] transition-colors hover:text-accent hover:decoration-accent';

/**
 * The CV's full publication list, built from content/publications.bib: conference, journal and workshop
 * papers, newest first, each with its authors (the site owner emphasised), venue, award and links.
 */
export default function CvPublications({ publications }: { publications: Publication[] }) {
  return (
    <div data-cv-publications className="mb-4">
      {cvPublicationGroups(publications).map((group) => (
        <section key={group.type} aria-labelledby={`cv-${group.type}`} className="mt-6 first:mt-0">
          <h3 id={`cv-${group.type}`} className="font-serif text-lg font-semibold leading-snug text-foreground">
            {group.label}
          </h3>
          <ol className="mt-3 space-y-4">
            {group.items.map((pub) => {
              const links = paperLinks(pub);
              return (
                <li key={pub.id} data-cv-pub={pub.id}>
                  <p className="font-semibold leading-snug text-foreground">
                    <FormattedBibTeXText nodes={pub.titleNodes} fallback={pub.title} />
                  </p>
                  <p className="mt-0.5">
                    <AuthorList authors={pub.authors} />
                  </p>
                  <p className="mt-0.5 text-muted">
                    <span className="italic">{cvVenueLine(pub)}</span>
                    {pub.awards?.map((award) => (
                      <span key={award} className="font-semibold text-accent">
                        {' · '}
                        {award}
                      </span>
                    ))}
                    {links.length > 0 && (
                      <span className="cv-links ml-3 inline-flex flex-wrap gap-x-3 font-mono text-[0.75rem] uppercase tracking-[0.1em]">
                        {links.map((link) => (
                          <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                            {link.label}
                          </a>
                        ))}
                      </span>
                    )}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {hasEqualContribution(publications) && (
        <p className="mt-5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted">* Equal contribution</p>
      )}
    </div>
  );
}
