# Deploying to iWHOST cPanel — step by step

Take these one at a time. Nothing is destructive until step 5, and step 1 gives you a full rollback.

## 1. Back up the old site
1. Log in to cPanel → **File Manager**.
2. Open the folder `public_html`.
3. Click **Select All** → **Compress** → choose **Zip Archive** → name it `backup-old-site-2026-07.zip`.
4. Right-click the zip → **Download**. Keep it somewhere safe. This is your rollback.

## 2. Create the sending email account
The forms send mail through your own domain's SMTP — this needs one dedicated account.
1. cPanel → **Email Accounts** → **Create**.
2. Username: `noreply` (so the address is `noreply@smarthr.com.my`).
3. Generate a strong password and save it — you'll paste it in step 3.
4. Storage: 250 MB is plenty (it only sends).

## 3. Create the private config (outside the web root)
1. File Manager → navigate to the **home directory** (one level above `public_html` — click the house icon).
2. Create a folder named `private` (if it doesn't exist).
3. Inside it, create a file `config.php` → **Edit** → paste the contents of `php/config.sample.php` from this repo.
4. Fill in `smtp_pass` with the password from step 2. Keep `dev_mode` as `false`.
5. Check the host: `mail.smarthr.com.my` is the usual cPanel mail host — confirm under **Email Accounts → Connect Devices** if unsure.

## 4. Upload the site
1. On this computer: run `npm run build`, then compress the **contents** of `dist/` into `dist.zip` (or use the one provided).
2. File Manager → `public_html` → **Select All** → **Delete** (the backup from step 1 protects you).
3. **Upload** → choose `dist.zip`.
4. Right-click the uploaded zip → **Extract** → into `public_html`. Then delete the zip.
5. Confirm `public_html` now contains: `index.html`, `ko/`, `ja/`, `it/`, `css/`, `js/`, `assets/`, `fonts/`, `php/`, `sitemap.xml`, `robots.txt`.

## 5. Test everything on the live site
1. Visit https://www.smarthr.com.my — home page loads, logo and portrait show.
2. Click through: Services, About, Insights, Careers, Contact — and switch to 한국어 / 日本語 / Italiano.
3. Submit one **real inquiry** on the Contact page → check daisy@smarthr.com.my inbox (also spam folder).
4. Submit one **real resume** (any PDF) on the Careers page → check the attachment arrives.
5. If emails land in spam: cPanel → **Email Deliverability** → fix any SPF/DKIM warnings for smarthr.com.my.

## 6. Lockdown check (security)
1. Visit https://www.smarthr.com.my/php/lib/mailer.php → must show **403 Forbidden** (not PHP code, not a blank 200).
2. Visit https://www.smarthr.com.my/php/config.sample.php → must also be 403.
3. Confirm `public_html` contains **only** the files from step 4.5 — no `src/`, `content/`, `docs/`, `tests/`, or `.git`.

## 7. After launch
- Submit the sitemap in [Google Search Console](https://search.google.com/search-console): add property `smarthr.com.my`, then Sitemaps → `https://www.smarthr.com.my/sitemap.xml`.
- To add a LinkedIn post to Insights: see `docs/UPDATING-INSIGHTS.md` (30 seconds + re-upload).

## Rollback
File Manager → `public_html` → delete all → upload `backup-old-site-2026-07.zip` → Extract.
