// Prova dell'app nel browser con Firebase FINTO: login, database e regole simulati qui (mai il database vero).
// Le scritture di prenotazioni e configurazione passano per le stesse espressioni di regole_database.json.
const {chromium} = require("playwright-core");
const fs = require("fs"), path = require("path");
const REPO = process.argv[2], OUT = process.argv[3] || "/home/claude/prove/schermate";
// Orologio fisso: la prova si svolge sempre "domenica 13/12/2026 alle 10:00" (ora italiana), qualunque giorno la si lanci.
// L'orologio poi scorre normalmente. Vale sia per il Firebase finto qui sotto sia per la pagina (addInitScript più avanti).
const ORA_PROVA = Date.parse("2026-12-13T10:00:00+01:00");
{ const vero = Date.now, scarto = ORA_PROVA - vero(); Date.now = () => vero() + scarto; }
fs.mkdirSync(OUT, {recursive: true});
const regole = JSON.parse(fs.readFileSync(path.join(REPO, "regole_database.json"), "utf8")).rules;
String.prototype.matches = function(r){ return r.test(String(this)); };
String.prototype.beginsWith = function(p){ return String(this).startsWith(p); };
class Snap{
  constructor(v){ this.v = v === undefined ? null : v; }
  child(p){ let v = this.v; for(const k of String(p).split("/").filter(Boolean)) v = v && typeof v === "object" ? v[k] : undefined; return new Snap(v); }
  val(){ return this.v === undefined ? null : this.v; } exists(){ return this.v != null; }
  hasChildren(ks){ return this.exists() && ks.every(k => this.v[k] != null); }
  isNumber(){ return typeof this.v === "number"; } isString(){ return typeof this.v === "string"; } isBoolean(){ return typeof this.v === "boolean"; }
}
const valuta = (e, x) => !!Function("root", "newData", "data", "auth", "now", "$g", "$f", "$t", "return (" + e + ");")(x.root, x.newData, x.data, x.auth, x.now, x.$g, x.$f, x.$t);
const WRITE = regole.prenotazioni.$data.$id[".write"];
const C = regole.config;
function configValida(c){
  let ok = valuta(C[".validate"], {newData: new Snap(c)});
  for(const [k, v] of Object.entries(c)){
    const r = C[k];
    if(!r) return false;
    if(k === "settimana") for(const [g, fsx] of Object.entries(v)){ ok = ok && valuta(r.$g[".validate"], {newData: new Snap(fsx), $g: g});
      for(const [fid, fx] of Object.entries(fsx)){ ok = ok && valuta(r.$g.$f[".validate"], {newData: new Snap(fx), $f: fid});
        for(const [kk, vv] of Object.entries(fx)) ok = ok && !!r.$g.$f[kk] && valuta(r.$g.$f[kk][".validate"], {newData: new Snap(vv)}); } }
    else if(k === "biliardi") for(const [t, b] of Object.entries(v)){ ok = ok && valuta(r.$t[".validate"], {newData: new Snap(b), $t: t});
        for(const [kk, vv] of Object.entries(b)) ok = ok && !!r.$t[kk] && valuta(r.$t[kk][".validate"], {newData: new Snap(vv)}); }
    else ok = ok && valuta(r[".validate"], {newData: new Snap(v)});
  }
  return ok;
}

/* ===== database finto ===== */
const DB = {soci: {admin1: {nome: "Anna Admin", stato: "attivo", ruolo: "admin", livello: "esperto", creato: 1}, socio2: {nome: "Bruno Bianchi", stato: "attivo", ruolo: "socio", livello: "intermedio", creato: 1}},
  privati: {admin1: {email: "regia@esempio.it"}}, prenotazioni: {}, slot: {}};
const get = p => p.split("/").filter(Boolean).reduce((v, k) => v == null ? null : v[k], DB) ?? null;
function set(p, val){
  const ks = p.split("/").filter(Boolean); let n = DB;
  ks.slice(0, -1).forEach(k => { if(n[k] == null || typeof n[k] !== "object") n[k] = {}; n = n[k]; });
  if(val === null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = val;
}
const ora = v => JSON.parse(JSON.stringify(v, (k, x) => x && x[".sv"] === "timestamp" ? Date.now() : x));
const rifiuti = [];
function patch(body, uid){
  body = ora(body);
  const prima = JSON.parse(JSON.stringify(DB));
  const gruppi = {};
  for(const [p, v] of Object.entries(body)){
    const m = p.match(/^prenotazioni\/([^/]+)\/([^/]+)(\/(.+))?$/);
    if(m){ const k = `prenotazioni/${m[1]}/${m[2]}`; gruppi[k] = gruppi[k] || {}; gruppi[k][m[4] || ""] = v; }
    if(p === "config" && !(prima.soci[uid] && prima.soci[uid].ruolo === "admin" && configValida(v))) return "config rifiutata";
    if(p.startsWith("slot/") && v !== null && get(p) !== null) return "casella già occupata " + p;
  }
  for(const [k, campi] of Object.entries(gruppi)){
    const vecchio = get(k);
    let nuovo = "" in campi ? campi[""] : JSON.parse(JSON.stringify(vecchio || {}));
    for(const [c, v] of Object.entries(campi)) if(c){ if(v === null) delete nuovo[c]; else nuovo[c] = v; }
    const ok = valuta(WRITE, {root: new Snap(prima), newData: new Snap(nuovo), data: new Snap(vecchio), auth: {uid, provider: "password"}, now: Date.now()});
    if(!ok) return "regole: rifiutata " + k + " " + JSON.stringify(nuovo);
  }
  for(const [p, v] of Object.entries(body)) set(p, v);
  return null;
}
function query(v, url){
  if(!v || typeof v !== "object") return v;
  let ks = Object.keys(v).sort();
  const sa = url.searchParams.get("startAt"), ll = url.searchParams.get("limitToLast");
  if(sa) ks = ks.filter(k => k >= JSON.parse(sa));
  if(ll) ks = ks.slice(-+ll);
  return Object.fromEntries(ks.map(k => [k, v[k]]));
}

(async () => {
  const browser = await chromium.launch({executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"});
  let errori = 0;
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, locale: "it-IT", timezoneId: "Europe/Rome"});
  await ctx.addInitScript(t => { const D = Date, scarto = t - D.now();
    class Finta extends D { constructor(...a){ if(a.length) super(...a); else super(D.now() + scarto); } static now(){ return D.now() + scarto; } }
    window.Date = Finta; }, Date.now());
  await ctx.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if(url.host === "prova.local"){
      const f = path.join(REPO, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
      if(!fs.existsSync(f)) return route.fulfill({status: 404, body: "no"});
      const ct = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json"}[path.extname(f)] || "application/octet-stream";
      return route.fulfill({status: 200, body: fs.readFileSync(f), headers: {"content-type": ct}});
    }
    if(url.host === "identitytoolkit.googleapis.com")
      return route.fulfill({json: {localId: "admin1", email: "regia@esempio.it", idToken: "finto", refreshToken: "finto", expiresIn: "3600"}});
    if(url.host.endsWith("firebasedatabase.app")){
      const p = url.pathname.replace(/\.json$/, "").replace(/^\//, "");
      if(req.method() === "PATCH"){
        const err = patch(JSON.parse(req.postData()), "admin1");
        if(err){ rifiuti.push(err); console.log("  ✗ scrittura rifiutata: " + err); return route.fulfill({status: 401, json: {error: "Permission denied"}}); }
        return route.fulfill({json: {}});
      }
      const v = query(get(p), url);
      if((req.headers()["accept"] || "").includes("text/event-stream"))
        return route.fulfill({status: 200, headers: {"content-type": "text/event-stream"}, body: `event: put\ndata: ${JSON.stringify({path: "/", data: v})}\n\n`});
      return route.fulfill({json: v});
    }
    if(url.host.includes("fonts.")) return route.fulfill({status: 200, body: ""});
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", e => { errori++; console.log("  ✗ errore JS: " + e.message); });
  page.on("console", m => { if(m.type() === "error" && !/401|EventSource|Failed to load/.test(m.text())) console.log("  console: " + m.text()); });
  const foto = async n => { await page.waitForTimeout(400); await page.screenshot({path: path.join(OUT, n + ".png"), fullPage: false}); };
  const passo = (ok, t) => { console.log((ok ? "OK   " : "ERR  ") + t); if(!ok) errori++; };

  await page.goto("http://prova.local/");
  await page.waitForSelector("#form-accedi");
  passo(await page.locator(".logo-circolo").first().getAttribute("src") === "img/pallino-prenota.svg", "senza configurazione: logo di Pallino");
  await foto("01-accesso-neutro");
  await page.fill("#form-accedi [name=email]", "regia@esempio.it");
  await page.fill("#form-accedi [name=pw]", "finta");
  await page.click("#form-accedi [type=submit]");
  await page.waitForSelector("#app:not([hidden])");
  passo(await page.isVisible("#avviso-config"), "avviso «configurazione non salvata» per l'admin");
  passo(await page.isVisible("#tab-imp-btn"), "scheda Impostazioni visibile all'admin");
  await foto("02-avviso-config");

  // impostazioni
  await page.click("#tab-imp-btn");
  await page.fill("#form-impostazioni [name=nome]", "Circolo Biliardo Aurora");
  await page.fill("#form-impostazioni [name=tavoli]", "5");
  // sabato (5): prima fascia "sempre"; domenica (6): togli tutte le fasce = chiuso
  await page.selectOption('.giorno-imp[data-g="5"] .fascia-imp[data-f="f0"] [data-c=apTipo]', "sempre");
  for(let i = 0; i < 2; i++) await page.click('.giorno-imp[data-g="6"] .fascia-imp [data-az=togli]');
  // lunedì (0): seconda fascia dalle 15
  await page.selectOption('.giorno-imp[data-g="0"] .fascia-imp[data-f="f1"] [data-c=da]', "900");
  await page.evaluate(() => { const c = document.querySelector("#form-impostazioni [name=colore]"); c.value = "#e0a526"; c.dispatchEvent(new Event("input", {bubbles: true})); });
  await foto("03-impostazioni");
  await page.screenshot({path: path.join(OUT, "03b-impostazioni-intera.png"), fullPage: true});
  await page.click("#form-impostazioni [type=submit]");
  await page.waitForTimeout(800);
  passo(!!DB.config && DB.config.tavoli === 5 && !DB.config.settimana[6] && DB.config.settimana[5].f0.apTipo === "sempre", "configurazione salvata (5 biliardi, domenica chiusa, sabato sempre)");
  passo((await page.textContent("#nome-circolo-testata")) === "Circolo Biliardo Aurora", "nome del circolo in testata");
  passo(!(await page.isVisible("#avviso-config")), "avviso sparito dopo il salvataggio");
  // prova di una configurazione sbagliata
  await page.selectOption('.giorno-imp[data-g="1"] .fascia-imp[data-f="f0"] [data-c=al]', "900");
  await page.click("#form-impostazioni [type=submit]");
  await page.waitForTimeout(300);
  passo(/sovrappongono/.test(await page.textContent("#toast")), "fasce sovrapposte rifiutate: «" + (await page.textContent("#toast")) + "»");
  await page.click("#imp-annulla");

  // prenotazione
  await page.click("nav button[data-tab=tab-oggi]");
  const giorniBtn = await page.$$eval("#scegli-giorno button", bs => bs.map(b => b.dataset.giorno + (b.classList.contains("chiuso") ? " chiuso" : "")));
  console.log("     giorni mostrati: " + giorniBtn.join(", "));
  passo(giorniBtn.length === 8, "8 giorni mostrati (oggi + 7 per il sabato «sempre»)");
  await foto("04-prenota-oggi");
  // domani lunedì 14: fascia 15–22 dalle 9 dello stesso giorno → non ancora prenotabile; mattino dalle 21 di oggi
  await page.click("#scegli-giorno button:nth-child(2)");
  passo(/dalle 15:00/.test(await page.textContent("#regole-giorno")), "lunedì: fascia del pomeriggio dalle 15 (" + (await page.textContent("#regole-giorno")).replace(/\s+/g, " ").slice(0, 140) + "…)");
  passo((await page.$$("#griglia .intest")).length === 6, "5 colonne di biliardi + intestazione");
  await foto("05-prenota-domani");
  // sabato 19: «sempre» per la fascia del mattino → prenotabile già oggi
  const sab = giorniBtn.findIndex(g => g.startsWith("2026-12-19"));
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  const libere = await page.$$("#griglia .cella.libera");
  passo(libere.length > 0, `sabato: ${libere.length} caselle già prenotabili (fascia «sempre»)`);
  await page.click('#griglia .cella.libera[data-t="2"][data-m="600"]');
  await page.waitForSelector("#barra-sel:not([hidden])");
  await foto("06-selezione");
  await page.click("#sel-avanti");
  await page.check('#form-prenota [name=modo][value=solo]');
  await page.click('#form-prenota [type=submit]');
  await page.waitForTimeout(800);
  const pren = Object.values(DB.prenotazioni["2026-12-19"] || {})[0];
  passo(!!pren && pren.g === 5 && pren.f === "f0", "prenotazione sabato 10:00 accettata dalle regole (g=5, f=f0)");
  // sposta di mezz'ora dopo
  await page.click(".pren.mia");
  await page.click('[data-az=modifica]');
  await page.click('[data-sel=dopo]');
  await page.click("#sel-avanti");
  await page.waitForTimeout(800);
  passo(Object.values(DB.prenotazioni["2026-12-19"])[0].min === 630, "spostamento alle 10:30 accettato dalle regole");
  await foto("07-prenotata");
  // domenica 20 chiusa
  const dom = giorniBtn.findIndex(g => g.startsWith("2026-12-20"));
  await page.click(`#scegli-giorno button:nth-child(${dom + 1})`);
  passo(await page.isVisible("#chiuso"), "domenica: «il circolo è chiuso»");
  // logo caricato
  await page.click("#tab-imp-btn");
  await page.setInputFiles("#imp-logo-file", path.join(REPO, "img/icona-512.png"));
  await page.waitForTimeout(800);
  passo(typeof DB.logo === "string" && DB.logo.startsWith("data:image/") && DB.logo.length < 300000, `logo salvato (${DB.logo ? Math.round(DB.logo.length / 1024) : 0} kB)`);
  passo((await page.locator(".testata .logo-circolo").getAttribute("src")).startsWith("data:image/"), "logo del circolo in testata");
  // specialità e pagine: 9 biliardi, i primi 7 a birilli (due pagine), 8 e 9 da pool con un nome
  await page.click("#tab-imp-btn");
  await page.fill("#form-impostazioni [name=tavoli]", "9");
  await page.dispatchEvent("#form-impostazioni [name=tavoli]", "input");
  for(const t of [8, 9]){
    await page.selectOption(`.biliardo-imp[data-t="${t}"] [data-b=sp]`, "pool");
    await page.fill(`.biliardo-imp[data-t="${t}"] [data-b=nome]`, "Pool " + (t - 7));
  }
  await foto("08a-impostazioni-biliardi");
  await page.click("#form-impostazioni [type=submit]");
  await page.waitForTimeout(800);
  passo(DB.config.tavoli === 9 && DB.config.biliardi.t8.sp === "pool" && DB.config.biliardi.t9.nome === "Pool 2" && !DB.config.biliardi.t1.nome,
    "biliardi salvati con specialità e nome (accettati dalle regole)");
  await page.click("nav button[data-tab=tab-oggi]");
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  const schede = await page.$$eval("#scegli-tavoli button", bs => bs.map(b => b.textContent.trim()));
  passo(schede.join("|") === "Birilli 1–6|Birilli 7|Pool", "schede: " + schede.join(" | "));
  passo((await page.$$("#griglia .intest")).length === 7, "prima pagina: 6 biliardi");
  await page.click('#scegli-tavoli button[data-gruppo="pool-0"]');
  const intest = await page.$$eval("#griglia .intest", xs => xs.map(x => x.textContent).filter(Boolean));
  passo(intest.join("|") === "Pool 1|Pool 2", "scheda Pool: " + intest.join(", "));
  await foto("08b-scheda-pool");
  // chi è libero alle 10:30 di sabato (Biliardo 2 è occupato dalle 10:30 alle 12:30 dalla prenotazione di prima)
  await page.click("#apri-liberi");
  await page.selectOption("#liberi-ora", "630");
  const liberi = await page.$$eval("#liberi-elenco button", bs => bs.map(b => b.textContent.replace(/\s+/g, " ").trim()));
  passo(liberi.length === 8 && !liberi.some(x => x.startsWith("Biliardo 2 ")), `liberi alle 10:30: ${liberi.length} (${liberi[0]})`);
  passo(/Pool 1 libero fino alle 24:00/.test(liberi.join("|")), "con il nome e fino a quando");
  await foto("08c-liberi");
  await page.click('#liberi-elenco button[data-t="8"]');
  await page.waitForTimeout(300);
  passo(await page.isVisible("#griglia .selezione") && /Pool 1 · 10:30/.test(await page.textContent("#sel-titolo")), "dal riquadro alla selezione: " + await page.textContent("#sel-titolo"));
  await page.click('[data-sel=annulla]');
  // desktop
  await page.setViewportSize({width: 1280, height: 860});
  await page.click("nav button[data-tab=tab-oggi]");
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await foto("08-desktop-sabato");
  await page.click("#tab-imp-btn");
  await foto("09-desktop-impostazioni");
  // statistiche non si rompono
  await page.click("nav button[data-tab=tab-stat]");
  await page.waitForTimeout(800);
  passo(/disponibili/.test(await page.textContent("#tiles")), "statistiche: " + (await page.textContent("#tiles .tile")).replace(/\s+/g, " "));
  // manuale e privacy con nome e colore del circolo
  await page.goto("http://prova.local/privacy.html");
  await page.waitForTimeout(600);
  passo(/Circolo Biliardo Aurora/.test(await page.textContent("main")), "informativa: titolare con il nome del circolo");
  await page.goto("http://prova.local/manuale.html#impostazioni");
  await page.waitForTimeout(600);
  await foto("10-manuale-impostazioni");
  console.log(errori ? `\n${errori} PROBLEMI` : "\nTUTTO OK");
  await browser.close();
  process.exit(errori ? 1 : 0);
})();
