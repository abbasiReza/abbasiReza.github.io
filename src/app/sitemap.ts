import type { MetadataRoute } from 'next';
import { getConfig, getSiteUrl } from '@/lib/config';

// Static export: generated once at build time.
export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const config = getConfig();
  const siteUrl = getSiteUrl(config);

  return config.navigation
    .filter((item) => item.type === 'page')
    .map((item) => ({
      url: `${siteUrl}${item.href.endsWith('/') ? item.href : `${item.href}/`}`,
      lastModified: new Date(),
    }));
}
