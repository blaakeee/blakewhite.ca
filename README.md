# blakewhite.ca

Plain static site: HTML, one stylesheet, self-hosted fonts, images. No build step, no framework.

```
index.html        Home
projects.html     Projects
research.html     Research
writing.html      Writing
learning.html     Learning
sitekit.html      SiteKit case study (linked from Home and Projects)
sitekit-decisions.html  Five SiteKit decisions in full (linked from the case study)
auditory-neuroscience.html  Honours thesis page (linked from Research)
explainers/       Animation panels, embedded as iframes; js/explainer.js sizes them
six-rooms.html    Writing sample: SiteKit data model case study (linked from Writing)
agent-guardrails.html  Writing sample: guide to agent guardrails (linked from Writing)
404.html          Not-found page (uses absolute paths, so it works at any address)
css/site.css      All site styles; colours and spacing are the variables at the top
css/voice-estimate.css  Styles for the SiteKit voice animation (imitates the app)
js/voice-estimate.js    The SiteKit voice animation
fonts/            League Spartan, Figtree; Archivo and Lora for the voice animation (SIL Open Font License)
assets/           Images, favicon, social preview image, résumé PDF
```

## Deploy (GitHub + Cloudflare Pages)

1. Create a new GitHub repo (e.g. `blakewhite.ca`) and push this folder's contents to it.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build settings: Framework preset **None**, build command **empty**, output directory **/**. Deploy.
4. In the new Pages project → **Custom domains** → add `blakewhite.ca` (and `www.blakewhite.ca` if you want it). Cloudflare adds the DNS records itself. Your Email Routing MX records are separate and are not touched.

Every push to the repo redeploys the site automatically.

## Common edits

- **Text:** edit the `.html` file directly. Header and footer are repeated on every page — change every page if you change the nav or email.
- **Résumé:** replace `assets/Blake-White-Resume.pdf`, keeping the same file name.
- **Photo:** replace `assets/photo.jpg` (square, black-and-white, ~800×800).
- **Logo:** `assets/crow.webp` (home page) and `assets/crow-small.webp` (header on every other page).
- **Colours / spacing:** the variables at the top of `css/site.css`.
