# Smart HR Solutions Website Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a premium, four-language, credibility-first consulting website for Smart HR Solutions (smarthr.com.my) with structured inquiry and resume-drop forms delivered by email, running entirely on iWHOST cPanel shared hosting.

**Architecture:** Statically generated site (custom zero-dependency Node build script rendering HTML templates + per-language JSON content into plain HTML/CSS/JS), plus two PHP endpoints (PHPMailer over domain SMTP) for the contact and resume forms. No database, no CMS; insights curated in a JSON file.

**Tech Stack:** Node 18+ (build-time only, `node:test` for tests), vanilla HTML/CSS/JS output, PHP 8 + PHPMailer 6.x (vendored) at runtime, cPanel/Apache hosting.

## Global Constraints

- Hosting is iWHOST cPanel shared hosting: **static files + PHP only at runtime. No Node runtime, no database.**
- Languages: **EN at `/`, Korean at `/ko/`, Japanese at `/ja/`, Italian at `/it/`** — every page, every language, with `hreflang` alternates and `x-default` → EN.
- Form submission emails to Daisy are **always English-labeled**, regardless of visitor language.
- Resume uploads: **PDF/DOC/DOCX only, ≤ 5 MB**, attached to email, never persisted server-side.
- Palette from logo: lime green accent `#8DC63F`, charcoal/near-black, white. Green used sparingly (CTAs, accents).
- Contact identity: `daisy@smarthr.com.my`, WhatsApp `+60 13-333-5606`, LinkedIn `linkedin.com/in/daisyrao` and `linkedin.com/company/smarthrsolutions`.
- Founding year: **2009** (owner-confirmed; year only, no specific date on the site).
- **Public exposure:** only the rendered website may be publicly reachable. `dist/` contains solely: rendered HTML, `css/`, `js/`, `assets/`, `fonts/`, `sitemap.xml`, `robots.txt`, and the `php/` endpoints. Never copied to dist: `src/`, `content/`, `data/`, `tests/`, `docs/`, `package.json`, `build.mjs`, git files. Inside `dist/php/`: `.htaccess` denies direct access to `lib/` and any non-endpoint file (only `contact.php` and `resume.php` respond); `outbox/` is dev-only and excluded from dist; SMTP config lives outside the web root (`private/config.php`).
- Out of scope for v1: testimonials/client logos, scheduler, Bahasa Malaysia, blog/CMS, client portal, LinkedIn auto-fetch, chatbot (see Appendix A).
- No external runtime dependencies on third-party CDNs: fonts self-hosted, no analytics unless owner asks.
- Every commit message ends with `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.

---

## High-Level Design (HLD)

```
                       BUILD TIME (developer machine)
 ┌──────────────────────────────────────────────────────────────┐
 │  src/pages/*.html        content/{en,ko,ja,it}.json          │
 │  src/partials/*.html     data/insights.json                  │
 │        │                        │                            │
 │        └────────► build.mjs ◄───┘                            │
 │                      │  renders 6 pages × 4 langs,           │
 │                      │  sitemap.xml, robots.txt,             │
 │                      │  copies assets/ css/ js/ php/         │
 │                      ▼                                       │
 │                   dist/   (exact tree uploaded to hosting)   │
 └──────────────────────────────────────────────────────────────┘

                       RUN TIME (iWHOST cPanel)
 ┌──────────────────────────────────────────────────────────────┐
 │  Apache serves dist/ as public_html/                         │
 │                                                              │
 │  Browser ── GET /, /ko/, /ja/, /it/ ──► static HTML/CSS/JS   │
 │  Browser ── POST /php/contact.php ──► validate ─► PHPMailer  │
 │  Browser ── POST /php/resume.php  ──► validate ─► PHPMailer  │
 │                                            │                 │
 │                              SMTP (mail.smarthr.com.my)      │
 │                                            ▼                 │
 │                              daisy@smarthr.com.my inbox      │
 │                                                              │
 │  config: ../private/config.php (outside web root)            │
 └──────────────────────────────────────────────────────────────┘
```

Key decisions (from spec): static-first for speed/SEO/security; PHP only where state-changing behavior is unavoidable (email); JSON file instead of CMS for insights; translations pre-rendered, not client-switched.

## Low-Level Design (LLD) — file structure

```
SmartHRWebsite/
├── build.mjs                  # zero-dep static site generator (≈150 lines)
├── package.json               # scripts only: build, test, dev
├── content/
│   ├── en.json                # all EN strings/copy, keyed; source of truth
│   ├── ko.json  ja.json  it.json   # same keys, translated values
├── data/
│   └── insights.json          # curated LinkedIn post cards
├── src/
│   ├── pages/                 # one template per page, lang-agnostic
│   │   ├── index.html  services.html  about.html
│   │   ├── insights.html  careers.html  contact.html
│   ├── partials/
│   │   ├── head.html  header.html  footer.html  whatsapp.html
│   ├── css/
│   │   ├── tokens.css         # design tokens: primitive → semantic layers
│   │   ├── base.css           # reset, typography, layout primitives
│   │   └── components.css     # buttons, cards, forms, nav, sections
│   ├── js/
│   │   ├── main.js            # nav toggle, scroll reveals, lang switcher
│   │   └── forms.js           # fetch POST to PHP endpoints, inline errors
│   ├── assets/                # logo variants, portrait, favicon, og-image
│   └── fonts/                 # self-hosted woff2 subsets
├── php/
│   ├── contact.php  resume.php
│   ├── lib/mailer.php         # shared: config load, PHPMailer setup, spam checks
│   ├── lib/PHPMailer/         # vendored: PHPMailer.php, SMTP.php, Exception.php
│   └── config.sample.php      # template for private/config.php on server
├── tests/
│   ├── build.test.mjs         # node:test — render, i18n keys, hreflang, sitemap
│   └── php-endpoints.sh       # curl tests against php -S localhost
├── docs/
│   ├── superpowers/specs|plans/…
│   └── DEPLOYMENT.md          # step-by-step cPanel guide (Task 14)
└── dist/                      # build output (gitignored)
```

Responsibilities: `build.mjs` owns rendering/i18n/sitemap; `tokens.css` owns every color/space/type decision (no raw values in components.css); `lib/mailer.php` owns SMTP + anti-spam so the two endpoints stay thin; `content/*.json` own all human-visible strings (templates contain zero hardcoded copy).

### Style system (token architecture)

Three layers, all CSS custom properties in `tokens.css`:

1. **Primitives** (raw values, never used directly by components): `--green-500: #8DC63F`, `--green-600` (darkened for hover/contrast), `--ink-900: #101312` (charcoal), `--ink-700/500/300`, `--paper: #FFFFFF`, `--paper-warm: #F6F7F5`, spacing scale `--space-1…12` (4px base), type scale `--text-xs…5xl` (1.25 ratio), radii, shadows.
2. **Semantic** (what components consume): `--color-bg`, `--color-bg-inverse`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-accent-contrast`, `--color-border`, `--focus-ring`.
3. **Component tokens** where variants exist: `--btn-bg`, `--btn-fg`, `--card-bg`, etc.

Rule enforced in review: `components.css` may only reference layer-2/3 tokens. Accent green on white fails WCAG AA for body text — green is **never** used for text below 24px on light backgrounds; use `--green-600` or ink instead.

Typography: `Sora` (headings) + `Inter` (body), self-hosted woff2 latin subsets, with CJK fallback stacks (`"Apple SD Gothic Neo", "Malgun Gothic"` for KO; `"Hiragino Sans", "Yu Gothic"` for JA) so Korean/Japanese pages render natively without shipping multi-MB fonts.

---

### Task 1: Scaffold + build engine (TDD)

**Files:**
- Create: `package.json`, `build.mjs`, `tests/build.test.mjs`, `.gitignore`,
  `content/en.json` (skeleton: `meta`, `nav`, `footer` keys only),
  `src/pages/index.html` (minimal), `src/partials/{head,header,footer,whatsapp}.html` (minimal)

**Interfaces:**
- Produces: `node build.mjs` → renders `dist/`. Template syntax: `{{key.path}}` resolved from the language's content JSON, `{{> partialName}}` for partials, `{{lang}}`, `{{langPrefix}}` (`""` for EN, `"/ko"` etc.), `{{alternates}}` (hreflang link tags block). Exported functions from `build.mjs`: `render(template, context)`, `buildAll({srcDir, outDir})`.
- Produces: `npm test` runs `node --test tests/`, `npm run build` runs generator, `npm run dev` serves `dist/` via `npx serve` or `python3 -m http.server`.

- [ ] **Step 1: Write failing tests** in `tests/build.test.mjs`:

```js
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
  assert.throws(() => render('{{missing.key}}', {}));
});
```

- [ ] **Step 2:** `node --test tests/` → expect FAIL (render not defined)
- [ ] **Step 3:** Implement `render` + `buildAll` in `build.mjs`: regex-based `{{…}}` substitution (partials first, then keys, throw on unresolved), loop `['en','ko','ja','it'] × pages`, write to `dist/` (`en` at root, others under `/<lang>/`), copy `src/css|js|assets|fonts` and `php/` into `dist/`, emit `sitemap.xml` + `robots.txt`. Missing content file for a language = build error listing missing langs; missing key = build error naming key+lang.
- [ ] **Step 4:** `node --test tests/` → PASS; `node build.mjs` → dist contains `index.html`, `ko/index.html`, `ja/index.html`, `it/index.html`
- [ ] **Step 5:** Commit `feat: static build engine with i18n rendering`

### Task 2: Design tokens + base styles

**Files:**
- Create: `src/css/tokens.css`, `src/css/base.css`, `src/fonts/` (Sora + Inter woff2 latin subsets, downloaded from Google Fonts helper), update `src/partials/head.html` to link CSS + preload fonts

**Interfaces:**
- Produces: the token contract described in the LLD Style System section — components in later tasks consume only `--color-*`, `--space-*`, `--text-*`, `--radius-*`, `--shadow-*`, `--font-heading`, `--font-body`.

- [ ] **Step 1:** Write `tokens.css` implementing the three-layer system exactly as specified in LLD (primitives → semantic; component tokens added later as needed). Include `--green-600` computed for ≥4.5:1 contrast on white (verify with a contrast checker; target ≈ `#5A8A1E`–`#6B9E2B` range, pick the lightest that passes).
- [ ] **Step 2:** Write `base.css`: modern reset, `body { font-family: var(--font-body); color: var(--color-text); background: var(--color-bg); }`, heading scale using `--text-*`, `.container` (max-width 1140px), `.section` rhythm using `--space-*`, `:focus-visible` ring, `prefers-reduced-motion` guard for all animation.
- [ ] **Step 3:** Add font-face declarations with `font-display: swap` + `size-adjust` fallback metrics (same CLS technique as Ishtaa site); CJK fallback stacks per LLD.
- [ ] **Step 4:** Build, open `dist/index.html` in browser pane, verify tokens apply (inspect computed styles on body). Run a contrast check on `--green-600` vs `--paper` ≥ 4.5.
- [ ] **Step 5:** Commit `feat: design token system and base styles`

### Task 3: Site chrome — header, nav, language switcher, footer, WhatsApp

**Files:**
- Create: `src/css/components.css`, `src/js/main.js`
- Modify: `src/partials/{header,footer,whatsapp,head}.html`, `content/en.json` (nav/footer strings), `src/pages/index.html` (assemble partials)

**Interfaces:**
- Consumes: `{{langPrefix}}`, `{{lang}}` from Task 1; tokens from Task 2.
- Produces: partials every page template includes; `.btn`, `.btn-primary`, `.card`, `.section-title` component classes; language switcher markup `<nav class="lang-switch">` with links built from `{{pageSlug}}` (add `pageSlug` to build context in this task: `""`, `"services"`, etc. so `/ko/services.html` ↔ `/services.html` map cleanly).

- [ ] **Step 1:** Add test to `tests/build.test.mjs`: built `ko/services.html` contains `href="/services.html"` inside `lang-switch` (EN link preserves page) and `hreflang="x-default"`. Run → FAIL.
- [ ] **Step 2:** Implement: sticky header (logo left — green icon + black text variant on light, white variant on dark hero if used), desktop nav + mobile hamburger (no framework, `main.js` toggles `aria-expanded`), lang switcher dropdown (EN/한국어/日本語/Italiano), footer (contact block, both LinkedIn links, © year, address-free), floating WhatsApp button (`https://wa.me/60133335606`, official brand SVG inline, `aria-label` from content JSON).
- [ ] **Step 3:** Run tests → PASS. Build + browser-pane check: mobile (375px) hamburger works, switcher navigates, WhatsApp link correct.
- [ ] **Step 4:** Commit `feat: site chrome — header, footer, language switcher, WhatsApp CTA`

### Task 4: Home page (EN, full design)

**Files:**
- Modify: `src/pages/index.html`, `content/en.json`, `src/css/components.css`, `src/js/main.js` (scroll reveals)
- Create: `src/assets/` (logo variants, portrait `daisy.jpg` optimized ≤150KB + webp, favicon set from green icon, `og-image.jpg`)

**Interfaces:**
- Consumes: chrome partials, tokens, `.btn/.card` components.
- Produces: section patterns reused by other pages: `.hero`, `.stat-strip`, `.services-grid`, `.cta-band`.

- [ ] **Step 1:** Write EN copy into `content/en.json` (final, not placeholder — sourced from her LinkedIn bio, company bio, and executive summary; the executive summary text lives in this repo's spec). Sections: hero (headline "Aligning people strategy with commercial growth." + subline + primary CTA "Book a consultation" → contact page, secondary "Explore services"), stat strip (25+ years / 9 countries / since {{foundedYear}} / 5 industries), philosophy band ("Operational discipline + Financial clarity + People alignment = Sustainable Profitability."), services overview grid (6 cards linking to services page anchors), about teaser (portrait + 2-sentence bio + link), insights preview (3 latest from insights.json), CTA band.
- [ ] **Step 2:** Implement layout: dark charcoal hero (`--color-bg-inverse`) with white logo variant and green accents; alternating light/dark sections; portrait in dark about-teaser section (it has a dark backdrop — blend with gradient); subtle IntersectionObserver reveals in `main.js` (respecting reduced-motion).
- [ ] **Step 3:** Build; browser-pane verification at 375/768/1280px; no horizontal scroll; images have width/height (no CLS); Lighthouse quick pass ≥95 perf.
- [ ] **Step 4:** Commit `feat: home page`

### Task 5: Services page (EN)

**Files:**
- Modify: `src/pages/services.html`, `content/en.json`, `components.css`

**Interfaces:** Consumes section patterns from Task 4. Produces anchor ids `#management-consulting`, `#hr-business-partnering`, `#change-management`, `#organizational-restructuring`, `#recruitment`, `#immigration-consultancy` (home cards and contact-form dropdown values reference these exact slugs).

- [ ] **Step 1:** Write final EN copy: intro + six service blocks, each with who-it's-for, what-she-does (bullets from executive summary: manpower planning tied to revenue projections, incentive architecture, IR advisory & Domestic Inquiry leadership, expatriate & regulatory compliance, cross-border setup across 9 countries, cost restructuring), and outcome line.
- [ ] **Step 2:** Implement alternating two-column layout with sticky in-page nav on desktop.
- [ ] **Step 3:** Build + browser check (anchors scroll correctly from home cards).
- [ ] **Step 4:** Commit `feat: services page`

### Task 6: About page (EN)

**Files:** Modify `src/pages/about.html`, `content/en.json`, `components.css`

- [ ] **Step 1:** Final EN copy: opening narrative ("25 years ago, I chose to solve business problems through people."), portrait, positioning paragraph ("Not a traditional HR practitioner…"), credentials (MBA — Paris Graduate School of Management), career timeline (Principal Consultant, Smart HR Solutions 2010–present; Head of Commercial Services — mobile messaging; General Manager — established Malaysian ops for foreign entity; HR BP/Operations — F&B), international experience map/list (Malaysia, Singapore, Indonesia, Philippines, India, Vietnam, Serbia, Sweden, UK), leadership philosophy block.
- [ ] **Step 2:** Implement: editorial layout, vertical timeline component, country list as styled grid (no heavy map library).
- [ ] **Step 3:** Build + browser check; commit `feat: about page`

### Task 7: Insights page + data pipeline

**Files:**
- Create: `data/insights.json` (3 seed entries — owner supplies real LinkedIn post URLs; if unavailable at build time, seed with her pinned posts found via her profile and mark for owner review)
- Modify: `src/pages/insights.html`, `build.mjs` (expose `insights` in context, sorted desc by date; home preview = first 3), `content/en.json`, `components.css`

**Interfaces:** `insights.json` schema: `[{ "date": "2026-06-01", "title": "…", "summary": "…", "linkedinUrl": "https://www.linkedin.com/posts/…", "lang": "en" }]`. Cards link out in new tab. Entries with `lang` ≠ current page language still shown (posts are EN; labels translated, content as-is).

- [ ] **Step 1:** Add build test: insights sorted newest-first, card href equals `linkedinUrl`. FAIL → implement → PASS.
- [ ] **Step 2:** Card grid UI + "Follow on LinkedIn" CTA. Document the 30-second update flow as comments at top of `insights.json` is invalid (JSON) — put it in `docs/UPDATING-INSIGHTS.md` instead (5 lines).
- [ ] **Step 3:** Build + browser check; commit `feat: insights page fed by insights.json`

### Task 8: Contact page + inquiry form frontend

**Files:** Modify `src/pages/contact.html`, `content/en.json`, `components.css`; Create `src/js/forms.js`

**Interfaces:**
- Produces: POST `FormData` to `/php/contact.php`, fields: `name, email, company, industry, companySize (select: 1-10|11-50|51-200|200+), challenge (select: the six service slugs + other), message, website (honeypot, hidden), startedAt (epoch ms, set on load)`. Expects JSON `{ok: true}` or `{ok: false, errors: {field: msgKey}}`.
- Error/status strings come from content JSON (translated later); success state swaps form for a thank-you block with her direct email as fallback ("or email daisy@smarthr.com.my").

- [ ] **Step 1:** Build the form UI (labels, required marks, accessible error association via `aria-describedby`), contact info sidebar (email, WhatsApp, LinkedIn), `forms.js` with client-side validation + fetch + inline errors + network-failure fallback message.
- [ ] **Step 2:** Build + browser check: validation errors appear inline; submission POSTs (will 404 locally until Task 10 — verify request shape in network panel).
- [ ] **Step 3:** Commit `feat: contact page and inquiry form frontend`

### Task 9: Careers page + resume form frontend

**Files:** Modify `src/pages/careers.html`, `content/en.json`, `components.css`, `src/js/forms.js`

**Interfaces:** POST `FormData` to `/php/resume.php`: `name, email, phone, role, experience (select: 0-2|3-5|6-10|10+), message, resume (file), website, startedAt`. Client checks type/size before upload; same JSON response contract as Task 8.

- [ ] **Step 1:** Form UI with styled file input (shows chosen filename, drag-drop optional enhancement only), intro copy positioning her recruitment service to candidates.
- [ ] **Step 2:** Build + browser check incl. oversized-file client rejection; commit `feat: careers page and resume drop frontend`

### Task 10: PHP endpoint — contact.php (+ shared mailer lib)

**Files:**
- Create: `php/lib/PHPMailer/{PHPMailer.php,SMTP.php,Exception.php}` (vendored from PHPMailer 6.x release), `php/lib/mailer.php`, `php/config.sample.php`, `php/contact.php`, `tests/php-endpoints.sh`
- Modify: `build.mjs` (copy `php/` → `dist/php/`)

**Interfaces:**
- `config.sample.php` returns `['smtp_host','smtp_user','smtp_pass','smtp_port'=>465,'to'=>'daisy@smarthr.com.my','from'=>'noreply@smarthr.com.my','dev_mode'=>false]`. `mailer.php` loads real config from `__DIR__.'/../../private/config.php'` (outside web root), falling back to a local `config.local.php` for dev where `dev_mode=true` writes the email to `php/outbox/` instead of sending.
- `mailer.php` provides `smarthr_guard($post)` (honeypot non-empty → exit `{ok:true}` silently; `startedAt` < 3s ago → reject; file-based IP rate limit 5/hour in `sys_get_temp_dir()`) and `smarthr_send($subject, $htmlBody, $attachment = null): bool`.
- `contact.php`: validates all fields server-side (lengths, email format, allowed select values), builds English-labeled HTML email `Subject: [smarthr.com.my] New inquiry from {name} ({company})`, returns the JSON contract from Task 8 with CORS same-origin, POST-only, and correct HTTP codes (200/400/429/500).

- [ ] **Step 0:** Lockdown: create `php/.htaccess`:

```apache
<FilesMatch "\.php$">
  Require all denied
</FilesMatch>
<FilesMatch "^(contact|resume)\.php$">
  Require all granted
</FilesMatch>
```

Ensure `build.mjs` copies `php/.htaccess` into dist and never copies `php/outbox/` or `config.local.php`. Add build test: `dist/php/.htaccess` exists; `dist/` contains no `src/`, `content/`, `tests/`, `docs/`, `build.mjs`, `package.json`, or dotfiles other than `.htaccess`. (`php -S` ignores `.htaccess`, so the live 403 on `/php/lib/mailer.php` is a post-deploy manual check listed in `docs/DEPLOYMENT.md`.)

- [ ] **Step 1:** Write `tests/php-endpoints.sh`: starts `php -S localhost:8890 -t dist` with dev config, curls: valid submission → `{"ok":true}` + file appears in outbox containing all field labels; missing email → 400 with field error; filled honeypot → 200 but no outbox file; bad method GET → 405. Run → FAIL.
- [ ] **Step 2:** Implement `mailer.php` + `contact.php` + vendor PHPMailer. Run script → all PASS.
- [ ] **Step 3:** Commit `feat: contact endpoint with PHPMailer, spam guards, dev outbox`

### Task 11: PHP endpoint — resume.php

**Files:** Create `php/resume.php`; Modify `tests/php-endpoints.sh`

**Interfaces:** Consumes `smarthr_guard`/`smarthr_send` from Task 10. Validates upload: `$_FILES['resume']` present, size ≤ 5 MB, extension AND MIME (finfo) in pdf/doc/docx allowlist; attaches via PHPMailer `addAttachment` with sanitized filename `resume-{name-slug}.{ext}`; email `Subject: [smarthr.com.my] Resume — {name} ({role})`.

- [ ] **Step 1:** Extend test script: valid PDF upload → ok + outbox notes attachment; 6 MB file → 400; `.exe` renamed `.pdf` (wrong MIME) → 400. FAIL → implement → PASS.
- [ ] **Step 2:** Commit `feat: resume endpoint with validated attachment`

### Task 12: Translations — KO, JA, IT

**Files:** Create `content/ko.json`, `content/ja.json`, `content/it.json`; Modify `tests/build.test.mjs`

**Interfaces:** Same key tree as `en.json` (build already errors on missing keys). Form labels/errors/success translated; email bodies unaffected (English labels live in PHP).

- [ ] **Step 1:** Add test: all four content files have identical key sets (recursive key-diff). FAIL if stubs missing.
- [ ] **Step 2:** Translate full content per language at professional consulting register (follow the collision-handling and register lessons from the Ishtaa translation work: no literal calques, keep proper nouns "Smart HR Solutions"/"Daisy Rao" untranslated, format phone/email identically). KO: 존댓말 business register. JA: です/ます 敬体, appropriate consulting vocabulary. IT: formal "Lei" register.
- [ ] **Step 3:** Tests PASS; build; browser-pane spot check each language (nav, hero, forms, no overflow with longer strings — DE-length Italian lines, CJK line-breaking `word-break: keep-all` for KO).
- [ ] **Step 4:** Commit `feat: Korean, Japanese, Italian translations`

### Task 13: SEO, structured data, social meta

**Files:** Modify `src/partials/head.html`, `build.mjs` (per-page meta from content JSON, JSON-LD injection, sitemap already emitted — verify alternates), `content/*.json` (title/description per page)

- [ ] **Step 1:** Add build tests: every dist page has exactly one `<title>`, one meta description, canonical URL, 4 hreflang alternates + x-default; root page contains JSON-LD with `"@type":"ProfessionalService"` and `"foundingDate"`. FAIL → implement → PASS.
- [ ] **Step 2:** JSON-LD blocks: `ProfessionalService`+`Organization` (name, url, logo, foundingDate, areaServed, knowsAbout = six specialties, sameAs = company LinkedIn) and `Person` (Daisy Rao, jobTitle Principal Consultant, alumniOf Paris Graduate School of Management, sameAs personal LinkedIn) on home+about. OG/Twitter cards with `og-image.jpg`. `robots.txt` + sitemap listing all 24 pages with hreflang.
- [ ] **Step 3:** Validate JSON-LD against Google Rich Results test (paste rendered block). Commit `feat: SEO metadata, JSON-LD, sitemap`

### Task 14: QA pass + deployment package + cPanel guide

**Files:** Create `docs/DEPLOYMENT.md`; Modify anything QA surfaces

- [ ] **Step 1:** Full verification: `npm test` + `tests/php-endpoints.sh` green; Lighthouse on home + one inner page ≥95 across categories; click-through all nav/anchors/switcher in all 4 languages in browser pane; keyboard-only pass on both forms; 375px pass on every page.
- [ ] **Step 2:** Write `docs/DEPLOYMENT.md` — slow, screenshot-level steps for the owner: (1) cPanel → File Manager → compress existing `public_html` to `backup-old-site-YYYYMMDD.zip` and download it; (2) create email account `noreply@smarthr.com.my` in cPanel Email Accounts, note password; (3) create `/home/<user>/private/config.php` from `config.sample.php` with SMTP `mail.smarthr.com.my`:465; (4) upload `dist.zip`, extract into `public_html`; (5) end-to-end test: submit one real inquiry + one real resume, confirm both arrive in Daisy's inbox (check spam folder; if spam-foldered, add SPF/DKIM records via cPanel Email Deliverability); (6) lockdown check: browse to `/php/lib/mailer.php` and `/php/config.sample.php` → both must return 403/404, and confirm `public_html` contains only the built site (no `src/`, `content/`, `docs/`, `tests/`, git files); (7) rollback = restore backup zip.
- [ ] **Step 3:** `npm run build` and zip `dist/` → `dist.zip`. Commit `docs: deployment guide` 
- [ ] **Step 4:** Deployment itself is done WITH the owner interactively (he asked to take it slow) — not by this plan's executor.

---

## Appendix A: Future chatbot (not in v1 — decision notes for when owner returns)

**Goal then:** site visitors ask questions about services/experience; bot answers grounded in her actual offering, hands off to WhatsApp/contact form for leads.

**RAG vs CAG:** the entire knowledge base (site copy, executive summary, service details, FAQ) is maybe 10–20K tokens. That fits in any modern model's context window, so **CAG (cache-augmented generation — stuff the full corpus into the system prompt) beats RAG**: no vector DB, no retrieval infra, no chunking bugs, strictly better answers at this corpus size. RAG only becomes worth it if she later adds hundreds of articles/case studies.

**Material to prepare (the real prerequisite):** a curated `knowledge.md` — services with scope/pricing-talk-policy, engagement process (first call → proposal → delivery), FAQ (what industries, what company sizes, does she travel, languages spoken, how fees work at least directionally), boundaries (what the bot must not promise, when to say "book a consultation"), tone guide. This document is 90% of chatbot quality; model choice is 10%.

**Hosting constraint:** cPanel can't run model inference. Options: (a) free-tier serverless inference API (e.g. Groq/Together free tiers running open models like Llama 3.1 8B) called from a small PHP proxy that injects the system prompt and rate-limits — recommended; (b) self-host on a cheap VPS with Ollama — more control, ~$5-10/mo, more maintenance. Frontend: small chat widget consistent with the design system, no third-party widget services.

## Self-review notes

- Spec coverage: all spec §2–§9 requirements map to tasks (build/i18n→1,12; identity→2–4; pages→4–9; endpoints→10–11; SEO→13; testing→per-task+14; deployment→14). Founding-year open question carried into Global Constraints.
- Type consistency: form field names, service slugs, and JSON contracts are defined once (Tasks 5, 8, 9) and referenced verbatim in Tasks 10–11.
- No placeholders: copy sources are named (LinkedIn bios + executive summary text, reproduced in the spec/summary docs in this repo); insights seed entries flagged for owner-supplied URLs as an explicit owner input, not a TBD.
