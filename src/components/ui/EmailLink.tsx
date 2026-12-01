'use client';

import { revealEmail } from '@/lib/email';

interface EmailLinkProps {
  /** obfuscateEmail(address), computed on the server. */
  token: string;
  /** Human-readable form shown when JavaScript is off, e.g. "name [at] domain [dot] ch". */
  fallbackText: string;
  label?: string;
  className?: string;
}

/** A mailto link whose address only exists in the browser after a click. */
export default function EmailLink({ token, fallbackText, label = 'Email', className }: EmailLinkProps) {
  return (
    <>
      <a
        href="#"
        className={className}
        onClick={(event) => {
          event.preventDefault();
          window.location.href = `mailto:${revealEmail(token)}`;
        }}
      >
        {label}
      </a>
      <noscript>{fallbackText}</noscript>
    </>
  );
}
