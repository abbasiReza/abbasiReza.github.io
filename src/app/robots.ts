import type { MetadataRoute } from 'next';
import { getConfig, getSiteUrl } from '@/lib/config';

// Static export: generated once at build time.
export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${getSiteUrl(getConfig())}/sitemap.xml`,
  };
}
