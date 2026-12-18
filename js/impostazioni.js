/* Pallino Prenota · impostazioni.js — Configurazione del circolo: lettura, aspetto e scheda «Impostazioni» (solo admin)
   Nodo `config` (nome, colore, biliardi, giorni in anticipo, settimana con le fasce) e nodo `logo` (immagine come testo data:).
   Si leggono senza accesso (servono già nella pagina di login); li scrive solo un amministratore.
   Le regole del database leggono `config` per controllare orari e aperture di ogni prenotazione. */

/* ================= lettura ================= */
const CKEY = KEY + "config", LKEY = KEY + "logo";
let LOGO = null;
try{ const c = JSON.parse(localStorage.getItem(CKEY) || "null"); if(c){ CFG = normalizzaConfig(c); CFG_SALVATA = true; } }catch(e){}
try{ LOGO = localStorage.getItem(LKEY) || null; }catch(e){}

/* lettura senza accesso (config e logo sono pubblici) */
async function leggiPubblico(percorso){
  const r = await chiama(FIREBASE.databaseURL + "/" + percorso + ".json", {}, 20000);
  if(!r.ok) throw {code: "http " + r.status};
  return r.json();
}
let firmaCfg = JSON.stringify(CFG);
/* rilegge la configurazione; se è cambiata ridisegna tutto */
async function caricaConfig(){
  let c;
  try{ c = await leggiPubblico("config"); }catch(e){ return; }
  CFG_SALVATA = !!c;
  CFG = normalizzaConfig(c);
  try{ c ? localStorage.setItem(CKEY, JSON.stringify(c)) : localStorage.removeItem(CKEY); }catch(e){}
  const f = JSON.stringify(CFG);
  applicaAspetto();
  if(f !== firmaCfg){ firmaCfg = f; if(S.io){ const prima = S.giorni.join(); giorni(); if(S.giorni.join() !== prima){ chiudiAscolti(); ascoltaTutto(); } else disegnaTutto(); } }
  else if(S.io) disegnaAvvisoConfig();
}
async function caricaLogo(){
  try{ LOGO = await leggiPubblico("logo"); }catch(e){ return; }
  try{ LOGO ? localStorage.setItem(LKEY, LOGO) : localStorage.removeItem(LKEY); }catch(e){}
  applicaAspetto();
}

/* ================= aspetto: nome, logo, colore ================= */
const LOGO_PALLINO = "img/pallino-prenota.svg";
/* testo scuro o chiaro sopra il colore principale, per leggerlo bene */
function testoSopra(hex){
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .3 ? "#04111d" : "#ffffff";
}
function applicaAspetto(){
  const nome = CFG.nome.trim();
  document.title = (nome ? nome + " · " : "") + "Prenota biliardi";
  $$(".nome-circolo").forEach(e => e.textContent = nome || "Il circolo");
  $("#nome-circolo-testata").textContent = nome;
  $("#nome-circolo-testata").hidden = !nome;
  const src = LOGO || LOGO_PALLINO;
  $$(".logo-circolo").forEach(i => { if(i.getAttribute("src") !== src) i.src = src; });
  const fav = $("link[rel=icon]"); if(fav && fav.getAttribute("href") !== src) fav.href = src;
  const col = /^#[0-9a-fA-F]{6}$/.test(CFG.colore) ? CFG.colore : CONFIG_PROPOSTA.colore;
  document.documentElement.style.setProperty("--home", col);
  document.documentElement.style.setProperty("--on-home", testoSopra(col));
  aspettoModo();
  if(typeof aggiornaSchede === "function") aggiornaSchede();
}
/* testi che dipendono dal tipo di locale (Impostazioni → Chi prenota) */
function aspettoModo(){
  const p = P(), modo = CFG.modo, subito = CFG.conferma === "subito";
  $$("[data-p]").forEach(e => { if(p[e.dataset.p]) e.textContent = p[e.dataset.p]; });
  const conferma = subito ? "La prenotazione vale subito." : `La prenotazione viene confermata dal ${p.direttivo}.`;
  $("#vai-registrati").hidden = modo === "banco";
  if(modo === "banco" && !$("#form-registrati").hidden) $(".scegli-accesso button").click();
  $("#domanda-ospite").textContent = modo === "banco" ? "Vuoi sapere quali biliardi sono liberi?" : modo === "aperto" ? "Non vuoi registrarti, o usi il tablet della sala?" : "Non sei registrato, o usi il tablet della sala?";
  $("#entra-ospite").textContent = modo === "banco" ? "Guarda i biliardi liberi" : modo === "aperto" ? "Prenota senza registrarti" : "Entra come ospite";
  $("#nota-ospite").textContent = modo === "banco" ? "Per prenotare rivolgiti al banco o telefona al locale."
    : modo === "aperto" ? `Scrivi il tuo nome e il telefono. ${conferma}` : `Da ospite prenoti scrivendo i nomi dei giocatori. ${conferma}`;
  $("#testo-registrati").textContent = modo === "aperto"
    ? "Registrati con la tua email: prenoti senza riscrivere i tuoi dati ogni volta e puoi cercare un avversario."
    : "Registrati con la tua email. Il direttivo controlla che tu sia socio e abilita l'utenza: poi potrai prenotare.";
  $("#testo-profilo-ospite").textContent = modo === "banco" ? "Qui vedi quali biliardi sono liberi. Per prenotare rivolgiti al banco o telefona al locale."
    : `Le tue prenotazioni restano su questo dispositivo. ${conferma} ` + (modo === "aperto" ? "Se ti registri non devi riscrivere i tuoi dati e puoi cercare un avversario." : "Se sei socio, esci e registrati: potrai cercare avversari.");
  $("#campo-tel-ospite").hidden = modo !== "aperto";
  $("#nota-conferma-ospite").textContent = conferma;
  document.body.classList.toggle("solo-banco", modo === "banco");
}
/* avviso quando nel database non c'è ancora una configurazione */
function disegnaAvvisoConfig(){
  const a = $("#avviso-config");
  a.hidden = CFG_SALVATA;
  a.innerHTML = isAdmin()
    ? "La configurazione del circolo non è ancora salvata: apri <b>Impostazioni</b>, controlla i valori proposti e tocca <b>Salva</b>. Finché non la salvi, non si può prenotare."
    : `L'app non è ancora configurata: per ora non si può prenotare. Avvisa il ${P().direttivo}.`;
}

/* ================= scheda Impostazioni (admin) ================= */
let BOZZA = null;
const opzioniOre = (da, a, scelto) => {
  let h = "";
  for(let m = da; m <= a; m += 30) h += `<option value="${m}" ${m === scelto ? "selected" : ""}>${hhmm(m)}</option>`;
  return h;
};
function apriImpostazioni(){
  BOZZA = JSON.parse(JSON.stringify(CFG));
  const f = $("#form-impostazioni");
  f.nome.value = BOZZA.nome;
  f.colore.value = BOZZA.colore;
  f.tavoli.value = BOZZA.tavoli;
  f.giorniAvanti.value = BOZZA.giorniAvanti;
  f.modoLocale.value = BOZZA.modo;
  f.conferma.value = BOZZA.conferma;
  f.statistiche.value = BOZZA.statistiche || "gestore";
  f.annullaRegole.checked = !!BOZZA.annulla;
  f.annullaEntro.value = BOZZA.annulla ? BOZZA.annulla.entro : 15;
  f.annullaPrima.value = BOZZA.annulla ? BOZZA.annulla.prima : 120;
  $("#imp-regole-annullo").hidden = !f.annullaRegole.checked;
  BOZZA.biliardi = Object.fromEntries(Array.from({length: MAX_TAVOLI}, (_, i) => ["t" + (i + 1), infoTavolo(i + 1)]));
  disegnaBiliardi();
  $("#imp-logo").src = LOGO || LOGO_PALLINO;
  $("#imp-logo-pallino").hidden = !LOGO;
  $("#imp-non-salvata").hidden = CFG_SALVATA;
  disegnaSettimana();
}
/* elenco dei biliardi con specialità e nome */
function disegnaBiliardi(){
  const n = Math.min(MAX_TAVOLI, Math.max(1, Math.round(+$("#form-impostazioni").tavoli.value) || 1));
  $("#imp-biliardi").innerHTML = Array.from({length: n}, (_, i) => {
    const b = BOZZA.biliardi["t" + (i + 1)];
    return `<div class="riga biliardo-imp" data-t="${i + 1}"><b class="num">${i + 1}</b>
      <select data-b="sp" aria-label="Specialità del biliardo ${i + 1}">${Object.entries(SPECIALITA).map(([k, v]) => `<option value="${k}" ${k === b.sp ? "selected" : ""}>${v}</option>`).join("")}</select>
      <input data-b="nome" maxlength="24" placeholder="Biliardo ${i + 1}" value="${esc(b.nome)}" aria-label="Nome del biliardo ${i + 1}"></div>`;
  }).join("");
}
$("#imp-biliardi").addEventListener("input", e => {
  const k = e.target.dataset.b;
  if(k) BOZZA.biliardi["t" + e.target.closest("[data-t]").dataset.t][k] = e.target.value;
});
$("#imp-biliardi").addEventListener("change", e => {
  const k = e.target.dataset.b;
  if(k) BOZZA.biliardi["t" + e.target.closest("[data-t]").dataset.t][k] = e.target.value;
});
$("#form-impostazioni").tavoli.addEventListener("input", () => disegnaBiliardi());
$("#form-impostazioni").annullaRegole.addEventListener("change", e => { $("#imp-regole-annullo").hidden = !e.target.checked; });

function disegnaSettimana(){
  $("#imp-settimana").innerHTML = [0, 1, 2, 3, 4, 5, 6].map(g => {
    const fs = Object.entries(BOZZA.settimana[g] || {}).sort((a, b) => a[1].da - b[1].da);
    return `<div class="giorno-imp" data-g="${g}">
      <h3>${GIORNI_LUNGHI[g]}${fs.length ? "" : ' <span class="meta">· chiuso</span>'}</h3>
      ${fs.map(([id, x]) => `
      <div class="fascia-imp" data-f="${id}">
        <div class="riga">
          <label class="in-riga">Inizio dalle <select data-c="da">${opzioniOre(0, 1410, x.da)}</select></label>
          <label class="in-riga">alle <select data-c="al">${opzioniOre(0, 1410, x.al)}</select></label>
          <label class="in-riga">fine entro le <select data-c="fine">${opzioniOre(30, 1440, x.fine)}</select></label>
          <button class="btn piccolo pericolo" type="button" data-az="togli" aria-label="Togli questa fascia">Togli</button>
        </div>
        <div class="riga">
          <label class="in-riga">Si prenota <select data-c="apTipo">
            <option value="sempre" ${x.apTipo === "sempre" ? "selected" : ""}>sempre (fino a ${BOZZA.giorniAvanti} giorni prima)</option>
            <option value="mezzanotte" ${x.apTipo === "mezzanotte" ? "selected" : ""}>dalla mezzanotte del giorno stesso</option>
            <option value="ora" ${x.apTipo === "ora" ? "selected" : ""}>da un'ora precisa…</option>
          </select></label>
          <span class="in-riga" ${x.apTipo === "ora" ? "" : "hidden"}>dalle <select data-c="apOra">${opzioniOre(0, 1410, x.apOra || 0)}</select>
            di <input type="number" data-c="apGiorni" min="0" max="${MAX_GIORNI_AVANTI}" value="${x.apGiorni || 0}" class="corto"> giorni prima
            <span class="meta">(0 = il giorno stesso)</span></span>
        </div>
      </div>`).join("")}
      <div class="riga">
        ${fs.length < MAX_FASCE ? `<button class="btn piccolo" type="button" data-az="aggiungi">+ Aggiungi fascia</button>` : ""}
        <button class="btn piccolo" type="button" data-az="copia">Copia su tutti i giorni</button>
      </div>
    </div>`;
  }).join("");
}
$("#imp-settimana").addEventListener("change", e => {
  const c = e.target.dataset.c;
  if(!c) return;
  const g = e.target.closest("[data-g]").dataset.g, id = e.target.closest("[data-f]").dataset.f, x = BOZZA.settimana[g][id];
  x[c] = c === "apTipo" ? e.target.value : Math.max(0, Math.round(+e.target.value || 0));
  if(c === "apTipo"){
    if(x.apTipo === "ora"){ if(x.apOra == null) x.apOra = 540; if(x.apGiorni == null) x.apGiorni = 0; }
    disegnaSettimana();
  }
});
$("#imp-settimana").addEventListener("click", async e => {
  const az = e.target.closest("[data-az]") && e.target.closest("[data-az]").dataset.az;
  if(!az) return;
  const g = e.target.closest("[data-g]").dataset.g, giorno = BOZZA.settimana[g] = BOZZA.settimana[g] || {};
  if(az === "togli") delete giorno[e.target.closest("[data-f]").dataset.f];
  if(az === "aggiungi"){
    const ultima = Object.values(giorno).sort((a, b) => b.fine - a.fine)[0];
    const da = ultima ? Math.min(ultima.fine, 1380) : 900;
    let id = 0; while(giorno["f" + id]) id++;
    giorno["f" + id] = {da, al: Math.min(da + 360, 1410), fine: 1440, apTipo: "mezzanotte"};
  }
  if(az === "copia"){
    if(!(await chiedi(`Copiare gli orari di ${GIORNI_LUNGHI[g]} su tutti gli altri giorni?`, "Sì, copia", "No"))) return;
    [0, 1, 2, 3, 4, 5, 6].forEach(x => { if(String(x) !== g) BOZZA.settimana[x] = JSON.parse(JSON.stringify(giorno)); });
  }
  disegnaSettimana();
});
$("#form-impostazioni").giorniAvanti.addEventListener("change", e => { BOZZA.giorniAvanti = +e.target.value || 1; disegnaSettimana(); });
$("#form-impostazioni").colore.addEventListener("input", e => {
  document.documentElement.style.setProperty("--home", e.target.value);
  document.documentElement.style.setProperty("--on-home", testoSopra(e.target.value));
});

/* controlla la bozza e la prepara per il database (fasce rinumerate f0, f1… in ordine di orario) */
function configDaSalvare(){
  const f = $("#form-impostazioni");
  const c = {
    nome: f.nome.value.trim().replace(/\s+/g, " ").slice(0, 60),
    colore: f.colore.value,
    tavoli: Math.round(+f.tavoli.value),
    giorniAvanti: Math.round(+f.giorniAvanti.value),
    modo: f.modoLocale.value || "soci",
    conferma: f.conferma.value || "gestore",
    statistiche: f.statistiche.value || "gestore",
    ...(f.annullaRegole.checked ? {annulla: {entro: Math.round(+f.annullaEntro.value), prima: Math.round(+f.annullaPrima.value)}} : {}),
    settimana: {}
  };
  if(!(c.tavoli >= 1 && c.tavoli <= MAX_TAVOLI)) throw `Il numero di biliardi va da 1 a ${MAX_TAVOLI}`;
  if(!(c.giorniAvanti >= 1 && c.giorniAvanti <= MAX_GIORNI_AVANTI)) throw `I giorni in anticipo vanno da 1 a ${MAX_GIORNI_AVANTI}`;
  if(c.annulla && !(c.annulla.entro >= 0 && c.annulla.entro <= 1440)) throw "I minuti dalla prenotazione vanno da 0 a 1440";
  if(c.annulla && !(c.annulla.prima >= 0 && c.annulla.prima <= 10080)) throw "I minuti prima dell'inizio vanno da 0 a 10080 (una settimana)";
  /* biliardi: specialità e nome (vuoto = «Biliardo N»); nomi uguali non ammessi */
  c.biliardi = {};
  const nomi = new Set();
  for(let t = 1; t <= c.tavoli; t++){
    const b = BOZZA.biliardi["t" + t] || {}, nome = String(b.nome || "").trim().replace(/\s+/g, " ").slice(0, 24);
    const vis = (nome || "Biliardo " + t).toLowerCase();
    if(nomi.has(vis)) throw `Due biliardi si chiamano «${nome || "Biliardo " + t}»: dai nomi diversi`;
    nomi.add(vis);
    c.biliardi["t" + t] = nome ? {sp: SPECIALITA[b.sp] ? b.sp : "birilli", nome} : {sp: SPECIALITA[b.sp] ? b.sp : "birilli"};
  }
  [0, 1, 2, 3, 4, 5, 6].forEach(g => {
    const fs = Object.values(BOZZA.settimana[g] || {}).sort((a, b) => a.da - b.da), giorno = GIORNI_LUNGHI[g];
    fs.forEach((x, i) => {
      if(x.al < x.da) throw `${giorno}: l'ultimo inizio (${hhmm(x.al)}) viene prima del primo (${hhmm(x.da)})`;
      if(x.fine < x.al + SALA.durataMin) throw `${giorno}: con l'ultimo inizio alle ${hhmm(x.al)} si deve poter finire almeno alle ${hhmm(x.al + SALA.durataMin)}`;
      if(i && x.da <= fs[i - 1].al) throw `${giorno}: due fasce si sovrappongono (${hhmm(fs[i - 1].da)}–${hhmm(fs[i - 1].al)} e ${hhmm(x.da)}–${hhmm(x.al)})`;
      if(x.apTipo === "ora" && !(x.apGiorni >= 0 && x.apGiorni <= MAX_GIORNI_AVANTI)) throw `${giorno}: i giorni prima vanno da 0 a ${MAX_GIORNI_AVANTI}`;
      if(x.apTipo === "ora" && x.apGiorni === 0 && x.apOra > x.al) throw `${giorno}: le prenotazioni si aprirebbero alle ${hhmm(x.apOra)}, dopo l'ultimo inizio (${hhmm(x.al)})`;
    });
    if(fs.length) c.settimana[g] = Object.fromEntries(fs.map((x, i) => [
      "f" + i, x.apTipo === "ora" ? {da: x.da, al: x.al, fine: x.fine, apTipo: "ora", apOra: x.apOra, apGiorni: x.apGiorni}
                                  : {da: x.da, al: x.al, fine: x.fine, apTipo: x.apTipo}]));
  });
  if(!Object.keys(c.settimana).length) throw "Serve almeno una fascia oraria in un giorno della settimana";
  if(!c.nome) delete c.nome;
  return c;
}
$("#form-impostazioni").addEventListener("submit", async e => {
  e.preventDefault();
  let c;
  try{ c = configDaSalvare(); }catch(err){ return toast(String(err)); }
  const btn = e.target.querySelector("[type=submit]"); btn.disabled = true;
  try{
    /* statistiche solo per il gestore: si toglie il riassunto pubblico */
    await dbWrite({config: c, ...(c.statistiche === "pubblico" ? {} : {pubblico: null})});
    await caricaConfig();
    if(c.statistiche === "pubblico") pubblicaStatistiche(true);
    apriImpostazioni();
    toast("Impostazioni salvate");
  }catch(err){ toast(err.code === "PERMISSION_DENIED" ? "Non salvato: le regole del database sono aggiornate? (vedi il LEGGIMI)" : msgErrore(err)); }
  finally{ btn.disabled = false; }
});
$("#imp-annulla").addEventListener("click", () => { applicaAspetto(); apriImpostazioni(); toast("Modifiche annullate"); });

/* logo: ridotto nel browser a 256 px al massimo e salvato come immagine PNG */
$("#imp-logo-file").addEventListener("change", async e => {
  const file = e.target.files[0];
  e.target.value = "";
  if(!file) return;
  try{
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
    const k = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    let dati = cv.toDataURL("image/png");
    if(dati.length > 290000) dati = cv.toDataURL("image/webp", .9);
    if(dati.length > 290000) return toast("Immagine troppo pesante: prova con un logo più semplice");
    await dbWrite({logo: dati});
    await caricaLogo();
    apriImpostazioni();
    toast("Logo salvato");
  }catch(err){ toast(err && err.code ? msgErrore(err) : "Non riesco a leggere l'immagine"); }
});
$("#imp-logo-pallino").addEventListener("click", async () => {
  if(!(await chiedi("Togliere il logo del circolo e usare quello di Pallino?", "Sì", "No"))) return;
  try{ await dbWrite({logo: null}); await caricaLogo(); apriImpostazioni(); toast("Ora si usa il logo di Pallino"); }
  catch(err){ toast(msgErrore(err)); }
});

applicaAspetto();
