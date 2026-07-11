import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../build.mjs';

test('render substitutes nested keys', () => {
  assert.equal(render('<h1>{{meta.title}}</h1>', { meta: { title: 'Smart HR' } }), '<h1>Smart HR</h1>');
});

test('render inlines partials with context', () => {
  const partials = { header: '<nav>{{nav.home}}</nav>' };
  assert.equal(render('{{> header}}', { nav: { home: 'Home' } }, partials), '<nav>Home</nav>');
});

test('render throws on missing key (no silent blanks)', () => {
  assert.throws(() => render('{{missing.key}}', {}), /missing\.key/);
});

test('built ko page: switcher preserves page, hreflang x-default present', async () => {
  const { buildAll } = await import('../build.mjs');
  const { readFileSync } = await import('node:fs');
  buildAll({ outDir: 'dist' });
  const ko = readFileSync('dist/ko/index.html', 'utf8');
  assert.match(ko, /class="lang-switch"[\s\S]*href="\/"/);
  assert.match(ko, /hreflang="x-default"/);
});

test('insights sorted newest-first and card links to LinkedIn', async () => {
  const { buildAll } = await import('../build.mjs');
  const { readFileSync } = await import('node:fs');
  buildAll({ outDir: 'dist' });
  const html = readFileSync('dist/insights.html', 'utf8');
  const first = JSON.parse(readFileSync('data/insights.json', 'utf8')).sort((a, b) => b.date.localeCompare(a.date))[0];
  assert.ok(html.indexOf(first.title) < html.length && html.includes(first.linkedinUrl));
  const dates = [...html.matchAll(/datetime="([\d-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('dist contains only the public site (lockdown manifest)', async () => {
  const { buildAll } = await import('../build.mjs');
  const { readdirSync, existsSync } = await import('node:fs');
  buildAll({ outDir: 'dist' });
  const top = readdirSync('dist');
  for (const banned of ['src', 'content', 'tests', 'docs', 'build.mjs', 'package.json', 'data']) {
    assert.ok(!top.includes(banned), `${banned} must not be in dist`);
  }
  assert.ok(existsSync('dist/php/.htaccess'));
  assert.ok(!existsSync('dist/php/outbox'));
  assert.ok(!existsSync('dist/php/config.local.php'));
});

test('all language files share the same key tree', async () => {
  const { readFileSync } = await import('node:fs');
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${p}${k}.`) : `${p}${k}`);
  const en = keys(JSON.parse(readFileSync('content/en.json', 'utf8'))).sort();
  for (const l of ['ko', 'ja', 'it']) {
    const other = keys(JSON.parse(readFileSync(`content/${l}.json`, 'utf8'))).sort();
    assert.deepEqual(other, en, `${l}.json key tree differs from en.json`);
  }
});

test('SEO: every page has canonical, description, og; home has JSON-LD', async () => {
  const { buildAll } = await import('../build.mjs');
  const { readFileSync } = await import('node:fs');
  buildAll({ outDir: 'dist' });
  for (const p of ['index.html', 'services.html', 'ko/about.html', 'it/contact.html', 'ja/careers.html']) {
    const html = readFileSync(`dist/${p}`, 'utf8');
    assert.equal((html.match(/<title>/g) || []).length, 1, `${p} title`);
    assert.match(html, /<meta name="description"/, `${p} description`);
    assert.match(html, /<link rel="canonical"/, `${p} canonical`);
    assert.equal((html.match(/<link rel="alternate" hreflang=/g) || []).length, 5, `${p} hreflang count`);
    assert.match(html, /property="og:title"/, `${p} og`);
  }
  const home = readFileSync('dist/index.html', 'utf8');
  assert.match(home, /"ProfessionalService"/);
  assert.match(home, /"foundingDate":"2009"/);
  assert.match(home, /"Daisy Rao"/);
});
