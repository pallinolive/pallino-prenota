# Crea una cartella per ogni circolo di circoli.json: <circolo>/index.html (l'app), manuale.html, privacy.html
# e manifest.webmanifest (app installabile a sé, con il nome del circolo). Il codice (js/, css/, img/) resta uno solo.
# Da rilanciare dopo ogni modifica ad app.html, manuale.html, privacy.html o circoli.json.
# Uso: python3 strumenti/crea_circoli.py   (dalla cartella del repository)
# Le cartelle di circoli tolti da circoli.json NON si cancellano: lo script le segnala.
import json, pathlib, re, sys

radice = pathlib.Path(__file__).resolve().parent.parent
RISERVATE = {"css", "js", "img", "demo", "strumenti", "regole_pubblicate", "node_modules"}
dominio = (radice / "CNAME").read_text(encoding="utf-8").strip() if (radice / "CNAME").exists() else "prenota.pallino.org"
circoli = {k: v for k, v in json.loads((radice / "circoli.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
modello = {f: (radice / f).read_text(encoding="utf-8") for f in ("app.html", "manuale.html", "privacy.html")}
v = re.search(r'js/config\.js\?v=(\d+)', modello["app.html"]).group(1)

def errore(t):
    print("ERRORE:", t); sys.exit(1)

def testa(html, cid, c, pagina):
    """base ../ (i file comuni stanno nella cartella sopra) e window.CIRCOLO prima di ogni altro script."""
    dati = json.dumps({"id": cid, "nome": c["nome"], "firebase": c["firebase"]}, ensure_ascii=False).replace("</", "<\\/")
    html = html.replace('<meta charset="utf-8">',
        '<meta charset="utf-8">\n<!-- Pagina generata da strumenti/crea_circoli.py (circoli.json): non modificarla qui. -->\n'
        f'<base href="../">\n<script>window.CIRCOLO = {dati};</script>', 1)
    # con base ../ i collegamenti tra le pagine del circolo devono nominare la sua cartella
    html = html.replace('href="manuale.html', f'href="{cid}/manuale.html').replace('href="privacy.html', f'href="{cid}/privacy.html')
    html = html.replace('href="./"', f'href="{cid}/"')
    html = html.replace('href="#', f'href="{cid}/{pagina}#')                       # anche i rimandi interni (indice del manuale)
    assert f'window.CIRCOLO = ' in html and '<base href="../">' in html
    return html

for cid, c in circoli.items():
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,39}", cid) or cid in RISERVATE:
        errore(f"nome di cartella non valido o riservato: {cid!r} (solo minuscole, cifre e trattini)")
    f = c.get("firebase") or {}
    for k in ("apiKey", "databaseURL", "projectId"):
        if not f.get(k): errore(f"{cid}: manca firebase.{k}")
    if not c.get("nome"): errore(f"{cid}: manca il nome")
    d = radice / cid
    d.mkdir(exist_ok=True)

    app = testa(modello["app.html"], cid, c, "")
    app = app.replace('<meta name="robots" content="noindex">\n', '', 1)
    app = app.replace('<link rel="icon"', f'<link rel="manifest" href="{cid}/manifest.webmanifest?v={v}">\n<link rel="icon"', 1)
    nome = c["nome"].replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
    app = app.replace('<title>Pallino Prenota</title>', f'<title>{nome} · Prenota biliardi</title>', 1)
    app = app.replace('content="Pallino Prenota">', f'content="{nome}">', 1)        # apple-mobile-web-app-title
    (d / "index.html").write_text(app, encoding="utf-8")

    man = testa(modello["manuale.html"], cid, c, "manuale.html")
    man = re.sub(r'<b class="indirizzo-app">[^<]*</b>( \(lo trovi[^)]*\))?', f'<b class="indirizzo-app">{dominio}/{cid}/</b>', man, count=1)
    (d / "manuale.html").write_text(man, encoding="utf-8")
    (d / "privacy.html").write_text(testa(modello["privacy.html"], cid, c, "privacy.html"), encoding="utf-8")

    manifest = {
        "id": "./", "name": f'{c["nome"]} · Prenota biliardi', "short_name": c.get("breve") or c["nome"][:24],
        "description": "Prenotazione dei biliardi (Pallino Prenota)", "lang": "it",
        "start_url": "./", "scope": "./", "display": "standalone",
        "background_color": "#14181F", "theme_color": "#070d18",
        "icons": [
            {"src": "../img/icona-192.png?v=4", "sizes": "192x192", "type": "image/png"},
            {"src": "../img/icona-512.png?v=4", "sizes": "512x512", "type": "image/png"},
            {"src": "../img/icona-maskable-512.png?v=4", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
    (d / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{cid}/  →  https://{dominio}/{cid}/  (Firebase {f['projectId']})")

# cartelle con pagine generate ma non più in circoli.json
for d in sorted(p for p in radice.iterdir() if p.is_dir() and p.name not in circoli and (p / "index.html").exists()):
    if "crea_circoli.py" in (d / "index.html").read_text(encoding="utf-8", errors="ignore"):
        print(f"ATTENZIONE: {d.name}/ non è più in circoli.json: cancellala a mano se il circolo non c'è più")
print(f"{len(circoli)} circoli (versione {v})")
