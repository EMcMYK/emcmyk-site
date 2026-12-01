# emcmyk.fyi

A retro terminal website: a tiny shell with a file system, project READMEs, a blog, and an ASCII art generator at /ascii/.

Cloudflare Pages builds it on every push to `main`:

- Build command: `python3 build.py`
- Output folder: `public`

## Files

- `src/template.html`: the site itself. Site text (whoami, about, projects, fortunes, themes) is at the top of its script.
- `src/figlet.min.js`, `src/fonts.json`: figlet.js and the six bundled fonts, inlined at build time.
- `posts/*.md`: blog posts. Each starts with `<!-- date: YYYY-MM-DD -->` and a `# Title` line. Posts dated in the future stay hidden until that date's build.
- `public/ascii/index.html`: the full ASCII art generator.
- `public/_headers`: security headers for Cloudflare Pages.
- `build.py`: writes `public/index.html` from the template, the fonts and the posts.

## Build locally

    python3 build.py

Then open `public/index.html` in a browser.
