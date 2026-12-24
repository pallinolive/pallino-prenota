/* Pallino Prenota · griglia.js — Situazione dei biliardi di un giorno: righe = mezz'ore, colonne = biliardi.
   Orari e aperture vengono dalle fasce del giorno della settimana (scheda Impostazioni).
   Un tocco su uno spazio libero propone 2 ore (o meno, se dopo c'è un'altra prenotazione o la fascia finisce prima);
   la selezione si allunga, accorcia e sposta trascinandola oppure con i pulsanti della barra. */

const STEP = () => SALA.passo;
/* primo orario e chiusura del giorno (dalla prima fascia all'ultima): le righe della griglia */
const PRIMO = data => Math.min(...fasceDi(data).map(f => f.da));
const CHIUDE = data => Math.max(...fasceDi(data).map(f => f.fine));
/* biliardi mostrati: quelli della scheda (specialità e pagina) scelta sopra la griglia */
function gruppoAttuale(){ const g = gruppiTavoli(); return g.find(x => x.id === S.gruppo) || g[0] || {tavoli: []}; }
const TAVOLI = () => gruppoAttuale().tavoli;
/* passa alla scheda che contiene il biliardo t */
function mostraTavolo(t){ const g = gruppiTavoli().find(x => x.tavoli.includes(t)); if(g) S.gruppo = g.id; }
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
  disegnaGruppi();
  disegnaSuggerimento();
  disegnaAvvisoConfig();
  disegnaAvvisoChiusura();

  const g = $("#griglia"), fs = fasceDi(data);
  $("#chiuso").hidden = !!fs.length;
  $("#chiuso").textContent = `${NomeGiorno(data)} il circolo è chiuso: non ci sono orari prenotabili.`;
  g.hidden = !fs.length;
  $(".barra-griglia").hidden = $(".legenda").hidden = !fs.length;   /* giorno di chiusura: solo l'avviso */
  if(!fs.length){ g.innerHTML = ""; aggiornaSel(); return; }
  const righe = [], primo = PRIMO(data);
  for(let m = primo; m < CHIUDE(data); m += STEP()) righe.push(m);
  /* minmax(0, 1fr): le colonne non si allargano oltre lo schermo per una parola lunga (con 5 o più biliardi sul telefono) */
  const tav = TAVOLI(), col = t => tav.indexOf(t) + 2;
  g.style.gridTemplateColumns = `3.4rem repeat(${tav.length}, minmax(0, 1fr))`;
  g.classList.toggle("molti", tav.length >= 5);
  g.style.gridTemplateRows = `auto repeat(${righe.length}, var(--riga))`;
  const riga = m => (m - primo) / STEP() + 2;
  /* mezz'ore in cui la sala è aperta (dentro una fascia, dall'inizio alla fine) */
  const aperta = m => fs.some(f => m >= f.da && m < f.fine);

  let h = `<div class="intest"></div>` + tav.map(t => `<div class="intest">${esc(nomeTavolo(t))}</div>`).join("");
  righe.forEach(m => {
    h += `<div class="ora" style="grid-row:${riga(m)}">${m % 60 === 0 ? hhmm(m) : ""}</div>`;
    tav.forEach(t => {
      if(occupato(lista, t, m, m + STEP()) || chiusoAlle(data, m, m + STEP())) return;
      const f = fasciaDi(data, m), ok = f && prenotabile(data, m), passato = msRoma(data, m) <= ora;
      h += ok
        ? `<button class="cella libera${passato ? " passata" : ""}" style="grid-row:${riga(m)};grid-column:${col(t)}" data-t="${t}" data-m="${m}" aria-label="${esc(nomeTavolo(t))} alle ${hhmm(m)}${passato ? " (orario già passato)" : ""}"></button>`
        : `<div class="cella ${!aperta(m) ? "chiusa" : passato || !f ? "no" : "presto"}" style="grid-row:${riga(m)};grid-column:${col(t)}"></div>`;
    });
  });
  const chiusa = chiusuraDi(data);
  if(chiusa) tav.forEach(t => riquadriChiusi(data, lista, t, righe).forEach(r => {
    h += `<button class="chiusura" style="grid-row:${riga(r.min)} / span ${r.durata / STEP()};grid-column:${col(t)}"><span><b>Chiuso</b>${chiusa.motivo ? "<br>" + esc(chiusa.motivo) : ""}</span></button>`;
  }));
  lista.forEach(p => {
    if(S.sel && S.sel.id === p.id) return;   /* in modifica: la mostra la selezione */
    if(!tav.includes(p.tavolo)) return;       /* biliardo di un'altra scheda */
    const mia = (p.titolare === S.uid && !p.perConto) || p.avversario === S.uid, d = durataDi(p);
    let chi;
    if(p.stato === "occupato") chi = "Occupato";
    else if(p.stato === "aperta") chi = `<b>${esc(p.titolareNome)}</b><br>cerca avversario`;
    else chi = `<b>${esc(p.titolareNome)}</b><br>${esc(p.avversarioNome || "da solo")}${p.stato === "da_confermare" ? '<br><i>da confermare</i>' : ""}${p.richiestaAnnullo ? '<br><i>annullo chiesto</i>' : ""}`;
    h += `<button class="pren ${p.stato}${mia ? " mia" : ""}" data-id="${p.id}"
      style="grid-row:${riga(p.min)} / span ${d / STEP()};grid-column:${col(p.tavolo)}">
      <span class="fascia">${fascia(p.min, d)}</span>${chi}</button>`;
  });
  if(S.sel && S.sel.data === data && tav.includes(S.sel.tavolo)){
    h += `<div class="selezione${erroreSel(S.sel) ? " errata" : ""}" style="grid-row:${riga(S.sel.min)} / span ${S.sel.durata / STEP()};grid-column:${col(S.sel.tavolo)}">
      <span class="maniglia su" aria-hidden="true"></span><span class="sel-testo"></span><span class="maniglia giu" aria-hidden="true"></span></div>`;
  }
  g.innerHTML = h;
  aggiornaSel();
}

$("#griglia").addEventListener("click", e => {
  if(e.target.closest(".selezione")) return;
  if(e.target.closest(".chiusura")) return toccaChiusura(S.giorno);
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

/* ================= suggerimento per chi inizia =================
   «Tocca uno spazio verde…» si vede finché la persona non prenota la prima volta o lo chiude con la ×
   (ricordato nel browser): chi usa già l'app non lo vede più. Orari e regole stanno nella finestra «i». */
const SUGG = () => KEY + "suggerimento_visto";
function suggerimentoVisto(){ try{ return localStorage.getItem(SUGG()) === "1"; }catch(e){ return false; } }
function nascondiSuggerimento(){ try{ localStorage.setItem(SUGG(), "1"); }catch(e){} $("#avviso-tocca").hidden = true; }
function disegnaSuggerimento(){
  $("#avviso-tocca").hidden = suggerimentoVisto();
  $("#avviso-tocca-testo").innerHTML = puoPrenotare() ? "Tocca uno spazio <b>verde</b> per prenotare: poi puoi allungare, accorciare o spostare."
    : "Gli spazi <b>verdi</b> sono liberi. Per prenotare rivolgiti al banco o telefona al locale.";
}
$("#chiudi-tocca").addEventListener("click", nascondiSuggerimento);

/* ================= orari e regole (finestra «i») ================= */
const NOMI_SETT = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
function apriInfo(){
  const oggi = giornoSett(S.oggi);
  /* giorni consecutivi con gli stessi orari in una riga sola (per esempio «Lunedì – Venerdì») */
  const righe = [];
  NOMI_SETT.forEach((n, g) => {
    const fs = fasceSett(g), firma = fs.map(f => Object.keys(f).filter(k => k !== "id").sort().map(k => k + "=" + f[k]).join()).join("|"), ultima = righe[righe.length - 1];
    if(ultima && ultima.firma === firma){ ultima.a = g; return; }
    righe.push({da: g, a: g, fs, firma});
  });
  let h = `<p class="meta">Orari in cui possono iniziare le partite:</p><table class="orari"><tbody>` + righe.map(r => {
    const cosa = r.fs.length ? r.fs.map(f => `<div><b>${hhmm(f.da)}–${hhmm(f.al)}</b><span class="meta">${f.fine < 1440 ? `fine entro le ${hhmm(f.fine)} · ` : ""}si prenota ${testoApertura(f)}</span></div>`).join("")
      : `<span class="meta">chiuso</span>`;
    const nome = r.da === r.a ? NOMI_SETT[r.da] : `${NOMI_SETT[r.da]}${r.a - r.da > 1 ? " –" : " e"}<br>${NOMI_SETT[r.a]}`;
    return `<tr class="${oggi >= r.da && oggi <= r.a ? "oggi" : ""}"><th>${nome}</th><td>${cosa}</td></tr>`;
  }).join("") + `</tbody></table>`;
  h += puoPrenotare()
    ? `<p>Tocca uno spazio <b>verde</b>: si prenotano ${testoDurata(SALA.durata)}, poi puoi allungare o accorciare (da ${testoDurata(SALA.durataMin)} a ${testoDurata(SALA.durataMax)}) e spostare.</p>`
    : `<p>Per prenotare rivolgiti al banco o telefona al locale.</p>`;
  h += `<p class="meta">Uno spazio a righe non è ancora prenotabile: toccalo e l'app ti dice da quando.</p>`;
  $("#info-corpo").innerHTML = h;
  $("#dlg-info").showModal();
}
$("#apri-info").addEventListener("click", apriInfo);
$("#info-chiudi").addEventListener("click", () => $("#dlg-info").close());

/* pulsanti dei giorni: oggi, domani e i successivi già (o presto) prenotabili */
function disegnaGiorni(){
  const box = $("#scegli-giorno"), chiuso = d => fasceDi(d).every(f => { const c = chiusuraDi(d); return c && c.da <= f.da && c.a >= f.fine; }),
    firma = S.giorni.map(d => d + chiuso(d)).join() + "|" + S.giorno;
  if(box.dataset.firma === firma) return;
  box.dataset.firma = firma;
  box.innerHTML = S.giorni.map(d => `<button type="button" data-giorno="${d}" class="${d === S.giorno ? "attivo" : ""}${chiuso(d) ? " chiuso" : ""}">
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

/* schede sopra la griglia: una per specialità (Birilli, Pool, Boccette) e pagine da PER_PAGINA biliardi */
function disegnaGruppi(){
  const box = $("#scegli-tavoli"), g = gruppiTavoli(), att = gruppoAttuale();
  $("#scelta-tavoli").hidden = g.length <= 1;
  const firma = g.map(x => x.id + x.etichetta).join() + "|" + att.id;
  if(box.dataset.firma === firma) return;
  box.dataset.firma = firma;
  box.innerHTML = g.map(x => `<button type="button" data-gruppo="${x.id}" class="${x.id === att.id ? "attivo" : ""}">${esc(x.etichetta)}</button>`).join("");
}
$("#scegli-tavoli").addEventListener("click", e => {
  const b = e.target.closest("button[data-gruppo]");
  if(!b) return;
  S.gruppo = b.dataset.gruppo;
  disegnaGriglia();
});

/* ================= biliardi liberi alle… ================= */
/* biliardi liberi alle "min" del giorno "data" e fino a quando (al più fino alla fine della fascia) */
function liberiAlle(data, min){
  const f = fasciaDi(data, min);
  if(!f || chiusoAlle(data, min, min + STEP())) return [];
  const lista = prenDi(data);
  return tuttiTavoli().filter(t => !occupato(lista, t, min, min + STEP())).map(t => {
    let fine = min;
    while(fine < f.fine && !occupato(lista, t, fine, fine + STEP()) && !chiusoAlle(data, fine, fine + STEP())) fine += STEP();
    return {t, fine};
  });
}
function apriLiberi(){
  const data = S.giorno, ora = adesso();
  const inizi = fasceDi(data).flatMap(f => { const a = []; for(let m = f.da; m <= f.al; m += STEP()) a.push(m); return a; });
  if(!inizi.length) return toast(`${NomeGiorno(data)} il circolo è chiuso`);
  /* proposta: la prossima mezz'ora (oggi) o il primo orario prenotabile */
  const prossima = data === S.oggi ? inizi.find(m => m >= ora.min) : inizi.find(m => prenotabile(data, m));
  const scelto = prossima != null ? prossima : inizi[0];
  $("#liberi-giorno").textContent = NomeGiorno(data);
  $("#liberi-ora").innerHTML = inizi.map(m => `<option value="${m}" ${m === scelto ? "selected" : ""}>${hhmm(m)}</option>`).join("");
  disegnaLiberi();
  $("#dlg-liberi").showModal();
}
function disegnaLiberi(){
  const data = S.giorno, min = +$("#liberi-ora").value, liberi = liberiAlle(data, min), f = fasciaDi(data, min);
  const ok = f && prenotabile(data, min) && puoPrenotare(), piu = specialitaPresenti().length > 1;
  let h = !puoPrenotare() ? `<li class="vuoto">Per prenotare rivolgiti al banco o telefona al locale.</li>`
    : ok ? "" : `<li class="vuoto">A quest'ora non si prenota ancora: si prenota ${f ? testoApertura(f) : ""}.</li>`;
  if(!liberi.length) h += `<li class="vuoto">${chiusoAlle(data, min, min + STEP()) ? esc(testoChiuso(chiusuraDi(data))) : `Alle ${hhmm(min)} sono tutti occupati.`}</li>`;
  specialitaPresenti().forEach(sp => {
    const qui = liberi.filter(x => infoTavolo(x.t).sp === sp);
    if(!qui.length) return;
    if(piu) h += `<li class="liberi-sp">${SPECIALITA[sp]}</li>`;
    h += qui.map(x => `<li><button class="btn libero-alle" type="button" data-t="${x.t}" ${ok ? "" : "disabled"}>
      <b>${esc(nomeTavolo(x.t))}</b> <span>libero fino alle ${hhmm(x.fine)}${x.fine - min <= SALA.durataMax ? " · " + testoDurata(x.fine - min) : ""}</span></button></li>`).join("");
  });
  $("#liberi-elenco").innerHTML = h;
}
$("#apri-liberi").addEventListener("click", apriLiberi);
$("#liberi-ora").addEventListener("change", disegnaLiberi);
$("#liberi-chiudi").addEventListener("click", () => $("#dlg-liberi").close());
$("#liberi-elenco").addEventListener("click", e => {
  const b = e.target.closest("button[data-t]");
  if(!b) return;
  const t = +b.dataset.t;
  $("#dlg-liberi").close();
  mostraTavolo(t);
  nuovaSelezione(t, +$("#liberi-ora").value);
  const el = $("#griglia .selezione");
  if(el) el.scrollIntoView({block: "center", behavior: "smooth"});
});

/* ================= occupa adesso (amministratori) =================
   per chi gioca senza aver prenotato: il biliardo risulta occupato dalla mezz'ora in corso, così la griglia dice il vero */
function inizioAdesso(){ const o = adesso(); return {data: o.data, min: Math.floor(o.min / SALA.passo) * SALA.passo}; }
function apriOccupa(){
  const {data, min} = inizioAdesso();
  if(!fasciaDi(data, min)) return toast("Adesso il locale è chiuso: si prenota dalla griglia");
  if(chiusoAlle(data, min, min + STEP())) return toast(testoChiuso(chiusuraDi(data)));
  $("#occupa-nome").value = "";
  disegnaOccupa();
  $("#dlg-occupa").showModal();
}
function disegnaOccupa(){
  const {data, min} = inizioAdesso(), voglio = +$("#occupa-durata").value, piu = specialitaPresenti().length > 1;
  const liberi = liberiAlle(data, min);
  let h = liberi.length ? "" : `<li class="vuoto">Adesso sono tutti occupati.</li>`;
  specialitaPresenti().forEach(sp => {
    const qui = liberi.filter(x => infoTavolo(x.t).sp === sp);
    if(!qui.length) return;
    if(piu) h += `<li class="liberi-sp">${SPECIALITA[sp]}</li>`;
    h += qui.map(x => { const d = Math.min(voglio, x.fine - min);
      return `<li><button class="btn libero-alle" type="button" data-t="${x.t}" data-d="${d}"><b>${esc(nomeTavolo(x.t))}</b>
        <span>dalle ${hhmm(min)} alle ${hhmm(min + d)}${d < voglio ? " (poi non è libero)" : ""}</span></button></li>`; }).join("");
  });
  $("#occupa-elenco").innerHTML = h;
}
$("#occupa-adesso").addEventListener("click", apriOccupa);
$("#occupa-durata").addEventListener("change", disegnaOccupa);
$("#occupa-chiudi").addEventListener("click", () => $("#dlg-occupa").close());
$("#occupa-elenco").addEventListener("click", async e => {
  const b = e.target.closest("button[data-t]");
  if(!b) return;
  const {data, min} = inizioAdesso(), t = +b.dataset.t, d = +b.dataset.d;
  const nome = nomeProprio($("#occupa-nome").value).slice(0, 60);
  if(nome && chiGiocaGia(prenDi(data), [nome], min, min + d)) return toast(`${nome} ha già una partita in quell'orario`);
  const p = {...orari({data, tavolo: t, min, durata: d}), creata: ORA_SERVER, titolare: S.uid, titolareNome: nome || "In sala",
    stato: "confermata", perConto: true, inSala: true};
  const id = nuovoId(), w = {[percorso(data, id)]: p};
  if(nome) inRubrica(w, nome, null);
  slotDi(data, t, min, d).forEach(k => w[k] = id);
  b.disabled = true;
  try{
    await dbWrite(w);
    $("#dlg-occupa").close();
    S.giorno = data; mostraTavolo(t); disegnaGriglia();
    if(nome) caricaRubrica();
    toast(`${nomeTavolo(t)} occupato fino alle ${hhmm(min + d)}`);
  }catch(err){ b.disabled = false; toast(msgErrore(err)); }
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
  if(chiusoAlle(s.data, s.min, s.min + s.durata)) return testoChiuso(chiusuraDi(s.data)) + ` (${oreChiusura(chiusuraDi(s.data))})`;
  if(occupato(lista, s.tavolo, s.min, s.min + s.durata, s.id)) return "Si sovrappone a un'altra prenotazione";
  return "";
}
function nuovaSelezione(tavolo, min){
  if(!puoPrenotare()) return toast("Per prenotare rivolgiti al banco o telefona al locale");
  const lista = prenDi(S.giorno);
  let d = STEP();
  const fine = (fasciaDi(S.giorno, min) || {fine: CHIUDE(S.giorno)}).fine;
  while(d < SALA.durata && min + d + STEP() <= fine && !occupato(lista, tavolo, min, min + d + STEP()) && !chiusoAlle(S.giorno, min, min + d + STEP())) d += STEP();
  S.sel = {data: S.giorno, tavolo, min, durata: d, id: null};
  if(!suggerimentoVisto()) nascondiSuggerimento();   /* ha capito come si fa */
  disegnaGriglia();
}
function modificaSelezione(n){ if(!erroreSel(n)){ S.sel = n; disegnaGriglia(); } else toast(erroreSel(n)); }
function aggiornaSel(){
  const b = $("#barra-sel");
  b.hidden = !S.sel || S.sel.data !== S.giorno;
  document.body.classList.toggle("con-barra", !b.hidden);
  if(b.hidden) return;
  const s = S.sel, err = erroreSel(s);
  $("#sel-titolo").textContent = `${s.id ? "Modifica · " : ""}${nomeTavolo(s.tavolo)} · ${fascia(s.min, s.durata)}`;
  $("#sel-durata").textContent = testoDurata(s.durata);
  $("#sel-errore").textContent = err;
  $("#sel-avanti").disabled = !!err;
  $("#sel-avanti").textContent = s.id ? "Salva la modifica" : "Avanti";
  const el = $("#griglia .selezione");
  if(el){
    el.style.gridRow = `${(s.min - PRIMO(s.data)) / STEP() + 2} / span ${s.durata / STEP()}`;
    el.style.gridColumn = String(TAVOLI().indexOf(s.tavolo) + 2);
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
  return c < 0 ? null : TAVOLI()[c];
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
