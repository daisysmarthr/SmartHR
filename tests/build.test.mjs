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
