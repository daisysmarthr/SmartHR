import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const LANGS = ['en', 'ko', 'ja', 'it'];
const SITE = 'https://www.smarthr.com.my';

export function render(template, context, partials = {}) {
  const out = template.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
    if (!(name in partials)) throw new Error(`Missing partial: ${name}`);
    return render(partials[name], context, partials);
  });
  return out.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key) => {
    const val = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), context);
    if (val === undefined || val === null) throw new Error(`Missing key: ${key}`);
    return String(val);
  });
}

const url = (lang, slug) => `${SITE}${lang === 'en' ? '' : '/' + lang}/${slug ? slug + '.html' : ''}`;

function alternates(slug) {
  const links = LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${url(l, slug)}">`);
  links.push(`  <link rel="alternate" hreflang="x-default" href="${url('en', slug)}">`);
  return links.join('\n');
}

export function buildAll({ srcDir = 'src', outDir = 'dist' } = {}) {
  rmSync(outDir, { recursive: true, force: true });

  const partials = {};
  for (const f of readdirSync(`${srcDir}/partials`)) {
    partials[path.basename(f, '.html')] = readFileSync(`${srcDir}/partials/${f}`, 'utf8');
  }
  const content = {};
  for (const l of LANGS) content[l] = JSON.parse(readFileSync(`content/${l}.json`, 'utf8'));

  const insights = JSON.parse(readFileSync('data/insights.json', 'utf8')).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const insightCard = (item, lang, readLabel) => `<a class="card insight-card reveal" href="${item.linkedinUrl}" target="_blank" rel="noopener">
  <time datetime="${item.date}">${new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(item.date))}</time>
  <h3>${item.title}</h3><p>${item.summary}</p>
  <span class="insight-card__more">${readLabel} →</span></a>`;

  const OG_LOCALE = { en: 'en_US', ko: 'ko_KR', ja: 'ja_JP', it: 'it_IT' };
  const jsonldFor = (slug, lang) => {
    if (slug !== '' && slug !== 'about') return '';
    const org = {
      '@type': ['Organization', 'ProfessionalService'],
      '@id': `${SITE}/#org`,
      name: 'Smart HR Solutions',
      url: SITE,
      logo: `${SITE}/assets/og-image.jpg`,
      foundingDate: '2009',
      description: content[lang].meta.home.description,
      areaServed: ['Malaysia', 'Asia', 'Europe'],
      knowsAbout: ['Management Consulting', 'HR Business Partner', 'Change Management',
        'Organizational Restructuring', 'Recruitment', 'Immigration Consultancy'],
      email: 'daisy@smarthr.com.my',
      sameAs: ['https://www.linkedin.com/company/smarthrsolutions/'],
    };
    const person = {
      '@type': 'Person',
      '@id': `${SITE}/#daisy`,
      name: 'Daisy Rao',
      jobTitle: 'Principal Consultant',
      worksFor: { '@id': `${SITE}/#org` },
      alumniOf: 'Paris Graduate School of Management',
      sameAs: ['https://www.linkedin.com/in/daisyrao/'],
    };
    return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, person] })}</script>`;
  };

  const hashes = {};
  const assetHash = (file) => (hashes[file] ??= createHash('sha1').update(readFileSync(`${srcDir}${file}`)).digest('hex').slice(0, 8));

  const pages = readdirSync(`${srcDir}/pages`).filter((f) => f.endsWith('.html'));
  for (const page of pages) {
    const slug = path.basename(page, '.html').replace(/^index$/, '');
    const template = readFileSync(`${srcDir}/pages/${page}`, 'utf8');
    for (const lang of LANGS) {
      const ctx = {
        ...content[lang],
        lang,
        langPrefix: lang === 'en' ? '' : '/' + lang,
        langLabel: lang.toUpperCase(),
        pageSlug: slug,
        pageUrl: url(lang, slug),
        pageTitle: slug ? `${content[lang].nav[slug] ?? content[lang].meta[slug].title} — Smart HR Solutions` : 'Smart HR Solutions',
        ogTitle: content[lang].meta[slug || 'home'].title,
        ogLocale: OG_LOCALE[lang],
        jsonld: jsonldFor(slug, lang),
        pageDescription: content[lang].meta[slug || 'home'].description,
        alternates: alternates(slug),
        countryChips: [`<span class="chip chip--label">${content[lang].marqueeLabel}</span>`]
          .concat(content[lang].aboutPage.countries.map((c) => `<span class="chip">${c}</span>`))
          .join(''),
        insightsCards: insights.map((i) => insightCard(i, lang, content[lang].insightsPage.read)).join('\n'),
        insightsPreview: insights.slice(0, 3).map((i) => insightCard(i, lang, content[lang].insightsPage.read)).join('\n'),
        switch: Object.fromEntries(
          LANGS.map((l) => [l, `${l === 'en' ? '' : '/' + l}/${slug ? slug + '.html' : ''}`])
        ),
      };
      let html;
      try {
        html = render(template, ctx, partials);
      } catch (e) {
        throw new Error(`${page} [${lang}]: ${e.message}`);
      }
      html = html.replace(/(href|src)="(\/(?:css|js)\/[^"]+\.(?:css|js|mjs))"/g,
        (m, attr, file) => `${attr}="${file}?v=${assetHash(file)}"`);
      const dir = lang === 'en' ? outDir : `${outDir}/${lang}`;
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/${page}`, html);
    }
  }

  for (const d of ['css', 'js', 'assets', 'fonts']) {
    if (existsSync(`${srcDir}/${d}`)) cpSync(`${srcDir}/${d}`, `${outDir}/${d}`, { recursive: true });
  }
  // php endpoints: exclude dev-only files; .htaccess restricts web access to the two endpoints
  cpSync('php', `${outDir}/php`, {
    recursive: true,
    filter: (src) => !src.includes('outbox') && !src.endsWith('config.local.php'),
  });

  const xhtmlLinks = (slug) =>
    LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${url(l, slug)}"/>`)
      .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${url('en', slug)}"/>`)
      .join('\n');
  const urls = pages.flatMap((p) => {
    const slug = path.basename(p, '.html').replace(/^index$/, '');
    return LANGS.map((l) => `  <url>\n    <loc>${url(l, slug)}</loc>\n${xhtmlLinks(slug)}\n  </url>`);
  });
  writeFileSync(
    `${outDir}/sitemap.xml`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`
  );
  writeFileSync(
    `${outDir}/.htaccess`,
    `<IfModule mod_headers.c>
Header set X-Content-Type-Options "nosniff"
Header set X-Frame-Options "DENY"
Header set Referrer-Policy "strict-origin-when-cross-origin"
Header set Permissions-Policy "camera=(), microphone=(), geolocation=()"
Header set Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
<FilesMatch "\\.(css|js|mjs|woff2|svg|jpg|webp)$">
Header set Cache-Control "public, max-age=31536000, immutable"
</FilesMatch>
<FilesMatch "\\.(html|xml|txt)$">
Header set Cache-Control "no-cache"
</FilesMatch>
</IfModule>
Options -Indexes
`
  );
  writeFileSync(`${outDir}/robots.txt`, `User-agent: *\nAllow: /\nDisallow: /php/\n\nSitemap: ${SITE}/sitemap.xml\n`);

  const en = content.en;
  writeFileSync(
    `${outDir}/llms.txt`,
    `# Smart HR Solutions

> ${en.meta.home.description}

Founded 2009 in Malaysia. Principal Consultant: Daisy Rao (MBA, Paris Graduate School of Management) — operations leader with full P&L experience across 9 countries (Malaysia, Singapore, Indonesia, Philippines, India, Vietnam, Serbia, Sweden, United Kingdom). Philosophy: "${en.philosophy.quote}"

## Services
${Object.values(en.servicesPage.sections).map((x) => `- [${x.title}](${SITE}/services.html): ${x.outcome}`).join('\n')}

## Pages
- [Home](${SITE}/)
- [About Daisy Rao](${SITE}/about.html): ${en.meta.about.description}
- [Insights](${SITE}/insights.html): ${en.meta.insights.description}
- [Careers](${SITE}/careers.html): ${en.meta.careers.description}
- [Contact](${SITE}/contact.html): email daisy@smarthr.com.my, WhatsApp +60 13-333-5606

## Languages
Available in English (${SITE}/), Korean (${SITE}/ko/), Japanese (${SITE}/ja/), Italian (${SITE}/it/).
`
  );
  console.log(`Built ${pages.length} pages × ${LANGS.length} langs → ${outDir}/`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) buildAll();
