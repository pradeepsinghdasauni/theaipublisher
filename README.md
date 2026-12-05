# theaipublisher.in

Free performance marketing tools for Google Ads and Meta Ads advertisers.
Live domain: https://theaipublisher.in/

Everything is plain HTML, CSS and JavaScript. There is no build step, no
server code and no external API calls. Every tool runs fully in the visitor's
browser, so no user data is uploaded anywhere.

## Tools

| Tool | Path | What it does |
| --- | --- | --- |
| Bulk UTM Builder | `tools/utm-builder/` | Single and bulk (up to 500) UTM link building, channel presets, GA4 channel preview, campaign naming convention builder, duplicate and missing parameter warnings, CSV export |
| Ad Specs Checker | `tools/ad-specs-checker/` | Checks image and video dimensions, aspect ratio, file size and duration against Meta, Google Performance Max, Demand Gen and YouTube specs, plus PMax text asset length checks. Files are read locally and never uploaded |
| RSA Preview and Validator | `tools/rsa-preview/` | Google Ads responsive search ad checker: 15 headlines and 4 descriptions, 30/90 character counts, duplicate and near duplicate detection, pinning simulator, rotating mobile and desktop previews, CSV export, formula based headline suggestions |

## Structure

```
.
|-- index.html                  Homepage
|-- CNAME                       Custom domain for GitHub Pages: theaipublisher.in
|-- README.md
|-- assets/
|   |-- css/
|   |   `-- style.css           Shared stylesheet (navy and teal)
|   `-- js/
|       |-- main.js             Shared helpers: copy, download, CSV
|       |-- utm-builder.js
|       |-- ad-specs-checker.js
|       `-- rsa-preview.js
`-- tools/
    |-- utm-builder/index.html
    |-- ad-specs-checker/index.html
    `-- rsa-preview/index.html
```

## Hosting: GitHub Pages

The site is hosted on GitHub Pages from this repository. No other hosting
or Cloudflare account is needed.

### Enable GitHub Pages

1. Push this repository to GitHub.
2. Open the repository on GitHub and go to **Settings, Pages**.
3. Under **Build and deployment**, set **Source** to "Deploy from a branch".
4. Set the branch to **main** and the folder to **/ (root)**, then save.
5. Wait for the deployment to finish. The site is served at
   `https://<username>.github.io/<repo>/` until the custom domain below
   is connected.

### Custom domain: theaipublisher.in

The `CNAME` file in the repository root already contains
`theaipublisher.in`, which tells GitHub Pages to serve the site on that
domain. Add these DNS records where the domain is registered (Hostinger):

Apex domain (`theaipublisher.in`), add four A records pointing to GitHub Pages:

```
185.199.108.153
185.199.109.153
185.199.110.153
185.199.111.153
```

`www` subdomain, add one CNAME record:

```
www  ->  <username>.github.io
```

Notes:

- Remove any old A or CNAME records for the apex and `www` that point
  elsewhere, or the domain will not resolve consistently.
- After DNS propagates, open **Settings, Pages** in the repo, confirm the
  custom domain shows `theaipublisher.in`, and tick **Enforce HTTPS** once
  the certificate is issued (this can take up to 24 hours).
- Do not delete the `CNAME` file. If it is removed, GitHub Pages drops the
  custom domain and falls back to the github.io address.

## Local testing

Open `index.html` in a browser, or serve the folder with any static server,
for example:

```
python3 -m http.server 8000
```

Then visit `http://localhost:8000/`. All tools work offline once loaded.

## Conventions

- No em dashes in copy. Use hyphens or rewrite the sentence.
- Palette: deep navy and teal on white and slate, defined in
  `assets/css/style.css`.
- Every page carries a unique title, meta description, canonical URL under
  `https://theaipublisher.in/`, Open Graph tags and JSON-LD schema.
