'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { SiteConfig } from '@/lib/config';

interface NavigationProps {
  items: SiteConfig['navigation'];
  siteTitle: string;
}

/** "/publications/" and "/publications" are the same page. */
function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

function linkClass(active: boolean): string {
  return `font-mono text-[0.75rem] uppercase tracking-[0.14em] transition-colors ${
    active
      ? 'text-foreground underline decoration-accent decoration-2 underline-offset-[6px]'
      : 'text-muted hover:text-foreground'
  }`;
}

export default function Navigation({ items, siteTitle }: NavigationProps) {
  const pathname = normalizePath(usePathname() || '/');
  const menuRef = useRef<HTMLDetailsElement>(null);
  const links = items.filter((item) => item.href !== '/');
  const isActive = (href: string) => normalizePath(href) === pathname;
  const closeMenu = () => menuRef.current?.removeAttribute('open');

  return (
    <header
      data-print-hide
      className="sticky top-0 z-40 border-b border-rule bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/80"
    >
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-[1040px] items-center justify-between gap-6 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="font-serif text-lg font-semibold tracking-[-0.01em] text-foreground">
          {siteTitle}
        </Link>

        <div className="flex items-center gap-5">
          <ul className="hidden items-center gap-6 sm:flex">
            {links.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={linkClass(isActive(item.href))}
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>

          <ThemeToggle />

          {/* Under 640px the links collapse into a native disclosure menu. */}
          <details ref={menuRef} className="relative sm:hidden">
            <summary
              aria-label="Menu"
              className="inline-flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-rule text-muted transition-colors hover:border-accent hover:text-accent [&::-webkit-details-marker]:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
            </summary>
            <ul className="absolute right-0 mt-2 w-44 space-y-1 rounded-[3px] border border-rule bg-background p-3 shadow-sm">
              {links.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={closeMenu}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                    className={`block py-1.5 ${linkClass(isActive(item.href))}`}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </nav>
    </header>
  );
}
