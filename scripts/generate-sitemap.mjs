import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const sitemapPath = path.join(rootDir, 'public', 'sitemap.xml');

const SITE_URL = (process.env.SITE_URL || 'https://www.niventamart.xyz').replace(/\/+$/, '');
const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://crwfwfbvgwtytsrxgano.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_f5tXsC17nw7jbSOixIBCGA_Y_4EZ4qD';

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatDate(isoString) {
  if (!isoString) return new Date().toISOString().slice(0, 10);
  const d = new Date(isoString);
  return Number.isNaN(d.getTime())
    ? new Date().toISOString().slice(0, 10)
    : d.toISOString().slice(0, 10);
}

function buildUrlEntry({ loc, lastmod, changefreq, priority }) {
  const lines = [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
  ];
  if (lastmod) {
    lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  }
  if (changefreq) {
    lines.push(`    <changefreq>${escapeXml(changefreq)}</changefreq>`);
  }
  if (priority) {
    lines.push(`    <priority>${escapeXml(priority)}</priority>`);
  }
  lines.push('  </url>');
  return lines.join('\n');
}

async function main() {
  const endpoint = `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/products?select=slug,category,updated_at&is_published=eq.true&order=display_order.asc&limit=1000`;

  const response = await fetch(endpoint, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Supabase returned HTTP ${response.status}`);
  }

  const products = await response.json();
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error('No published products returned from Supabase.');
  }

  const today = new Date().toISOString().slice(0, 10);
  const categories = Array.from(
    new Set(
      products
        .map((p) => (p.category ? String(p.category).trim() : ''))
        .filter(Boolean)
    )
  );

  const entries = [
    buildUrlEntry({
      loc: `${SITE_URL}/`,
      lastmod: today,
      changefreq: 'daily',
      priority: '1.0',
    }),
    buildUrlEntry({
      loc: `${SITE_URL}/shop`,
      lastmod: today,
      changefreq: 'daily',
      priority: '0.9',
    }),
    buildUrlEntry({
      loc: `${SITE_URL}/categories`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.8',
    }),
    buildUrlEntry({
      loc: `${SITE_URL}/track-order`,
      lastmod: today,
      changefreq: 'monthly',
      priority: '0.5',
    }),
    ...categories.map((cat) =>
      buildUrlEntry({
        loc: `${SITE_URL}/shop?category=${encodeURIComponent(cat)}`,
        lastmod: today,
        changefreq: 'weekly',
        priority: '0.8',
      })
    ),
    ...products
      .filter((p) => p.slug)
      .map((p) =>
        buildUrlEntry({
          loc: `${SITE_URL}/product/${encodeURIComponent(String(p.slug))}`,
          lastmod: formatDate(p.updated_at),
          changefreq: 'weekly',
          priority: '0.8',
        })
      ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;

  fs.writeFileSync(sitemapPath, xml, 'utf8');
  console.log(
    `Generated public/sitemap.xml with ${entries.length} URLs (${products.length} products, ${categories.length} categories).`
  );
}

main().catch((err) => {
  console.warn(`Skipped live sitemap refresh (${err.message}); keeping existing public/sitemap.xml.`);
});
