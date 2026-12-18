// Uso: node strumenti/prova_demo.js <cartella del repository> [cartella schermate]
// Prova della demo: server di file locale, nessuna rete. Controlla che nessuna richiesta vada a Firebase vero.
const {chromium} = require("playwright-core");
const fs = require("fs"), path = require("path");
const REPO = process.argv[2], OUT = process.argv[3] || "/home/claude/prove/demo";
fs.mkdirSync(OUT, {recursive: true});
(async () => {
  const browser = await chromium.launch({executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"});
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, locale: "it-IT", timezoneId: "Europe/Rome"});
  let esterne = [], errori = 0;
  await ctx.route("**/*", async route => {
    const url = new URL(route.request().url());
    if(url.host === "prova.local"){
      let p = decodeURIComponent(url.pathname); if(p.endsWith("/")) p += "index.html";
      const f = path.join(REPO, p);
      if(!fs.existsSync(f)) return route.fulfill({status: 404, body: "no"});
      const ct = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png"}[path.extname(f)] || "application/octet-stream";
      return route.fulfill({status: 200, body: fs.readFileSync(f), headers: {"content-type": ct}});
    }
    esterne.push(url.host);
    return route.fulfill({status: 200, body: ""});
  });
  const page = await ctx.newPage();
  page.on("pageerror", e => { errori++; console.log("  ✗ errore JS: " + e.message); });
  page.on("console", m => { if(m.type() === "error") console.log("  console: " + m.text()); });
  const foto = async n => { await page.waitForTimeout(500); await page.screenshot({path: path.join(OUT, n + ".png")}); };
  const passo = (ok, t) => { console.log((ok ? "OK   " : "ERR  ") + t); if(!ok) errori++; };
  const t0 = Date.now();
  await page.goto("http://prova.local/demo/");
  await page.waitForSelector("#app:not([hidden])", {timeout: 15000});
  console.log("     avvio in " + (Date.now() - t0) + " ms");
  await page.waitForTimeout(800);
  passo((await page.textContent("#utente")) === "Marco Rossi", "prima visita: entra come Marco Rossi");
  passo((await page.textContent("#nome-circolo-testata")) === "Circolo Biliardo Aurora", "nome del circolo");
  passo((await page.$$("#griglia .intest")).length === 5 && (await page.$$("#scegli-tavoli button")).length === 2, "4 biliardi a birilli + scheda Pool");
  passo(await page.isVisible(".demo-striscia"), "striscia demo");
  const npren = (await page.$$("#griglia .pren")).length;
  passo(npren > 5, `prenotazioni di oggi: ${npren}`);
  await foto("01-oggi");
  const giorni = await page.$$eval("#scegli-giorno button", bs => bs.map(b => b.textContent.trim()));
  console.log("     giorni: " + giorni.join(" | "));
  // prenotare domani
  await page.click("#scegli-giorno button:nth-child(2)");
  await page.waitForTimeout(300);
  await foto("02-domani");
  // dall'ultima casella libera all'indietro: i dati della demo cambiano col giorno e a volte l'utente della demo o
  // Luca Bianchi giocano già a quell'ora (un giocatore, un biliardo); si prova la casella prima finché la prenotazione riesce
  const libere = await page.$$("#griglia .cella.libera:not(.passata)");
  passo(libere.length > 0, "casella libera domani");
  let esito = "";
  for(let i = libere.length - 1, tentativi = 0; i >= 0 && tentativi < 12; i -= 4, tentativi++){
    const cella = (await page.$$("#griglia .cella.libera:not(.passata)"))[i];
    if(!cella) continue;
    await cella.click();
    await page.waitForSelector("#barra-sel:not([hidden])");
    if(!tentativi) await foto("03-selezione");
    await page.click("#sel-avanti");
    await page.fill("#form-prenota [name=avversario]", "Luca Bianchi");
    if(!tentativi) await foto("04-form");
    await page.click("#form-prenota [type=submit]");
    await page.waitForTimeout(700);
    esito = await page.textContent("#toast");
    if(/Prenotazione fatta/.test(esito)) break;
    await page.click("#prenota-annulla"); await page.waitForTimeout(150);
    if(await page.isVisible("#barra-sel")) await page.click('[data-sel=annulla]');
  }
  passo(/Prenotazione fatta/.test(esito), "prenotazione fatta: " + esito);
  passo((await page.$$("#griglia .pren.mia")).length >= 1, "prenotazione mia in griglia");
  await foto("05-prenotata");
  // avversari
  await page.click("nav button[data-tab=tab-bacheca]");
  const nb = (await page.$$("#bacheca li.scheda")).length;
  passo(nb >= 2, `richieste «Cerco avversario»: ${nb}`);
  passo(await page.isVisible("#conta-bacheca"), "contatore avversari");
  await foto("06-avversari");
  // statistiche
  await page.click("nav button[data-tab=tab-stat]");
  await page.waitForTimeout(1500);
  passo(/\d/.test(await page.textContent("#tiles")), "statistiche: " + (await page.textContent("#tiles .tile")).replace(/\s+/g, " "));
  await foto("07-statistiche");
  // ricarica: la prenotazione resta
  await page.reload(); await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  await page.click("#scegli-giorno button:nth-child(2)");
  passo((await page.$$("#griglia .pren.mia")).length >= 1, "dopo ricarica la prenotazione resta");
  // admin
  await page.click(".demo-striscia button"); await page.waitForTimeout(300);
  await foto("08-cambia-utente");
  await page.click('#dlg-demo [data-demo=admin]');
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  passo((await page.textContent("#utente")) === "Andrea Ferri", "admin: Andrea Ferri");
  await page.click("#tab-soci-btn"); await page.waitForTimeout(600);
  passo((await page.textContent("#tab-soci h2[data-p=Soci]")) === "Clienti", "locale aperto: «Clienti»");
  passo((await page.$$("#soci-attesa li.scheda")).length === 0, "locale aperto: nessuna iscrizione da approvare");
  // circolo con soci
  await page.click(".demo-striscia button"); await page.click('#dlg-demo [data-locale=soci]');
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  await page.click("#tab-soci-btn"); await page.waitForTimeout(600);
  passo((await page.$$("#soci-attesa li.scheda")).length === 2, "circolo con soci: 2 richieste di iscrizione");
  passo((await page.$$("#da-confermare li.scheda")).length >= 1, "prenotazioni da confermare: " + (await page.$$("#da-confermare li.scheda")).length);
  await foto("09-admin");
  await page.click("#tab-imp-btn"); await page.waitForTimeout(500);
  await foto("10-impostazioni");
  // ospite
  await page.click(".demo-striscia button"); await page.click('#dlg-demo [data-demo=ospite]');
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  passo((await page.textContent("#utente")) === "Ospite", "ospite");
  passo(/confermata dal direttivo/.test(await page.textContent("#nota-conferma-ospite")), "circolo con soci: prenotazione dell'ospite da confermare");
  passo((await page.$$("#griglia .pren.occupato")).length > 3, "ospite: biliardi occupati senza nomi");
  await foto("11-ospite");
  // locale aperto: l'ospite prenota con il telefono, vale subito
  await page.click(".demo-striscia button"); await page.click('#dlg-demo [data-locale=aperto]');
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  await page.click("#scegli-giorno button:nth-child(2)");
  const lib = await page.$("#griglia .cella.libera:not(.passata)"); await lib.click();
  await page.click("#sel-avanti");
  await page.fill("#form-prenota [name=nomeOspite]", "Luigi Verdi");
  await page.fill("#form-prenota [name=telOspite]", "333 9876543");
  await page.check("#form-prenota [name=solo]");
  await foto("11b-ospite-aperto");
  await page.click("#form-prenota [type=submit]"); await page.waitForTimeout(700);
  passo(/Prenotazione fatta/.test(await page.textContent("#toast")), "locale aperto: l'ospite prenota con il telefono (" + await page.textContent("#toast") + ")");
  const tel = await page.evaluate(() => JSON.stringify(DEMO_PRENOTA.db().contatti));
  passo(/333 9876543/.test(tel), "telefono salvato a parte");
  // solo dal banco
  await page.click(".demo-striscia button"); await page.click('#dlg-demo [data-locale=banco]');
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  passo(/banco/.test(await page.textContent("#avviso-tocca")), "solo dal banco: l'ospite guarda soltanto");
  await page.click(".demo-striscia button"); await page.click('#dlg-demo [data-locale=aperto]');
  await page.waitForSelector("#app:not([hidden])");
  // desktop
  await page.setViewportSize({width: 1280, height: 860});
  await page.click(".demo-striscia button"); await page.click('#dlg-demo [data-demo=socio]');
  await page.waitForSelector("#app:not([hidden])"); await page.waitForTimeout(800);
  await foto("12-desktop");
  // accesso
  await page.click("#utente"); await page.click("[data-voce=esci]");
  await page.waitForSelector("#accesso:not([hidden])"); await page.waitForTimeout(400);
  await foto("13-accesso");
  const dim = await page.evaluate(() => (localStorage.getItem("pprenota_demo_db") || "").length);
  console.log("     dati salvati nel browser: " + Math.round(dim / 1024) + " kB");
  passo(!esterne.some(h => /firebase|googleapis\.com/.test(h) && !/fonts/.test(h)), "nessuna richiesta a Firebase: " + [...new Set(esterne)].join(", "));
  console.log(errori ? `\n${errori} PROBLEMI` : "\nTUTTO OK");
  await browser.close();
})();
