import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://example.com/', lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: 'https://example.com/learn', lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: 'https://example.com/console', lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
  ]
}
