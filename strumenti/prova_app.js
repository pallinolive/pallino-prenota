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
  constructor(v, padre){ this.v = v === undefined ? null : v; this.padre = padre || null; }
  child(p){ let s = this; for(const k of String(p).split("/").filter(Boolean)) s = new Snap(s.v && typeof s.v === "object" ? s.v[k] : undefined, s); return s; }
  parent(){ return this.padre || new Snap(null); }
  val(){ return this.v === undefined ? null : this.v; } exists(){ return this.v != null; }
  hasChildren(ks){ return this.exists() && ks.every(k => this.v[k] != null); }
  isNumber(){ return typeof this.v === "number"; } isString(){ return typeof this.v === "string"; } isBoolean(){ return typeof this.v === "boolean"; }
}
const valuta = (e, x) => !!Function("root", "newData", "data", "auth", "now", "$g", "$f", "$t", "$data", "$id", "return (" + e + ");")(x.root, x.newData, x.data, x.auth, x.now, x.$g, x.$f, x.$t, x.$data, x.$id);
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
    else if(k === "annulla"){ ok = ok && valuta(r[".validate"], {newData: new Snap(v)});
        for(const [kk, vv] of Object.entries(v)) ok = ok && !!r[kk] && valuta(r[kk][".validate"], {newData: new Snap(vv)}); }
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
/* come il vero Firebase: un solo "now" per tutta la scrittura (segnaposto timestamp e regole), altrimenti un millisecondo di differenza fa fallire «== now» */
let ADESSO = 0;
const ora = v => JSON.parse(JSON.stringify(v, (k, x) => x && x[".sv"] === "timestamp" ? ADESSO : x));
const rifiuti = [];
/* chi è collegato nel Firebase finto: l'amministratore (accesso con email) o un ospite anonimo */
let AUTH = {uid: "admin1", provider: "password"};
function patch(body, uid){
  uid = AUTH.uid;
  ADESSO = Date.now();
  body = ora(body);
  const prima = JSON.parse(JSON.stringify(DB));
  const gruppi = {};
  for(const [p, v] of Object.entries(body)){
    const m = p.match(/^prenotazioni\/([^/]+)\/([^/]+)(\/(.+))?$/);
    if(m){ const k = `prenotazioni/${m[1]}/${m[2]}`; gruppi[k] = gruppi[k] || {}; gruppi[k][m[4] || ""] = v; }
    if(p === "config" && !(prima.soci[uid] && prima.soci[uid].ruolo === "admin" && configValida(v))) return "config rifiutata";
    if(p.startsWith("slot/") && v !== null && get(p) !== null) return "casella già occupata " + p;
  }
  for(const [p, v] of Object.entries(body)) if(p.startsWith("chiusure/")){
    const r = regole.chiusure.$data, $data = p.split("/")[1];
    if(!valuta(r[".write"], {root: new Snap(prima), auth: AUTH})) return "regole: chiusura rifiutata " + p;
    if(v !== null && !(valuta(r[".validate"], {newData: new Snap(v), $data}) && Object.entries(v).every(([k, x]) => r[k] && valuta(r[k][".validate"], {newData: new Snap(x)})))) return "regole: chiusura non valida " + p;
  }
  /* stato dopo la scrittura (per le regole che guardano altri nodi con newData.parent()) */
  const dopo = JSON.parse(JSON.stringify(prima));
  const metti = (o, p, val) => { const ks = p.split("/").filter(Boolean); let n = o; ks.slice(0, -1).forEach(k => { if(n[k] == null || typeof n[k] !== "object") n[k] = {}; n = n[k]; }); if(val === null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = val; };
  for(const [p, v] of Object.entries(body)) metti(dopo, p, v);
  for(const p of Object.keys(body)){
    const m = p.match(/^contatti\/([^/]+)\/([^/]+)$/);
    if(m && body[p] !== null){
      const r = regole.contatti.$data.$id, nd = new Snap(dopo).child(p);
      if(!(valuta(r[".write"], {root: new Snap(prima), newData: nd, data: new Snap(get(p)), auth: AUTH, $data: m[1], $id: m[2]}) && valuta(r.tel[".validate"], {newData: nd.child("tel")})))
        return "regole: telefono rifiutato " + p;
    }
  }
  for(const [k, campi] of Object.entries(gruppi)){
    const vecchio = get(k);
    let nuovo = "" in campi ? campi[""] : JSON.parse(JSON.stringify(vecchio || {}));
    for(const [c, v] of Object.entries(campi)) if(c){ if(v === null) delete nuovo[c]; else nuovo[c] = v; }
    metti(dopo, k, nuovo);
    const [, $data, $id] = k.split("/");
    const ok = valuta(WRITE, {root: new Snap(prima), newData: new Snap(dopo).child(k), data: new Snap(vecchio), auth: AUTH, now: ADESSO, $data, $id});
    if(!ok) return "regole: rifiutata " + k + " " + JSON.stringify(nuovo);
  }
  for(const [p, v] of Object.entries(body)) set(p, v);
  return null;
}
function query(v, url){
  if(!v || typeof v !== "object") return v;
  let ks = Object.keys(v).sort();
  const sa = url.searchParams.get("startAt"), ea = url.searchParams.get("endAt"), ll = url.searchParams.get("limitToLast");
  if(sa) ks = ks.filter(k => k >= JSON.parse(sa));
  if(ea) ks = ks.filter(k => k <= JSON.parse(ea));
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
      let p = decodeURIComponent(url.pathname); if(p.endsWith("/")) p += "index.html";
      const f = path.join(REPO, p);
      if(!fs.existsSync(f)) return route.fulfill({status: 404, body: "no"});
      const ct = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json"}[path.extname(f)] || "application/octet-stream";
      return route.fulfill({status: 200, body: fs.readFileSync(f), headers: {"content-type": ct}});
    }
    if(url.host === "identitytoolkit.googleapis.com"){
      const corpo = JSON.parse(req.postData() || "{}");
      if(url.pathname.endsWith(":signUp") && !corpo.email){ AUTH = {uid: "anon1", provider: "anonymous"}; return route.fulfill({json: {localId: "anon1", idToken: "finto", refreshToken: "finto", expiresIn: "3600"}}); }
      AUTH = {uid: "admin1", provider: "password"};
      return route.fulfill({json: {localId: "admin1", email: "regia@esempio.it", idToken: "finto", refreshToken: "finto", expiresIn: "3600"}});
    }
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
  page.setDefaultTimeout(8000);   /* se qualcosa non compare la prova si ferma subito */
  page.on("pageerror", e => { errori++; console.log("  ✗ errore JS: " + e.message); });
  page.on("console", m => { if(m.type() === "error" && !/401|EventSource|Failed to load/.test(m.text())) console.log("  console: " + m.text()); });
  const foto = async n => { await page.waitForTimeout(400); await page.screenshot({path: path.join(OUT, n + ".png"), fullPage: false}); };
  const passo = (ok, t) => { console.log((ok ? "OK   " : "ERR  ") + t); if(!ok) errori++; };

  await page.goto("http://prova.local/pallino/");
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
  // schermata pulita: niente orari sopra la griglia, legenda sotto, suggerimento finché non si prenota
  passo(!(await page.$("#regole-giorno")), "orari non più sopra la griglia");
  passo(!(await page.isVisible("#scelta-tavoli")), "un solo tipo di biliardo: nessuna scheda Birilli/Pool");
  passo(await page.evaluate(() => document.querySelector(".legenda").getBoundingClientRect().top >= document.querySelector("#griglia").getBoundingClientRect().bottom), "telefono: legenda sotto la griglia");
  passo(await page.isVisible("#avviso-tocca"), "suggerimento «Tocca uno spazio verde» visibile la prima volta");
  // orari e regole nella finestra «i»
  await page.click("#apri-info");
  const info = (await page.textContent("#info-corpo")).replace(/\s+/g, " ");
  passo(/15:00–22:00/.test(info) && /Domenica/.test(info), "finestra «i»: orari della settimana (" + info.slice(0, 140) + "…)");
  await foto("05a-info-orari");
  await page.click("#info-chiudi");
  passo((await page.$$("#griglia .intest")).length === 6, "5 colonne di biliardi + intestazione");
  await foto("05-prenota-domani");
  // sabato 19: «sempre» per la fascia del mattino → prenotabile già oggi
  const sab = giorniBtn.findIndex(g => g.startsWith("2026-12-19"));
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  const libere = await page.$$("#griglia .cella.libera");
  passo(libere.length > 0, `sabato: ${libere.length} caselle già prenotabili (fascia «sempre»)`);
  await page.click('#griglia .cella.libera[data-t="2"][data-m="600"]');
  await page.waitForSelector("#barra-sel:not([hidden])");
  passo(!(await page.isVisible("#avviso-tocca")), "il suggerimento sparisce al primo tocco su uno spazio verde");
  passo(await page.evaluate(() => localStorage.getItem(KEY + "suggerimento_visto")) === "1", "…e non torna più (ricordato nel browser)");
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
  passo(!(await page.isVisible("#apri-liberi")), "telefono: niente «Liberi alle…»");
  passo(await page.isVisible("#occupa-adesso"), "telefono: al gestore resta «Occupa adesso»");
  await page.setViewportSize({width: 1280, height: 860});   // «Liberi alle…» c'è solo sul PC
  await page.click("#apri-liberi");
  await page.selectOption("#liberi-ora", "630");
  const liberi = await page.$$eval("#liberi-elenco button", bs => bs.map(b => b.textContent.replace(/\s+/g, " ").trim()));
  passo(liberi.length === 8 && !liberi.some(x => x.startsWith("Biliardo 2 ")), `liberi alle 10:30: ${liberi.length} (${liberi[0]})`);
  passo(/Pool 1 libero fino alle 24:00/.test(liberi.join("|")), "con il nome e fino a quando");
  await foto("08c-liberi");
  await page.click('#liberi-elenco button[data-t="8"]');
  await page.setViewportSize({width: 390, height: 844});
  await page.waitForTimeout(300);
  passo(await page.isVisible("#griglia .selezione") && /Pool 1 · 10:30/.test(await page.textContent("#sel-titolo")), "dal riquadro alla selezione: " + await page.textContent("#sel-titolo"));
  await page.click('[data-sel=annulla]');
  // chi prenota: locale aperto, conferma subito; prenotazione del gestore per un cliente
  await page.click("#tab-imp-btn");
  await page.check('#form-impostazioni [name=modoLocale][value=aperto]');
  await page.selectOption('#form-impostazioni [name=conferma]', "subito");
  await page.click("#form-impostazioni [type=submit]");
  await page.waitForTimeout(800);
  passo(DB.config.modo === "aperto" && DB.config.conferma === "subito", "locale aperto, conferma subito (accettati dalle regole)");
  passo((await page.textContent("#tab-soci-btn")).includes("Admin") && (await page.textContent("#tab-soci h2[data-p=Soci]")) === "Clienti", "parole per il locale: «Clienti»");
  await page.click("nav button[data-tab=tab-oggi]");
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click('#scegli-tavoli button[data-gruppo="birilli-0"]');
  await page.click('#griglia .cella.libera[data-t="3"][data-m="600"]');
  await page.click("#sel-avanti");
  passo(await page.isVisible('#form-prenota [data-solo-admin]'), "l'amministratore vede «Per un cliente»");
  await page.check('#form-prenota [name=modo][value=cliente]');
  await page.fill("#form-prenota [name=nomeCliente]", "carlo bianchi");
  await page.fill("#form-prenota [name=telCliente]", "333 1234567");
  await foto("08d-per-cliente");
  await page.click('#form-prenota [type=submit]');
  await page.waitForTimeout(800);
  const perConto = Object.entries(DB.prenotazioni["2026-12-19"]).find(([, x]) => x.perConto);
  passo(!!perConto && perConto[1].titolareNome === "Carlo Bianchi" && DB.contatti["2026-12-19"][perConto[0]].tel === "333 1234567", "prenotazione dal banco per Carlo Bianchi, con telefono");
  await page.click(`#griglia .pren[data-id="${perConto[0]}"]`);
  await page.waitForTimeout(500);
  passo(/Telefono: 333 1234567/.test(await page.textContent("#dettaglio")) && /dal banco/.test(await page.textContent("#dettaglio")), "il dettaglio mostra il telefono all'amministratore");
  await page.click('[data-az=chiudi]');
  // cliente senza registrazione
  await page.click("#utente"); await page.click("[data-voce=esci]");
  await page.waitForSelector("#accesso:not([hidden])");
  passo((await page.textContent("#entra-ospite")) === "Prenota senza registrarti", "accesso: «Prenota senza registrarti»");
  await foto("08e-accesso-aperto");
  await page.click("#entra-ospite");
  await page.waitForSelector("#app:not([hidden])");
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click('#scegli-tavoli button[data-gruppo="birilli-0"]');
  await page.click('#griglia .cella.libera[data-t="4"][data-m="630"]');
  await page.click("#sel-avanti");
  await page.fill("#form-prenota [name=nomeOspite]", "Luigi Verdi");
  await page.check("#form-prenota [name=solo]");
  await page.click('#form-prenota [type=submit]');
  await page.waitForTimeout(400);
  passo(/telefono/.test(await page.textContent("#toast")), "senza telefono: " + await page.textContent("#toast"));
  await page.fill("#form-prenota [name=telOspite]", "+39 051 123456");
  await foto("08f-ospite-telefono");
  await page.click('#form-prenota [type=submit]');
  await page.waitForTimeout(800);
  const os = Object.entries(DB.prenotazioni["2026-12-19"]).find(([, x]) => x.titolareNome === "Luigi Verdi");
  passo(!!os && os[1].stato === "confermata" && DB.contatti["2026-12-19"][os[0]].tel === "+39 051 123456", "cliente senza registrazione: confermata subito, telefono a parte");
  // un giocatore non può essere su due biliardi alla stessa ora (anche scritto a mano)
  await page.click('#griglia .cella.libera[data-t="5"][data-m="630"]');
  await page.click("#sel-avanti");
  await page.fill("#form-prenota [name=nomeOspite]", "luigi verdi");
  await page.fill("#form-prenota [name=telOspite]", "+39 051 123456");
  await page.check("#form-prenota [name=solo]");
  await page.click('#form-prenota [type=submit]');
  await page.waitForTimeout(400);
  passo(/Luigi Verdi ha già una partita/.test(await page.textContent("#toast")), "stesso giocatore su due biliardi: " + await page.textContent("#toast"));
  await page.click("#prenota-annulla");
  await page.waitForTimeout(200);
  if(await page.isVisible("#barra-sel")) await page.click('[data-sel=annulla]');
  // regole per annullare: fuori tempo si chiede al gestore
  DB.config.annulla = {entro: 15, prima: 10080};
  DB.prenotazioni["2026-12-19"][os[0]].creata = Date.now() - 3600000;
  await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(600);
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click('#scegli-tavoli button[data-gruppo="birilli-0"]');
  await page.click(`#griglia .pren[data-id="${os[0]}"]`);
  await page.waitForTimeout(300);
  const az = await page.$$eval("#dettaglio-azioni button", bs => bs.map(b => b.dataset.az));
  passo(az.includes("chiedi") && !az.includes("annulla") && !az.includes("modifica"), "fuori tempo: solo «Chiedi di annullarla» (" + az.join(", ") + ")");
  await foto("08h-chiedi-annullo");
  await page.click("[data-az=chiedi]");
  await page.click("#chiedi-si");
  await page.waitForTimeout(700);
  passo(DB.prenotazioni["2026-12-19"][os[0]].richiestaAnnullo > 0 && DB.prenotazioni["2026-12-19"][os[0]].stato === "confermata", "richiesta di annullamento inviata, il biliardo resta occupato");
  // solo dal banco: il cliente vede, non prenota
  DB.config.modo = "banco";
  await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(600);
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click('#griglia .cella.libera');
  passo(/banco/.test(await page.textContent("#toast")) && !(await page.isVisible("#barra-sel")), "solo dal banco: il cliente non può prenotare");
  await foto("08g-solo-banco");
  // si torna amministratore
  DB.config.modo = "soci";
  await page.click("#utente"); await page.click("[data-voce=accedi]");
  await page.waitForSelector("#accesso:not([hidden])");
  await page.fill("#form-accedi [name=email]", "regia@esempio.it");
  await page.fill("#form-accedi [name=pw]", "finta");
  await page.click("#form-accedi [type=submit]");
  await page.waitForSelector("#app:not([hidden])");
  await page.click("#tab-soci-btn"); await page.waitForTimeout(500);
  passo((await page.$$("#richieste-annullo li.scheda")).length === 1, "l'amministratore vede la richiesta di annullamento");
  await page.click("#richieste-annullo [data-pren]"); await page.waitForTimeout(300);
  await foto("08i-richiesta-admin");
  await page.click("[data-az=annulla]"); await page.click("#chiedi-si"); await page.waitForTimeout(700);
  passo(DB.prenotazioni["2026-12-19"][os[0]].stato === "annullata", "il gestore annulla: biliardo libero");
  delete DB.config.annulla;
  await page.click("nav button[data-tab=tab-oggi]");
  // banco: occupa adesso (domenica aperta solo per questa prova), libera adesso
  DB.config.settimana[6] = {f0: {da: 540, al: 1350, fine: 1440, apTipo: "sempre"}};
  await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(600);
  passo(await page.isVisible("#occupa-adesso"), "l'amministratore vede «Occupa adesso»");
  await page.click("#occupa-adesso");
  await page.fill("#occupa-nome", "mario neri");
  await foto("08j-occupa-adesso");
  const primo = await page.$eval("#occupa-elenco button[data-t]", b => +b.dataset.t);
  await page.click("#occupa-elenco button[data-t]");
  await page.waitForTimeout(700);
  const sala = Object.entries(DB.prenotazioni["2026-12-13"] || {}).find(([, x]) => x.inSala);
  passo(!!sala && sala[1].min === 600 && sala[1].durata === 60 && sala[1].titolareNome === "Mario Neri" && sala[1].tavolo === primo && DB.slot["2026-12-13"][primo]["1000"] === sala[0],
    "occupato adesso: biliardo " + primo + " dalle 10:00 per un'ora, a nome Mario Neri");
  passo(!!DB.rubrica && Object.values(DB.rubrica).some(c => c.nome === "Mario Neri"), "Mario Neri in rubrica");
  await page.click(`#griglia .pren[data-id="${sala[0]}"]`); await page.waitForTimeout(300);
  await page.click("[data-az=libera]"); await page.waitForTimeout(700);
  passo(DB.prenotazioni["2026-12-13"][sala[0]].durata === 30 && !DB.slot["2026-12-13"][primo]["1030"], "libera adesso: la partita finisce alle 10:30, il biliardo torna libero");
  delete DB.config.settimana[6];
  // rubrica: il telefono si compila da solo
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click('#scegli-tavoli button[data-gruppo="birilli-0"]');
  await page.click('#griglia .cella.libera[data-t="1"][data-m="540"]');
  await page.click("#sel-avanti");
  await page.check('#form-prenota [name=modo][value=cliente]');
  await page.fill("#form-prenota [name=nomeCliente]", "Carlo Bianchi");
  await page.dispatchEvent("#form-prenota [name=nomeCliente]", "input");
  passo((await page.inputValue("#form-prenota [name=telCliente]")) === "333 1234567", "rubrica: scrivendo Carlo Bianchi compare il suo telefono");
  await page.click("#prenota-annulla");
  if(await page.isVisible("#barra-sel")) await page.click('[data-sel=annulla]');
  // banco: elenco del giorno e ricerca
  await page.click("#tab-soci-btn"); await page.waitForTimeout(400);
  await page.fill("#banco-cerca", "carlo");
  await page.waitForTimeout(200);
  const trovate = await page.$$eval("#banco-elenco li.scheda", ls => ls.map(l => l.textContent.replace(/\s+/g, " ").trim()));
  passo(trovate.length === 1 && /Carlo Bianchi/.test(trovate[0]) && /333 1234567/.test(trovate[0]), "ricerca «carlo»: " + (trovate[0] || "niente"));
  await page.fill("#banco-cerca", "1234567");
  passo((await page.$$("#banco-elenco li.scheda")).length === 1, "ricerca per telefono");
  await page.fill("#banco-cerca", "");
  await page.selectOption("#banco-giorno", "2026-12-19");
  passo((await page.$$("#banco-elenco li.scheda")).length >= 2, "elenco di sabato: " + (await page.$$("#banco-elenco li.scheda")).length + " prenotazioni");
  await foto("08k-banco");
  // statistiche: solo il gestore, poi anche il pubblico
  passo(await page.isVisible("#tab-stat-btn"), "statistiche visibili all'amministratore");
  await page.click("#tab-imp-btn");
  await page.selectOption("#form-impostazioni [name=statistiche]", "pubblico");
  await page.click("#form-impostazioni [type=submit]");
  await page.waitForTimeout(1500);
  passo(DB.config.statistiche === "pubblico" && DB.pubblico && DB.pubblico.stat && Object.keys(DB.pubblico.stat).length >= 1 && !/Carlo|Bianchi|Verdi/.test(JSON.stringify(DB.pubblico)),
    "statistiche pubbliche: riassunto senza nomi (" + Object.keys((DB.pubblico || {}).stat || {}).join(", ") + ")");
  await page.click("#utente"); await page.click("[data-voce=esci]");
  await page.waitForSelector("#accesso:not([hidden])");
  await page.click("#entra-ospite"); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(500);
  passo(await page.isVisible("#tab-stat-btn"), "l'ospite vede le Statistiche");
  passo(!(await page.isVisible(".barra-griglia")), "telefono, ospite: nessuna riga di comandi sopra la griglia");
  await page.click("#tab-stat-btn"); await page.waitForTimeout(1200);
  const tile = await page.$eval("#tiles .tile .tile-valore", e => e.textContent);
  passo(parseFloat(tile.replace(",", ".")) > 0 && !(await page.isVisible("#vista")), "ospite: statistiche dal riassunto (" + tile + " ore), senza «Le mie»");
  await foto("08l-stat-ospite");
  DB.config.statistiche = "gestore";
  await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(600);
  passo(!(await page.isVisible("#tab-stat-btn")), "statistiche solo al gestore: l'ospite non le vede");
  await page.click("#utente"); await page.click("[data-voce=accedi]");
  await page.waitForSelector("#accesso:not([hidden])");
  await page.fill("#form-accedi [name=email]", "regia@esempio.it");
  await page.fill("#form-accedi [name=pw]", "finta");
  await page.click("#form-accedi [type=submit]");
  await page.waitForSelector("#app:not([hidden])");
  // «Chiudi»: il gestore chiude un giorno (o alcune ore), le prenotazioni si annullano, poi riapre
  const G = "2026-12-19", attive = () => Object.values(DB.prenotazioni[G]).filter(p => ["aperta", "confermata", "da_confermare"].includes(p.stato));
  /* una prenotazione di un ospite, per vedere poi il suo avviso */
  const oraG = ORA_PROVA - 600 * 60000 + 6 * 86400000, modello = Object.values(DB.prenotazioni[G])[0];
  const finta = (id, tavolo, min, extra) => { DB.prenotazioni[G][id] = {...modello, tavolo, min, durata: 60, inizio: oraG + min * 60000, fine: oraG + (min + 60) * 60000, stato: "confermata", ...extra};
    ["avversario", "avversarioNome", "scade", "nota", "livello", "richiestaAnnullo", "perConto", "chiusura"].forEach(k => { if(!(k in extra)) delete DB.prenotazioni[G][id][k]; });
    DB.slot[G] = DB.slot[G] || {}; DB.slot[G][tavolo] = DB.slot[G][tavolo] || {};
    [min, min + 30].forEach(m => DB.slot[G][tavolo][String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0")] = id); };
  finta("osp1", 6, 660, {titolare: "anon1", titolareNome: "Luigi Verdi", daOspite: true});
  finta("bru1", 5, 690, {titolare: "socio2", titolareNome: "Bruno Bianchi"});
  finta("dopo1", 5, 780, {titolare: "socio2", titolareNome: "Bruno Bianchi"});   /* fuori dalla chiusura: resta */
  DB.privati.socio2 = {email: "bruno@esempio.it"};
  await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(600);
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click('#scegli-tavoli button[data-gruppo="birilli-0"]');
  const prima = attive().length;
  passo(await page.isVisible("#chiudi-sala"), "il gestore vede «Chiudi»");
  await page.click("#chiudi-sala");
  passo((await page.inputValue("#form-chiudi [name=giorno]")) === G, "la finestra propone il giorno mostrato");
  await page.selectOption("#form-chiudi [name=da]", "660");
  await page.selectOption("#form-chiudi [name=a]", "780");
  passo(await page.isChecked('#form-chiudi [value=ore]'), "scegliendo le ore si seleziona «Solo dalle»");
  await page.fill("#form-chiudi [name=motivo]", "Gara sociale <b>");
  await foto("08m-chiudi");
  await page.click("#chiudi-si"); await page.waitForTimeout(500);
  passo(!DB.chiusure && attive().length === prima, "prima della conferma non cambia niente");
  const el = (await page.textContent("#chiudi-elenco")).replace(/\s+/g, " ");
  passo(/Luigi Verdi/.test(el) && /Bruno Bianchi · bruno@esempio.it/.test(el), "elenco da annullare con i recapiti: " + el);
  await foto("08n-chiudi-conferma");
  /* intanto ne arriva un'altra: l'elenco si ripresenta */
  finta("nuo1", 4, 660, {titolare: "socio2", titolareNome: "Bruno Bianchi"});
  await page.click("#chiudi-si"); await page.waitForTimeout(500);
  passo(!DB.chiusure && (await page.$$("#chiudi-elenco li")).length === 5, "prenotazione arrivata nel frattempo: si chiede di nuovo");
  await page.click("#chiudi-si"); await page.waitForTimeout(700);
  passo(DB.chiusure && DB.chiusure[G].da === 660 && DB.chiusure[G].a === 780, "chiuso dalle 11 alle 13");
  passo(["osp1", "bru1", "nuo1"].every(i => DB.prenotazioni[G][i].stato === "annullata" && DB.prenotazioni[G][i].chiusura) && DB.prenotazioni[G].dopo1.stato === "confermata" && attive().length === prima - 4, "annullate solo quelle in quelle ore");
  passo(!DB.slot[G][6]["1100"] && !DB.slot[G][5]["1130"], "caselle liberate");
  const ch = await page.$$eval("#griglia .chiusura", bs => bs.map(b => b.textContent));
  passo(ch.length === 6 && ch.every(t => t === "ChiusoGara sociale <b>"), "«Chiuso» con il motivo su tutti i biliardi: " + ch.length);
  passo(!(await page.$('#griglia .cella.libera[data-m="660"], #griglia .cella.libera[data-m="750"]')) && !!(await page.$('#griglia .cella.libera[data-m="630"]')), "le ore chiuse non si prenotano, le altre sì");
  await page.click('#griglia .cella.libera[data-t="1"][data-m="600"]');
  passo(/10:00–11:00/.test(await page.textContent("#sel-titolo")), "la proposta si ferma alla chiusura: " + await page.textContent("#sel-titolo"));
  await page.click('[data-sel=piu]'); await page.waitForTimeout(100);
  passo(/Chiuso: Gara sociale/.test(await page.textContent("#toast")), "allungando dentro la chiusura: " + await page.textContent("#toast"));
  await page.click('[data-sel=annulla]');
  await page.$eval("#griglia .chiusura", x => x.scrollIntoView({block: "center"}));
  await foto("08o-chiuso-ore");
  /* tutto il giorno, al posto della chiusura di prima */
  await page.click("#chiudi-sala");
  await page.fill("#form-chiudi [name=motivo]", "Ferie");
  await page.fill("#form-chiudi [name=fino]", "2026-12-21");
  await foto("08p-chiudi-periodo");
  await page.click("#chiudi-si"); await page.waitForTimeout(500);
  passo(/Sostituisce la chiusura/.test(await page.textContent("#chiudi-sostituite")), "avvisa che sostituisce la chiusura di prima");
  await page.click("#chiudi-si"); await page.waitForTimeout(700);
  passo(Object.keys(DB.chiusure).length === 3 && DB.chiusure["2026-12-21"].a === 1440 && attive().length === 0, "tre giorni chiusi, nessuna prenotazione rimasta");
  passo(!(await page.$("#griglia .cella.libera")) && await page.$eval(`#scegli-giorno button:nth-child(${sab + 1})`, b => b.classList.contains("chiuso")), "giorno intero chiuso, anche nell'elenco dei giorni");
  passo(!(await page.isVisible("#avviso-annullate")), "chi ha chiuso non riceve l'avviso per le sue");
  passo(await page.$eval("#griglia .chiusura", b => b.querySelector("span").getBoundingClientRect().top - b.getBoundingClientRect().top < 20), "la scritta «Chiuso» sta in cima al riquadro");
  await page.evaluate(() => scrollTo(0, 0));
  await foto("08q-chiuso-giorno");
  /* chi aveva prenotato trova l'avviso; l'ospite non può chiudere né riaprire */
  await page.click("#utente"); await page.click("[data-voce=esci]");
  await page.waitForSelector("#accesso:not([hidden])");
  await page.evaluate(g => localStorage.setItem("pprenota_pallino_mie", JSON.stringify([{data: g, id: "osp1"}])), G);
  await page.click("#entra-ospite"); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(700);
  passo(!(await page.isVisible("#chiudi-sala")), "l'ospite non vede «Chiudi»");
  passo(/11:00 è stata annullata.*Chiuso: Ferie/.test(await page.textContent("#avviso-annullate-testo")) && await page.isVisible("#avviso-annullate"), "avviso all'ospite: " + await page.textContent("#avviso-annullate-testo"));
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await foto("08r-avviso-ospite");
  await page.click("#griglia .chiusura");
  passo(/Chiuso: Ferie/.test(await page.textContent("#toast")) && !(await page.isVisible("#dlg-chiedi")), "l'ospite tocca «Chiuso»: solo il motivo");
  await page.click("#chiudi-annullate"); await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(700);
  passo(!(await page.isVisible("#avviso-annullate")), "avviso chiuso: non torna");
  await page.click("#utente"); await page.click("[data-voce=accedi]");
  await page.waitForSelector("#accesso:not([hidden])");
  await page.fill("#form-accedi [name=email]", "regia@esempio.it");
  await page.fill("#form-accedi [name=pw]", "finta");
  await page.click("#form-accedi [type=submit]");
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(500);
  /* riapertura: un giorno dalla griglia, il resto dall'elenco */
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await page.click("#griglia .chiusura"); await page.click("#chiedi-si"); await page.waitForTimeout(500);
  passo(!DB.chiusure[G] && !!(await page.$("#griglia .cella.libera")), "riaperto sabato toccando «Chiuso»");
  await page.click("#chiudi-sala");
  passo((await page.$$("#chiusure-elenco li")).length === 1, "chiusure in programma: " + (await page.textContent("#chiusure-elenco")).replace(/\s+/g, " ").trim());
  await page.click("#chiusure-elenco button"); await page.click("#chiedi-si"); await page.waitForTimeout(500);
  passo(!Object.keys(DB.chiusure).length && !(await page.isVisible("#chiusure-programma")), "riaperti anche gli altri giorni dall'elenco");
  await page.click("#chiudi-indietro");
  // desktop
  await page.setViewportSize({width: 1280, height: 860});
  await page.click("nav button[data-tab=tab-oggi]");
  await page.click(`#scegli-giorno button:nth-child(${sab + 1})`);
  await foto("08-desktop-sabato");
  const lay = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect();
    return {giorni: r("#scegli-giorno"), griglia: r("#griglia"), wrap: r("#tab-oggi")}; });
  passo(await page.evaluate(() => document.querySelector("#scelta-tavoli").getBoundingClientRect().bottom <= document.querySelector("#scegli-giorno").getBoundingClientRect().top), "PC: schede dei biliardi in cima, sopra i giorni");
  passo(lay.giorni.right < lay.griglia.left && lay.giorni.height > lay.giorni.width, "PC: giorni in colonna a sinistra della griglia");
  passo(lay.wrap.width > 1100, `PC: la schermata Prenota usa la larghezza (${Math.round(lay.wrap.width)} px)`);
  await page.click(`#scegli-giorno button:nth-child(1)`);
  passo(await page.$eval("#scegli-giorno button:nth-child(1)", b => b.classList.contains("attivo")), "PC: scelta del giorno dall'elenco");
  await page.click("#tab-imp-btn");
  await foto("09-desktop-impostazioni");
  // statistiche non si rompono
  await page.click("nav button[data-tab=tab-stat]");
  await page.waitForTimeout(800);
  passo(/disponibili/.test(await page.textContent("#tiles")), "statistiche: " + (await page.textContent("#tiles .tile")).replace(/\s+/g, " "));
  // manuale e privacy con nome e colore del circolo
  await page.goto("http://prova.local/pallino/privacy.html");
  await page.waitForTimeout(600);
  passo(/Circolo Biliardo Aurora/.test(await page.textContent("main")), "informativa: titolare con il nome del circolo");
  await page.goto("http://prova.local/pallino/manuale.html#impostazioni");
  await page.waitForTimeout(600);
  await foto("10-manuale-impostazioni");
  console.log(errori ? `\n${errori} PROBLEMI` : "\nTUTTO OK");
  await browser.close();
  process.exit(errori ? 1 : 0);
})();
