import type { ReactNode } from 'react';

// Kept apart from Sheet.tsx (which reads content/ on the server) so that components running in
// the browser, such as the publications list, can use it.

interface RowProps {
  /** What the pen wrote in the margin beside this row: a date, a note, a brace. */
  margin?: ReactNode;
  children: ReactNode;
  as?: 'div' | 'li' | 'section';
  className?: string;
}

/** One row of the sheet: the margin, and the printed text beside it. */
export function Row({ margin, children, as: Tag = 'div', className }: RowProps) {
  return (
    <Tag className={className ? `row ${className}` : 'row'}>
      <div className="margin">{margin}</div>
      <div className="body">{children}</div>
    </Tag>
  );
}
