# Crea demo/index.html a partire dal modello app.html (da rilanciare dopo ogni modifica ad app.html).
# La demo usa gli stessi file js/ e css/ dell'app vera: cambia solo js/demo.js, caricato per primo,
# che sostituisce Firebase con un database finto nel browser (circolo inventato "Circolo Biliardo Aurora").
# Uso: python3 strumenti/crea_demo.py   (dalla cartella del repository)
import re, pathlib, sys
radice = pathlib.Path(__file__).resolve().parent.parent
html = (radice / "app.html").read_text(encoding="utf-8")
v = re.search(r'js/config\.js\?v=(\d+)', html).group(1)
html = html.replace('<meta charset="utf-8">',
    '<meta charset="utf-8">\n<!-- Pagina generata da strumenti/crea_demo.py a partire da index.html: non modificarla qui. -->\n'
    '<base href="../">\n<script>window.DEMO = true;</script>', 1)
html = re.sub(r'<link rel="manifest"[^>]*>\n', '', html)          # la demo non si installa come app
html = html.replace('<title>Pallino Prenota</title>', '<title>Demo · Pallino Prenota</title>')
html = html.replace('content="Prenotazione dei biliardi del circolo (Pallino Prenota)"',
    'content="Demo di Pallino Prenota con un circolo inventato: prenota i biliardi, cerca un avversario, guarda le statistiche."')
html = html.replace(f'<script src="js/config.js?v={v}"></script>',
    f'<script src="js/demo.js?v={v}"></script>\n<script src="js/config.js?v={v}"></script>', 1)
assert 'window.DEMO = true' in html and 'js/demo.js' in html and '<base href="../">' in html
(radice / "demo").mkdir(exist_ok=True)
(radice / "demo" / "index.html").write_text(html, encoding="utf-8")
print("demo/index.html creato (versione", v + ")")
