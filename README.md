# blakewhite.ca

Plain static site: HTML, one stylesheet, self-hosted fonts, images. No build step, no framework.

```
index.html        Home (hero, contents, recent entries, about)
projects.html     Contents · 01
research.html     Contents · 02
writing.html      Contents · 03
learning.html     Contents · 04
sitekit.html      SiteKit case study (linked from Home and Projects)
sitekit-decisions.html  SiteKit decision log: four decisions in full (linked from the case study)
auditory-neuroscience.html  Honours thesis page with the spatial SSA explainer (linked from Research)
explainers/       Dark explainer panels, embedded as iframes; js/explainer.js sizes them
404.html          Not-found page
css/site.css      All styles; colour/spacing/type tokens at the top match the Figma variables
js/toc.js         Highlights the "On this page" list on the two SiteKit pages (the list works without it)
fonts/            Archivo, Lora, Marck Script (SIL Open Font License)
assets/           Images, favicon, social preview image, résumé PDF
```

## Deploy (GitHub + Cloudflare Pages)

1. Create a new GitHub repo (e.g. `blakewhite.ca`) and push this folder's contents to it.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build settings: Framework preset **None**, build command **empty**, output directory **/**. Deploy.
4. In the new Pages project → **Custom domains** → add `blakewhite.ca` (and `www.blakewhite.ca` if you want it). Cloudflare adds the DNS records itself. Your Email Routing MX records are separate and are not touched.

Every push to the repo redeploys the site automatically.

## Common edits

- **Text:** edit the `.html` file directly. Header and footer are repeated on every page — change all six (plus 404.html) if you change the nav or email.
- **Résumé:** replace `assets/Blake-White-Resume.pdf`, keeping the same file name.
- **Photo:** replace `assets/photo.jpg` (square, black-and-white, ~800×800).
- **Logo:** replace `assets/logo.webp` when the rook version is ready.
- **Microscope photo (Research):** there is a comment in `research.html` marking where Fig. 6 goes.
- **Colours / spacing / type sizes:** the variables at the top of `css/site.css`. Desktop values first, phone values in the `max-width: 767px` block.
