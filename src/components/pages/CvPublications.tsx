import { Fragment } from 'react';
import { PenCircle } from '@/components/pen/Marks';
import AuthorList from '@/components/publications/AuthorList';
import FormattedBibTeXText from '@/components/publications/FormattedBibTeXText';
import { cvPublicationGroups } from '@/lib/cv';
import { LINK_TEXT, hasEqualContribution, paperLinks, venueWithYear } from '@/lib/publicationFormat';
import type { Publication } from '@/types/publication';

/**
 * The CV's full publication list, built from content/publications.bib: conference, journal and workshop
 * papers, newest first, each with its authors (the site owner in bold), venue, award and links.
 */
export default function CvPublications({ publications }: { publications: Publication[] }) {
  return (
    <div className="cv-pubs">
      {cvPublicationGroups(publications).map((group) => (
        <section key={group.type} aria-labelledby={`cv-${group.type}`}>
          <h3 id={`cv-${group.type}`}>{group.label}</h3>
          <ol>
            {group.items.map((pub) => {
              const links = paperLinks(pub);
              return (
                <li key={pub.id} data-cv-pub={pub.id}>
                  <p className="cv-pub-title">
                    <FormattedBibTeXText nodes={pub.titleNodes} fallback={pub.title} />
                  </p>
                  <p>
                    <AuthorList authors={pub.authors} />
                  </p>
                  <p>
                    <em>{venueWithYear(pub)}</em>
                    {pub.awards?.map((award, index) => (
                      <Fragment key={award}>
                        {' '}
                        <span className="hand award">
                          {award}
                          <PenCircle seed={index + 2} />
                        </span>
                      </Fragment>
                    ))}
                    {links.length > 0 && (
                      <span className="paper-links cv-links">
                        <span className="sep">{' · '}</span>
                        {links.map((link, index) => (
                          <Fragment key={link.label}>
                            {index > 0 && ', '}
                            <a href={link.href} target="_blank" rel="noopener noreferrer">
                              {LINK_TEXT[link.label]}
                            </a>
                          </Fragment>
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
      {hasEqualContribution(publications) && <p className="small legend">* Equal contribution</p>}
    </div>
  );
}
