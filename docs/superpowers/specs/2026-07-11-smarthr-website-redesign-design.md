# Smart HR Solutions — Website Redesign Design Spec

**Date:** 2026-07-11
**Site:** https://www.smarthr.com.my (hosted on iWHOST cPanel, PHP/MySQL shared hosting)
**Goal:** Replace the current site with a premium, credibility-first consulting website for Daisy Rao / Smart HR Solutions, with structured lead capture and talent capture, in four languages.

## 1. Purpose & success criteria

The site's #1 job: when a prospect googles the company before engaging, it must position Daisy as an extremely experienced, results-driven consultant. Secondary jobs: capture inquiries and resumes as structured emails to her inbox, and surface her LinkedIn activity.

Success criteria (verifiable):

- Site deploys and runs entirely on iWHOST cPanel (static files + PHP; no Node runtime).
- Inquiry form submission arrives at daisy@smarthr.com.my as a cleanly formatted, English-labeled email within a minute, regardless of visitor language.
- Resume drop arrives as an email with the resume attached (PDF/DOC/DOCX, size-capped).
- All four language versions (`/`, `/ko/`, `/ja/`, `/it/`) render fully translated with correct `hreflang`.
- Lighthouse: 95+ performance/SEO/accessibility/best-practices on Home.
- Valid schema.org structured data (Organization, Person, ProfessionalService) passes Google Rich Results test.

## 2. Architecture

**Approach: static site + small PHP endpoints** (chosen over WordPress and over a PHP/MySQL admin panel — YAGNI; email delivery replaces a dashboard, a JSON file replaces a CMS).

- **Frontend:** hand-built static HTML/CSS/JS. No framework runtime; a light build step is allowed for repetition (e.g. templating the 4 language versions from shared partials), but output is plain static files.
- **Backend:** two PHP endpoints on the same hosting:
  - `contact.php` — validates inquiry form, sends structured email via PHPMailer using domain SMTP (an email account created in cPanel).
  - `resume.php` — validates resume upload (PDF/DOC/DOCX, ≤ 5 MB), sends email with attachment via PHPMailer.
  - Both: server-side validation, honeypot + time-trap spam protection, rate limiting by IP (simple file-based), English-labeled email bodies, JSON responses consumed by inline JS (no page reload).
- **Insights data:** `insights.json` — an array of `{date, title, summary, linkedinUrl, lang}` entries. Adding a post = adding one entry (~30 seconds). Frontend renders cards from it; each card links out to the LinkedIn post. No LinkedIn API (not publicly available for post fetching).
- **No database.** Nothing to maintain, minimal attack surface.

## 3. Pages & content

Six pages, each in four languages (EN primary at root; `/ko/`, `/ja/`, `/it/`):

1. **Home** — hero with positioning statement (drawing on "Operational discipline + Financial clarity + People alignment = Sustainable Profitability"); stat strip (25+ years, 9 countries, est. 2009/2010, industries served); services overview grid; about teaser with her portrait; insights preview; contact CTA.
2. **Services** — six offerings, each with who-it's-for and outcomes: Management Consulting, HR Business Partnering, Change Management, Organizational Restructuring, Recruitment, Immigration Consultancy. Content grounded in her executive summary (manpower planning tied to revenue, incentive architecture, Industrial Relations advisory, expatriate/regulatory compliance, cross-border setup).
3. **About** — her story (opening from her LinkedIn narrative: "25 years ago, I chose to solve business problems through people"), portrait photo, MBA + credentials, career timeline (Principal Consultant 2010–present; Head of Commercial Services; General Manager; HR BP/Operations F&B), nine-country international experience, leadership philosophy.
4. **Insights** — curated cards from `insights.json`, linking to LinkedIn posts.
5. **Careers / Talent** — structured resume drop: name, email, phone, role sought, years of experience, message, file upload.
6. **Contact** — structured inquiry form: name, company, industry, company size, challenge type (dropdown mapped to the six services), message. Plus email and WhatsApp details.

Site-wide: WhatsApp click-to-chat button (+60 13-333-5606), header with language switcher, footer with contact details and LinkedIn links (personal + company).

**Explicitly out of scope for v1** (may return later): testimonials/client logos (none collected yet — when added, both design and deployment happen together at that time), consultation scheduler, Bahasa Malaysia, blog/CMS, client portal, LinkedIn auto-fetching.

## 4. Visual identity

- **Palette:** derived from the commissioned logo — lime green accent (sampled from logo files, ~#8DC63F), charcoal/near-black, white. Executive high-contrast look; green used sparingly for accents, CTAs, and details. Her portrait (navy suit, dark backdrop) sits naturally in dark sections.
- **Logo usage:** color variants available (full green, full black, full white, green icon + black text). Icon variants (green/white/black) used for favicon and compact contexts. Actual asset files (SVG/PNG) to be placed in the project folder before build.
- **Typography:** refined, disciplined type scale; generous whitespace; restrained motion (subtle scroll reveals at most). Must render well for Korean, Japanese, and Italian text (font stack with good CJK fallbacks; avoid layouts that break with longer/denser strings).

## 5. Multilingual

- Pre-rendered static pages per language: EN at root, `/ko/`, `/ja/`, `/it/`.
- Language switcher in header preserving the current page across languages.
- `hreflang` alternates on every page + `x-default` to EN; per-language `sitemap.xml` entries.
- Translations produced during build (reviewed for consulting-register tone, not literal word-for-word). Form labels and validation messages translated; email output to Daisy stays English-labeled.
- Trade-off accepted: future content edits must be applied in all four languages.

## 6. SEO & AI visibility

- Unique title/meta description per page per language; Open Graph + Twitter cards; canonical URLs.
- JSON-LD: `Organization` + `ProfessionalService` (Smart HR Solutions, founded 2009, Malaysia, specialties) and `Person` (Daisy Rao, MBA, Principal Consultant) with `sameAs` links to both LinkedIn profiles.
- `sitemap.xml`, `robots.txt`, fast static delivery, semantic HTML, descriptive headings so search engines and AI assistants describe the company accurately.

## 7. Error handling

- Forms: client-side validation for immediate feedback; server-side validation as the source of truth. Clear inline error messages in the visitor's language. On email-send failure, show a fallback message with her direct email address so no lead is ever lost.
- Resume upload: reject wrong type/oversize with a specific message; never store the file on the server longer than the request (attach and discard).
- Spam: honeypot field + minimum-time check + IP rate limit; silently accept-and-drop honeypot hits.

## 8. Testing & verification

- Local: run PHP endpoints under `php -S` for form testing (SMTP mocked/logged locally; real SMTP verified once on live hosting).
- Automated checks where cheap: HTML validation, link checker across all 4 languages, Lighthouse run.
- Manual pass per language: navigation, switcher, forms, WhatsApp link.
- Post-deploy verification on live: one real inquiry + one real resume submission end-to-end to Daisy's inbox.

## 9. Deployment (iWHOST cPanel)

- Back up existing site (`public_html`) via cPanel before touching anything.
- Upload build as a zip via cPanel File Manager; extract into `public_html`.
- Create SMTP email account in cPanel for PHPMailer to send through; configure credentials in a PHP config file kept outside the web root (or access-protected).
- Owner (Vishwas) will be guided step-by-step at deploy time; slow pace explicitly requested.
