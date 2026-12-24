/* Pallino Prenota · chiusure.js — Pulsante «Chiudi» del gestore: chiude un giorno (o più giorni di fila), intero o solo dalle… alle…
   Nodo `chiusure/<AAAA-MM-GG>` = {da, a, motivo?} in minuti dalla mezzanotte (tutto il giorno: 0–1440); una chiusura per giorno.
   Le prenotazioni non ancora finite che cadono nella chiusura vengono annullate nella stessa scrittura (campo `chiusura: true`,
   così chi aveva prenotato trova un avviso). Le regole del database rifiutano le prenotazioni nuove o spostate in quelle ore. */

const MAX_GIORNI_CHIUSURA = 92;
const tuttoIlGiorno = c => c.da === 0 && c.a === 1440;
const oreChiusura = c => tuttoIlGiorno(c) ? "tutto il giorno" : `dalle ${hhmm(c.da)} alle ${hhmm(c.a)}`;
const testoChiuso = c => "Chiuso" + (c.motivo ? ": " + c.motivo : "");

/* ================= griglia ================= */
/* riquadri «Chiuso» di un biliardo: le mezz'ore della chiusura senza una partita già giocata */
function riquadriChiusi(data, lista, tavolo, righe){
  const c = chiusuraDi(data), r = [];
  if(!c) return r;
  righe.forEach(m => {
    if(!chiusoAlle(data, m, m + SALA.passo) || occupato(lista, tavolo, m, m + SALA.passo)) return;
    const u = r[r.length - 1];
    if(u && u.min + u.durata === m) u.durata += SALA.passo; else r.push({min: m, durata: SALA.passo});
  });
  return r;
}
async function toccaChiusura(data){
  const c = chiusuraDi(data);
  if(!c) return;
  if(!isAdmin()) return toast(testoChiuso(c));
  riapri([data]);
}

/* ================= avviso a chi aveva prenotato ================= */
const AVVISI_LETTI = KEY + "avvisi_chiusura";
function avvisiLetti(){ try{ return JSON.parse(localStorage.getItem(AVVISI_LETTI) || "[]"); }catch(e){ return []; } }
/* le proprie prenotazioni annullate da una chiusura, non ancora passate */
function mieAnnullate(){
  const tutte = S.ospite ? Object.entries(S.mieChiuse).map(([id, p]) => ({id, ...p}))
    : S.giorni.flatMap(d => Object.entries(S.pren[d] || {}).map(([id, p]) => ({id, ...p, data: d})));
  const letti = avvisiLetti();
  return tutte.filter(p => p.stato === "annullata" && p.chiusura && p.fine > Date.now() && !letti.includes(p.id)
    && ((p.titolare === S.uid && !p.perConto) || p.avversario === S.uid)).sort((a, b) => a.inizio - b.inizio);
}
function disegnaAvvisoChiusura(){
  const l = mieAnnullate(), box = $("#avviso-annullate");
  box.hidden = !l.length;
  box.dataset.id = l.map(p => p.id).join();
  $("#avviso-annullate-testo").innerHTML = l.map(p => {
    const c = chiusuraDi(p.data);
    return `La tua prenotazione di <b>${esc(nomeGiorno(p.data))} alle ${hhmm(p.min)}</b> è stata annullata dal ${P().direttivo}${c ? `. ${esc(testoChiuso(c))}` : ""}.`;
  }).join("<br>");
}
function segnaLetti(nuovi){
  try{ localStorage.setItem(AVVISI_LETTI, JSON.stringify([...avvisiLetti(), ...nuovi].slice(-50))); }catch(e){}
}
$("#chiudi-annullate").addEventListener("click", () => {
  segnaLetti($("#avviso-annullate").dataset.id.split(",").filter(Boolean));
  $("#avviso-annullate").hidden = true;
});

/* ================= finestra «Chiudi» ================= */
function apriChiudi(){
  const f = $("#form-chiudi");
  f.reset();
  f.giorno.min = f.fino.min = S.oggi;
  f.giorno.value = f.fino.value = S.giorno;
  oreChiudi();
  passoChiudi(false);
  disegnaChiusure();
  $("#dlg-chiudi").showModal();
}
/* ore proposte: quelle di apertura del giorno scelto; oggi si parte dalla mezz'ora in corso */
function oreChiudi(){
  const f = $("#form-chiudi"), data = f.giorno.value, fs = data ? fasceDi(data) : [];
  const da = fs.length ? PRIMO(data) : 0, a = fs.length ? CHIUDE(data) : 1440;
  const ora = data === S.oggi ? Math.floor(adesso().min / SALA.passo) * SALA.passo : da;
  f.da.innerHTML = opzioniOre(da, a - SALA.passo, Math.min(Math.max(ora, da), a - SALA.passo));
  f.a.innerHTML = opzioniOre(da + SALA.passo, a, a);
}
/* secondo passo: elenco delle prenotazioni che verranno annullate */
let daAnnullare = null;
function passoChiudi(conferma){
  if(!conferma) daAnnullare = null;
  $("#chiudi-dati").hidden = conferma;
  $("#chiudi-conferma").hidden = !conferma;
  $("#chiudi-si").textContent = conferma ? "Sì, chiudi" : "Chiudi";
}
$("#chiudi-sala").addEventListener("click", apriChiudi);
$("#form-chiudi").giorno.addEventListener("change", e => {
  const f = e.target.form;
  f.fino.min = f.giorno.value || S.oggi;
  f.fino.value = f.giorno.value;
  oreChiudi();
});
["da", "a"].forEach(n => $("#form-chiudi")[n].addEventListener("change", e => { e.target.form.quando.value = "ore"; }));
$("#chiudi-indietro").addEventListener("click", () => { if(daAnnullare) passoChiudi(false); else $("#dlg-chiudi").close(); });
$("#dlg-chiudi").addEventListener("close", () => passoChiudi(false));

/* prenotazioni attive e non ancora finite dentro la chiusura (lette adesso dal database, anche oltre i giorni mostrati) */
async function prenotazioniDaChiudere(giorni, c){
  const v = (await dbGet("prenotazioni", `&orderBy="$key"&startAt="${giorni[0]}"&endAt="${giorni[giorni.length - 1]}"`)) || {};
  return Object.entries(v).flatMap(([data, ps]) => Object.entries(ps || {}).map(([id, p]) => ({...nomiUniformi(p), id, data})))
    .filter(p => ATTIVE.includes(p.stato) && !scaduta(p) && p.fine > Date.now() && p.min < c.a && c.da < p.min + durataDi(p))
    .sort((x, y) => x.inizio - y.inizio || x.tavolo - y.tavolo);
}
/* telefono di chi ha prenotato o, per un socio registrato, la sua email: servono al gestore per avvisarlo */
async function recapito(p){
  try{
    const c = await dbGet("contatti/" + p.data + "/" + p.id);
    if(c && c.tel) return `<a href="tel:${esc(c.tel.replace(/[^0-9+]/g, ""))}">${esc(c.tel)}</a>`;
    if(p.perConto || p.daOspite || p.titolare === S.uid) return "";
    const s = await dbGet("privati/" + p.titolare);
    return s && s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : "";
  }catch(e){ return ""; }
}
const firmaPren = l => l.map(p => [p.data, p.id, p.min, p.durata, p.tavolo].join("/")).sort().join();

$("#form-chiudi").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, primo = f.giorno.value, ultimo = f.fino.value || primo;
  if(!primo || primo < S.oggi) return toast("Scegli un giorno da oggi in poi");
  if(ultimo < primo) return toast("L'ultimo giorno viene prima del primo");
  const giorni = [];
  for(let d = primo; d <= ultimo && giorni.length <= MAX_GIORNI_CHIUSURA; d = piuGiorni(d, 1)) giorni.push(d);
  if(giorni.length > MAX_GIORNI_CHIUSURA) return toast(`Al massimo ${MAX_GIORNI_CHIUSURA} giorni per volta`);
  if(!giorni.some(d => fasceDi(d).length)) return toast(giorni.length > 1 ? "In quei giorni è già chiuso" : `${NomeGiorno(primo)} è già chiuso`);
  const ore = f.quando.value === "ore", c = {da: ore ? +f.da.value : 0, a: ore ? +f.a.value : 1440};
  if(c.a <= c.da) return toast("L'ora di fine viene prima di quella di inizio");
  const motivo = f.motivo.value.trim().replace(/\s+/g, " ").slice(0, 60);
  if(motivo) c.motivo = motivo;

  const btn = $("#chiudi-si"); btn.disabled = true;
  try{
    /* si rilegge a ogni passo: se intanto qualcuno ha prenotato, il gestore rivede l'elenco prima di annullare */
    const lista = await prenotazioniDaChiudere(giorni, c);
    const sostituite = giorni.filter(d => { const x = chiusuraDi(d); return x && (x.da !== c.da || x.a !== c.a); });
    const firma = firmaPren(lista) + "|" + sostituite.join();
    if((lista.length || sostituite.length) && (!daAnnullare || daAnnullare !== firma)){
      const contatti = await Promise.all(lista.map(recapito));
      $("#chiudi-riassunto").textContent = `${giorni.length > 1 ? `Dal ${dataBreve(primo)} al ${dataBreve(ultimo)}` : NomeGiorno(primo)}, ${oreChiusura(c)}.`;
      $("#chiudi-sostituite").hidden = !sostituite.length;
      $("#chiudi-sostituite").textContent = sostituite.map(d => `Sostituisce la chiusura di ${nomeGiorno(d)}, ${oreChiusura(chiusuraDi(d))}.`).join(" ");
      $("#chiudi-quante").hidden = !lista.length;
      $("#chiudi-quante").innerHTML = (lista.length === 1 ? "Viene annullata <b>1 prenotazione</b>." : `Vengono annullate <b>${lista.length} prenotazioni</b>.`)
        + " Chi ha prenotato lo vede solo aprendo l'app: conviene avvisarlo.";
      $("#chiudi-elenco").innerHTML = lista.map((p, i) => `<li><b>${esc(dataBreve(p.data))} ${fascia(p.min, durataDi(p))}</b> · ${esc(nomeTavolo(p.tavolo))}<br>
        ${esc(p.titolareNome)}${p.avversarioNome ? " e " + esc(p.avversarioNome) : ""}${p.inizio <= Date.now() ? " · in corso" : ""}${contatti[i] ? " · " + contatti[i] : ""}</li>`).join("");
      passoChiudi(true);
      daAnnullare = firma;
      return;
    }
    const w = Object.fromEntries(giorni.map(d => ["chiusure/" + d, c]));
    lista.forEach(p => {
      w[percorso(p.data, p.id) + "/stato"] = "annullata";
      w[percorso(p.data, p.id) + "/chiusura"] = true;
      slotDi(p.data, p.tavolo, p.min, durataDi(p)).forEach(k => w[k] = null);
    });
    await dbWrite(w);
    segnaLetti(lista.filter(p => p.titolare === S.uid || p.avversario === S.uid).map(p => p.id));   /* chi chiude lo sa già: niente avviso per le sue */
    giorni.forEach(d => S.chiusure[d] = c);
    $("#dlg-chiudi").close();
    if(S.giorni.includes(primo)) S.giorno = primo;
    S.sel = null;
    disegnaGriglia();
    toast(`Chiuso ${giorni.length > 1 ? `dal ${dataBreve(primo)} al ${dataBreve(ultimo)}` : nomeGiorno(primo)}, ${oreChiusura(c)}`
      + (lista.length ? `. ${lista.length === 1 ? "Annullata 1 prenotazione" : `Annullate ${lista.length} prenotazioni`}` : ""));
  }catch(err){ toast(erroreChiusura(err)); }
  finally{ btn.disabled = false; }
});
const erroreChiusura = err => err.code === "PERMISSION_DENIED" ? "Non salvato: le regole del database sono aggiornate? (vedi il LEGGIMI)" : msgErrore(err);

/* ================= chiusure in programma e riapertura ================= */
/* giorni di fila con le stesse ore e lo stesso motivo in una riga sola */
function chiusureInProgramma(){
  const gruppi = [];
  Object.keys(S.chiusure).filter(d => d >= S.oggi).sort().forEach(d => {
    const c = S.chiusure[d], u = gruppi[gruppi.length - 1];
    if(u && piuGiorni(u.giorni[u.giorni.length - 1], 1) === d && u.c.da === c.da && u.c.a === c.a && u.c.motivo === c.motivo) u.giorni.push(d);
    else gruppi.push({c, giorni: [d]});
  });
  return gruppi;
}
function disegnaChiusure(){
  const l = chiusureInProgramma();
  $("#chiusure-programma").hidden = !l.length;
  $("#chiusure-elenco").innerHTML = l.map(x => {
    const n = x.giorni.length;
    return `<li><span><b>${esc(dataBreve(x.giorni[0]))}${n > 1 ? " – " + esc(dataBreve(x.giorni[n - 1])) : ""}</b>, ${oreChiusura(x.c)}${x.c.motivo ? "<br>" + esc(x.c.motivo) : ""}</span>
      <button class="btn piccolo" type="button" data-giorni="${x.giorni.join()}">Riapri</button></li>`;
  }).join("");
}
$("#chiusure-elenco").addEventListener("click", e => {
  const b = e.target.closest("button[data-giorni]");
  if(b) riapri(b.dataset.giorni.split(","));
});
async function riapri(giorni){
  const quali = giorni.length > 1 ? `dal ${dataBreve(giorni[0])} al ${dataBreve(giorni[giorni.length - 1])}` : nomeGiorno(giorni[0]);
  if(!(await chiedi(`Riaprire ${quali}? Le prenotazioni annullate non tornano: vanno rifatte.`, "Sì, riapri", "No"))) return;
  try{
    await dbWrite(Object.fromEntries(giorni.map(d => ["chiusure/" + d, null])));
    giorni.forEach(d => delete S.chiusure[d]);
    disegnaChiusure();
    disegnaGriglia();
    toast(`Riaperto ${quali}`);
  }catch(err){ toast(erroreChiusura(err)); }
}
