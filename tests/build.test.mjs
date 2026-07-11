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
