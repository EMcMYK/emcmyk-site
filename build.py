#!/usr/bin/env python3
# Builds public/index.html from src/template.html, the figlet bundle, the fonts and posts/*.md.
# Each post starts with a line like <!-- date: 2026-12-08 -->. Posts dated in the future are left out,
# so you can drop drafts in early and they appear once their date arrives and you deploy.
import datetime, json, pathlib, re

root = pathlib.Path(__file__).resolve().parent
today = datetime.date.today().isoformat()
posts, held = [], []
for f in sorted((root / 'posts').glob('*.md')):
    src = f.read_text(encoding='utf-8')
    m = re.match(r'<!--\s*date:\s*(\d{4}-\d{2}-\d{2})\s*-->\s*\n', src)
    date = m.group(1) if m else today
    body = src[m.end():] if m else src
    t = re.search(r'^# (.+)$', body, re.M)
    post = dict(slug=f.stem, file=f.name, date=date, title=t.group(1) if t else f.stem, md=body)
    (held if date > today else posts).append(post)
posts.sort(key=lambda p: p['date'], reverse=True)

j = lambda o: json.dumps(o, ensure_ascii=False).replace('</', '<\\/')
html = (root / 'src/template.html').read_text(encoding='utf-8')
js = (root / 'src/figlet.min.js').read_text(encoding='utf-8')
fonts = json.loads((root / 'src/fonts.json').read_text(encoding='utf-8'))
html = html.replace('/*FIGLET*/', js + '\nwindow.FIGFONTS=' + j(fonts) + ';\nwindow.POSTS=' + j(posts) + ';')
(root / 'public/index.html').write_text(html, encoding='utf-8')
print(f'built public/index.html: {len(posts)} post(s) live' + (f', {len(held)} waiting for their date: ' + ', '.join(p["file"] + ' (' + p["date"] + ')' for p in held) if held else ''))
