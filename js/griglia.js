/* Pallino Prenota · griglia.js — Situazione dei biliardi di un giorno: righe = mezz'ore, colonne = biliardi.
   Orari e aperture vengono dalle fasce del giorno della settimana (scheda Impostazioni).
   Un tocco su uno spazio libero propone 2 ore (o meno, se dopo c'è un'altra prenotazione o la fascia finisce prima);
   la selezione si allunga, accorcia e sposta trascinandola oppure con i pulsanti della barra. */

const STEP = () => SALA.passo;
/* primo orario e chiusura del giorno (dalla prima fascia all'ultima): le righe della griglia */
const PRIMO = data => Math.min(...fasceDi(data).map(f => f.da));
const CHIUDE = data => Math.max(...fasceDi(data).map(f => f.fine));
const TAVOLI = () => Array.from({length: CFG.tavoli}, (_, i) => i + 1);
const scaduta = p => p.stato === "aperta" && p.scade && p.scade <= Date.now();
/* si può prenotare adesso una partita che inizia alle "min" del giorno "data"? */
/* anche un orario già passato di oggi (partita iniziata o giocata senza prenotare): la casella è evidenziata a parte */
const prenotabile = (data, min) => Date.now() >= apreAlle(data, min);

/* prenotazioni che occupano i biliardi in un giorno (le richieste scadute non contano più) */
function prenDi(data){
  if(!S.ospite)
    return Object.entries(S.pren[data] || {}).map(([id, p]) => ({id, ...p})).filter(p => ATTIVE.includes(p.stato) && !scaduta(p));
  /* ospiti: dall'occupazione per mezz'ore, senza nomi; le proprie prenotazioni con i dettagli */
  const lista = [];
  Object.entries(S.slot[data] || {}).forEach(([t, ore]) => {
    const per = {};
    Object.entries(ore || {}).forEach(([k, id]) => { (per[id] = per[id] || []).push(minuti(k.slice(0, 2) + ":" + k.slice(2))); });
    Object.entries(per).forEach(([id, mm]) => {
      mm.sort((a, b) => a - b);
      const mia = S.mie[id];
      lista.push(mia ? {id, ...mia} : {id, tavolo: +t, min: mm[0], durata: mm.length * STEP(), stato: "occupato"});
    });
  });
  return lista;
}
function occupato(lista, tavolo, da, a, escludi){
  return lista.some(p => p.id !== escludi && p.tavolo === tavolo && p.min < a && da < p.min + durataDi(p));
}
function giocaGia(lista, uid, da, a, escludi){
  return lista.some(p => p.id !== escludi && (p.titolare === uid || p.avversario === uid) && p.min < a && da < p.min + durataDi(p));
}

/* ================= disegno ================= */
let trascina = null, daRidisegnare = false;

function disegnaGriglia(){
  if(!S.giorno) return;
  if(trascina){ daRidisegnare = true; return; }
  const data = S.giorno, lista = prenDi(data), ora = Date.now();
  disegnaGiorni();
  disegnaAvvisoConfig();

  /* avviso per i padrini: nuovi soci che cercano un avversario */
  const nuovi = S.ospite ? [] : S.giorni.flatMap(d => prenDi(d).map(p => ({...p, d})))
    .filter(p => p.stato === "aperta" && nuovoSocio(p.titolare) && p.titolare !== S.uid);
  $("#avviso-padrini").hidden = !(S.io && S.io.padrino && nuovi.length);
  $("#avviso-padrini").innerHTML = nuovi.length === 1
    ? `<b>${esc(nuovi[0].titolareNome)}</b>, nuovo socio, cerca un avversario ${nomeGiorno(nuovi[0].d)} alle ${hhmm(nuovi[0].min)}.`
    : `${nuovi.length} nuovi soci cercano un avversario: guarda «Avversari».`;

  const g = $("#griglia"), fs = fasceDi(data);
  $("#regole-giorno").innerHTML = fs.length
    ? fs.map(f => `Partite che iniziano <b>dalle ${hhmm(f.da)} alle ${hhmm(f.al)}</b>${f.fine < 1440 ? ` (fine entro le ${hhmm(f.fine)})` : ""}: si prenotano ${testoApertura(f)}.`).join("<br>")
    : "";
  $("#chiuso").hidden = !!fs.length;
  $("#chiuso").textContent = `${NomeGiorno(data)} il circolo è chiuso: non ci sono orari prenotabili.`;
  g.hidden = !fs.length;
  if(!fs.length){ g.innerHTML = ""; aggiornaSel(); return; }
  const righe = [], primo = PRIMO(data);
  for(let m = primo; m < CHIUDE(data); m += STEP()) righe.push(m);
  /* minmax(0, 1fr): le colonne non si allargano oltre lo schermo per una parola lunga (con 5 o più biliardi sul telefono) */
  g.style.gridTemplateColumns = `3.4rem repeat(${CFG.tavoli}, minmax(0, 1fr))`;
  g.classList.toggle("molti", CFG.tavoli >= 5);
  g.style.gridTemplateRows = `auto repeat(${righe.length}, var(--riga))`;
  const riga = m => (m - primo) / STEP() + 2;
  /* mezz'ore in cui la sala è aperta (dentro una fascia, dall'inizio alla fine) */
  const aperta = m => fs.some(f => m >= f.da && m < f.fine);

  let h = `<div class="intest"></div>` + TAVOLI().map(t => `<div class="intest">Biliardo ${t}</div>`).join("");
  righe.forEach(m => {
    h += `<div class="ora" style="grid-row:${riga(m)}">${m % 60 === 0 ? hhmm(m) : ""}</div>`;
    TAVOLI().forEach(t => {
      if(occupato(lista, t, m, m + STEP())) return;
      const f = fasciaDi(data, m), ok = f && prenotabile(data, m), passato = msRoma(data, m) <= ora;
      h += ok
        ? `<button class="cella libera${passato ? " passata" : ""}" style="grid-row:${riga(m)};grid-column:${t + 1}" data-t="${t}" data-m="${m}" aria-label="Biliardo ${t} alle ${hhmm(m)}${passato ? " (orario già passato)" : ""}"></button>`
        : `<div class="cella ${!aperta(m) ? "chiusa" : passato || !f ? "no" : "presto"}" style="grid-row:${riga(m)};grid-column:${t + 1}"></div>`;
    });
  });
  lista.forEach(p => {
    if(S.sel && S.sel.id === p.id) return;   /* in modifica: la mostra la selezione */
    const mia = p.titolare === S.uid || p.avversario === S.uid, d = durataDi(p);
    let chi;
    if(p.stato === "occupato") chi = "Occupato";
    else if(p.stato === "aperta") chi = `<b>${esc(p.titolareNome)}</b><br>cerca avversario`;
    else chi = `<b>${esc(p.titolareNome)}</b><br>${esc(p.avversarioNome || "da solo")}${p.stato === "da_confermare" ? '<br><i>da confermare</i>' : ""}`;
    h += `<button class="pren ${p.stato}${mia ? " mia" : ""}" data-id="${p.id}"
      style="grid-row:${riga(p.min)} / span ${d / STEP()};grid-column:${p.tavolo + 1}">
      <span class="fascia">${fascia(p.min, d)}</span>${chi}</button>`;
  });
  if(S.sel && S.sel.data === data){
    h += `<div class="selezione${erroreSel(S.sel) ? " errata" : ""}" style="grid-row:${riga(S.sel.min)} / span ${S.sel.durata / STEP()};grid-column:${S.sel.tavolo + 1}">
      <span class="maniglia su" aria-hidden="true"></span><span class="sel-testo"></span><span class="maniglia giu" aria-hidden="true"></span></div>`;
  }
  g.innerHTML = h;
  aggiornaSel();
}

$("#griglia").addEventListener("click", e => {
  if(e.target.closest(".selezione")) return;
  const c = e.target.closest(".cella.libera");
  if(c) return nuovaSelezione(+c.dataset.t, +c.dataset.m);
  const p = e.target.closest(".pren");
  if(p && p.classList.contains("occupato")) return toast("Biliardo già prenotato");
  const c2 = e.target.closest(".cella.presto");
  if(c2){ const f = fasciaDi(S.giorno, minutiCella(c2)); if(f) toast(`Non ancora prenotabile: si prenota ${testoApertura(f)}`); }
  if(p) apriDettaglio(S.giorno, p.dataset.id);
});
/* minuto di una cella non prenotabile, dalla sua riga nella griglia */
function minutiCella(c){ const r = parseInt(c.style.gridRow, 10); return PRIMO(S.giorno) + (r - 2) * STEP(); }

/* pulsanti dei giorni: oggi, domani e i successivi già (o presto) prenotabili */
function disegnaGiorni(){
  const box = $("#scegli-giorno"), firma = S.giorni.join() + "|" + S.giorno;
  if(box.dataset.firma === firma) return;
  box.dataset.firma = firma;
  box.innerHTML = S.giorni.map(d => `<button type="button" data-giorno="${d}" class="${d === S.giorno ? "attivo" : ""}${fasceDi(d).length ? "" : " chiuso"}">
    ${d === S.oggi ? "Oggi" : d === S.domani ? "Domani" : dataBreve(d).replace(/^(\S+)/, s => s.charAt(0).toUpperCase() + s.slice(1))}
    <small>${d === S.oggi || d === S.domani ? dataBreve(d) : ""}</small></button>`).join("");
  const att = box.querySelector(".attivo");
  if(att) box.scrollLeft = Math.max(0, att.offsetLeft - box.offsetLeft - 40);
}
$("#scegli-giorno").addEventListener("click", e => {
  const b = e.target.closest("button[data-giorno]");
  if(!b) return;
  S.giorno = b.dataset.giorno;
  if(S.sel && S.sel.data !== S.giorno) S.sel = null;
  disegnaGriglia();
});

/* ================= selezione ================= */
function erroreSel(s){
  const lista = prenDi(s.data), fs = fasceDi(s.data), f = fasciaDi(s.data, s.min);
  if(!fs.length) return `${NomeGiorno(s.data)} il circolo è chiuso`;
  if(!f){
    const dopo = fs.find(x => x.da > s.min);
    return dopo ? `A quest'ora non si può iniziare: prossimo inizio alle ${hhmm(dopo.da)}` : `L'ultimo inizio è alle ${hhmm(fs[fs.length - 1].al)}`;
  }
  if(s.durata < SALA.durataMin) return `Durata minima ${testoDurata(SALA.durataMin)}`;
  if(s.durata > SALA.durataMax) return `Durata massima ${testoDurata(SALA.durataMax)}`;
  if(s.min + s.durata > f.fine) return `Si deve finire entro le ${hhmm(f.fine)}`;
  if(s.tavolo < 1 || s.tavolo > CFG.tavoli) return "Biliardo non valido";
  if(Date.now() < apreAlle(s.data, s.min, f)) return `Non ancora prenotabile: si prenota ${testoApertura(f)}`;
  if(occupato(lista, s.tavolo, s.min, s.min + s.durata, s.id)) return "Si sovrappone a un'altra prenotazione";
  return "";
}
function nuovaSelezione(tavolo, min){
  const lista = prenDi(S.giorno);
  let d = STEP();
  const fine = (fasciaDi(S.giorno, min) || {fine: CHIUDE(S.giorno)}).fine;
  while(d < SALA.durata && min + d + STEP() <= fine && !occupato(lista, tavolo, min, min + d + STEP())) d += STEP();
  S.sel = {data: S.giorno, tavolo, min, durata: d, id: null};
  disegnaGriglia();
}
function modificaSelezione(n){ if(!erroreSel(n)){ S.sel = n; disegnaGriglia(); } else toast(erroreSel(n)); }
function aggiornaSel(){
  const b = $("#barra-sel");
  b.hidden = !S.sel || S.sel.data !== S.giorno;
  document.body.classList.toggle("con-barra", !b.hidden);
  if(b.hidden) return;
  const s = S.sel, err = erroreSel(s);
  $("#sel-titolo").textContent = `${s.id ? "Modifica · " : ""}Biliardo ${s.tavolo} · ${fascia(s.min, s.durata)}`;
  $("#sel-durata").textContent = testoDurata(s.durata);
  $("#sel-errore").textContent = err;
  $("#sel-avanti").disabled = !!err;
  $("#sel-avanti").textContent = s.id ? "Salva la modifica" : "Avanti";
  const el = $("#griglia .selezione");
  if(el){
    el.style.gridRow = `${(s.min - PRIMO(s.data)) / STEP() + 2} / span ${s.durata / STEP()}`;
    el.style.gridColumn = String(s.tavolo + 1);
    el.classList.toggle("errata", !!err);
    el.querySelector(".sel-testo").textContent = fascia(s.min, s.durata);
  }
}
$("#barra-sel").addEventListener("click", e => {
  const az = e.target.closest("[data-sel]") && e.target.closest("[data-sel]").dataset.sel;
  if(!az || !S.sel) return;
  const s = {...S.sel}, p = STEP();
  if(az === "prima") s.min -= p;
  if(az === "dopo") s.min += p;
  if(az === "meno") s.durata -= p;
  if(az === "piu") s.durata += p;
  if(az === "annulla"){ S.sel = null; disegnaGriglia(); return; }
  if(az === "avanti") return S.sel.id ? salvaModifica() : apriPrenota();
  modificaSelezione(s);
});

/* ================= trascinamento (mouse e dito) ================= */
function rigaDa(y){
  const r = trascina.righe;
  let i = r.findIndex(b => y < b.bottom);
  if(i < 0) i = r.length - 1;
  if(y < r[0].top) i = 0;
  return i;
}
function colonnaDa(x){
  const c = trascina.colonne.findIndex(b => x >= b.left && x < b.right);
  return c < 0 ? null : c + 1;
}
$("#griglia").addEventListener("pointerdown", e => {
  const el = e.target.closest(".selezione");
  if(!el || !S.sel) return;
  e.preventDefault();
  const tipo = e.target.closest(".maniglia.su") ? "su" : e.target.closest(".maniglia.giu") ? "giu" : "sposta";
  trascina = {
    tipo, el, partenza: {...S.sel},
    righe: $$("#griglia .ora").map(o => o.getBoundingClientRect()),
    colonne: $$("#griglia .intest").slice(1).map(o => o.getBoundingClientRect())
  };
  trascina.r0 = rigaDa(e.clientY);
  el.setPointerCapture(e.pointerId);
  el.classList.add("trascinata");
});
$("#griglia").addEventListener("pointermove", e => {
  if(!trascina) return;
  const d = (rigaDa(e.clientY) - trascina.r0) * STEP(), s0 = trascina.partenza, n = {...s0};
  if(trascina.tipo === "sposta"){ n.min = s0.min + d; const c = colonnaDa(e.clientX); if(c) n.tavolo = c; }
  if(trascina.tipo === "su"){ n.min = s0.min + d; n.durata = s0.durata - d; }
  if(trascina.tipo === "giu") n.durata = s0.durata + d;
  if(!erroreSel(n)){ S.sel = n; aggiornaSel(); }
});
function fineTrascina(){
  if(!trascina) return;
  trascina.el.classList.remove("trascinata");
  trascina = null;
  disegnaGriglia();
  daRidisegnare = false;
}
$("#griglia").addEventListener("pointerup", fineTrascina);
$("#griglia").addEventListener("pointercancel", fineTrascina);
