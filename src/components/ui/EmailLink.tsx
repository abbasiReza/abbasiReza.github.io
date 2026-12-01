'use client';

import { useState } from 'react';
import { revealEmail } from '@/lib/email';

interface EmailLinkProps {
  /** obfuscateEmail(address), computed on the server. */
  token: string;
  /** Human-readable form shown when JavaScript is off, e.g. "name [at] domain [dot] ch". */
  fallbackText: string;
  label?: string;
  className?: string;
}

/**
 * A mailto link whose address only exists in the browser after a click. The first click also shows
 * the address as the link text, so visitors whose mail app does not open can still copy it.
 */
export default function EmailLink({ token, fallbackText, label = 'Email', className }: EmailLinkProps) {
  const [address, setAddress] = useState<string | null>(null);
  return (
    <>
      <a
        href={address ? `mailto:${address}` : '#'}
        className={address ? `${className ?? ''} normal-case tracking-normal` : className}
        onClick={(event) => {
          if (address) return; // already a real mailto: link
          event.preventDefault();
          const revealed = revealEmail(token);
          setAddress(revealed);
          window.location.href = `mailto:${revealed}`;
        }}
      >
        {address ?? label}
      </a>
      <noscript>{fallbackText}</noscript>
    </>
  );
}
