/* Pallino Prenota · demo.js — Versione dimostrativa (demo/index.html) con un circolo inventato
   Si carica PRIMA di tutti gli altri file. Sostituisce Firebase con un database finto che vive nel browser:
   login, letture, scritture e ascolti in tempo reale passano da qui e non escono mai dal dispositivo.
   Il codice dell'app è lo stesso della versione vera: cambia solo da dove arrivano i dati.
   - Circolo Biliardo Aurora (Borgoneve), 6 biliardi, soci e prenotazioni inventati.
   - Le prenotazioni passate (per le Statistiche) si ricreano sempre uguali da un generatore con seme fisso;
     da oggi in avanti si salvano nel browser (chiave pprenota_demo_db) e ripartono da capo ogni giorno.
   - Striscia in alto «Demo» con «Cambia utente o locale»: socio/cliente, nuovo, amministratore, ospite; tipo di locale
     (locale aperto, circolo con soci, solo dal banco: Impostazioni → Chi prenota); «Ricomincia».
   - ?video nell'indirizzo nasconde la striscia (riprese per il filmato). */
window.DEMO = true;

(() => {
  const PREF = "pprenota_demo_", DBKEY = PREF + "db", VERSIONE = 6;
  const URL_DB = "firebasedatabase.app";      /* qualunque database Firebase: risponde sempre quello finto */
  const NOMI_GIORNI = 440;                 /* giorni di storia per le statistiche */
  const IO_DEFAULT = "marco-rossi";

  /* ================= circolo inventato ================= */
  const ora = (h, m = 0) => h * 60 + m;
  const sera = {da: ora(14, 30), al: ora(22, 30), fine: 1440, apTipo: "sempre"};
  const CONFIG = {
    nome: "Circolo Biliardo Aurora", colore: "#f2c14e", tavoli: 6, giorniAvanti: 7, modo: "aperto", conferma: "subito", annulla: {entro: 15, prima: 120}, statistiche: "pubblico",
    biliardi: {t1: {sp: "birilli"}, t2: {sp: "birilli"}, t3: {sp: "birilli"}, t4: {sp: "birilli"}, t5: {sp: "pool", nome: "Pool 1"}, t6: {sp: "pool", nome: "Pool 2"}},
    settimana: {
      0: {f0: {...sera, da: ora(15)}},                                                       /* lunedì: solo pomeriggio e sera */
      1: {f0: {da: ora(9), al: ora(12, 30), fine: ora(14), apTipo: "ora", apOra: ora(21), apGiorni: 1}, f1: {...sera}},
      2: {f0: {da: ora(9), al: ora(12, 30), fine: ora(14), apTipo: "ora", apOra: ora(21), apGiorni: 1}, f1: {...sera}},
      3: {f0: {da: ora(9), al: ora(12, 30), fine: ora(14), apTipo: "ora", apOra: ora(21), apGiorni: 1}, f1: {...sera}},
      4: {f0: {da: ora(9), al: ora(12, 30), fine: ora(14), apTipo: "ora", apOra: ora(21), apGiorni: 1}, f1: {...sera}},
      5: {f0: {da: ora(9), al: ora(22, 30), fine: 1440, apTipo: "sempre"}},                 /* sabato: tutto il giorno */
      6: {f0: {da: ora(9), al: ora(12), fine: ora(13), apTipo: "sempre"}}                   /* domenica: solo mattina */
    }
  };
  /* soci: [id, nome, livello, ruolo, stato, extra]  (frequenza = quanto spesso gioca nella storia) */
  const SOCI = [
    ["marco-rossi", "Marco Rossi", "esperto", "socio", "attivo", {padrino: true, freq: 9}],
    ["andrea-ferri", "Andrea Ferri", "esperto", "admin", "attivo", {padrino: true, freq: 6}],
    ["luca-bianchi", "Luca Bianchi", "esperto", "socio", "attivo", {freq: 8}],
    ["paolo-rossi", "Paolo Rossi", "intermedio", "socio", "attivo", {freq: 5}],
    ["matteo-conti", "Matteo Conti", "intermedio", "socio", "attivo", {freq: 6}],
    ["stefano-marini", "Stefano Marini", "esperto", "socio", "attivo", {freq: 7}],
    ["davide-greco", "Davide Greco", "intermedio", "socio", "attivo", {freq: 5}],
    ["roberto-villa", "Roberto Villa", "intermedio", "socio", "attivo", {freq: 4}],
    ["franco-testa", "Franco Testa", "esperto", "socio", "attivo", {freq: 6}],
    ["sergio-neri", "Sergio Neri", "intermedio", "socio", "attivo", {freq: 4}],
    ["elena-colombo", "Elena Colombo", "intermedio", "socio", "attivo", {freq: 3}],
    ["giorgio-ricci", "Giorgio Ricci", "esperto", "socio", "attivo", {freq: 5}],
    ["antonio-lombardi", "Antonio Lombardi", "intermedio", "socio", "attivo", {freq: 3}],
    ["claudio-moretti", "Claudio Moretti", "esperto", "admin", "attivo", {freq: 4}],
    ["fabio-barbieri", "Fabio Barbieri", "principiante", "socio", "attivo", {freq: 2}],
    ["simone-fontana", "Simone Fontana", "intermedio", "socio", "attivo", {freq: 3}],
    ["alessandro-santoro", "Alessandro Santoro", "intermedio", "socio", "attivo", {freq: 3}],
    ["marta-mariani", "Marta Mariani", "principiante", "socio", "attivo", {freq: 2}],
    ["enzo-rinaldi", "Enzo Rinaldi", "esperto", "socio", "attivo", {freq: 5}],
    ["pietro-caruso", "Pietro Caruso", "intermedio", "socio", "attivo", {freq: 3}],
    ["gianni-ferrara", "Gianni Ferrara", "esperto", "socio", "attivo", {freq: 4}],
    ["nicola-gatti", "Nicola Gatti", "intermedio", "socio", "attivo", {freq: 3}],
    ["walter-pellegrini", "Walter Pellegrini", "esperto", "socio", "attivo", {freq: 4}],
    ["bruno-palumbo", "Bruno Palumbo", "intermedio", "socio", "attivo", {freq: 2}],
    ["michele-fabbri", "Michele Fabbri", "intermedio", "socio", "attivo", {freq: 3}],
    ["luigi-benassi", "Luigi Benassi", "esperto", "socio", "attivo", {freq: 3}],
    ["carla-monti", "Carla Monti", "principiante", "socio", "attivo", {freq: 2}],
    ["tommaso-riva", "Tommaso Riva", "principiante", "socio", "attivo", {nuovo: 40, freq: 1}],
    ["nadia-cavalli", "Nadia Cavalli", "intermedio", "socio", "attivo", {nuovo: 25, freq: 1}],
    ["sara-pagani", "Sara Pagani", "principiante", "socio", "attesa", {}],
    ["ivan-zanotti", "Ivan Zanotti", "intermedio", "socio", "attesa", {}],
    ["ottavio-bassi", "Ottavio Bassi", "intermedio", "socio", "sospeso", {freq: 0}]
  ];
  const NON_SOCI = ["Carlo Mazza", "Renato Gentile", "Ugo Ferrari", "Dario Leone", "Massimo Bruni", "Vittorio Serra"];
  const OSPITI = [["Federico Zani", "Mirko Sala"], ["Lorenzo Pini", ""], ["Alberto Neri", "Giacomo Rota"]];
  const NOTE = ["Sono nuovo: cerco qualcuno per due partite all'Italiana", "Va bene qualsiasi specialità", "Allenamento ai 5 birilli, anche principianti",
    "Cerco un avversario per prepararmi al torneo sociale", ""];
  const UTENTI = {   /* chi si può impersonare dalla striscia «Demo» */
    socio: {uid: "marco-rossi", email: "marco.rossi@esempio.it", testo: "Marco Rossi", nota: "socio"},
    nuovo: {uid: "tommaso-riva", email: "tommaso.riva@esempio.it", testo: "Tommaso Riva", nota: "nuovo socio"},
    admin: {uid: "andrea-ferri", email: "andrea.ferri@esempio.it", testo: "Andrea Ferri", nota: "amministratore"},
    ospite: {uid: "ospite-demo", testo: "Ospite", nota: "senza registrazione", ospite: true}
  };
  const emailDi = id => id.replace("-", ".") + "@esempio.it";

  /* ================= date (ora di Roma), indipendenti da util.js ================= */
  const FMT = new Intl.DateTimeFormat("en-GB", {timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
  const parti = ms => Object.fromEntries(FMT.formatToParts(new Date(ms)).filter(x => x.type !== "literal").map(x => [x.type, Number(x.value)]));
  const oggiRoma = () => { const p = parti(Date.now()); return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`; };
  const msDi = (data, min) => {
    const [y, m, d] = data.split("-").map(Number), voluto = Date.UTC(y, m - 1, d, 0, min);
    let t = voluto;
    for(let i = 0; i < 2; i++){ const p = parti(t); t += voluto - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); }
    return t;
  };
  const piu = (data, n) => { const [y, m, d] = data.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const sett = d => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;
  const hhmm = m => String(Math.floor(m / 60)).padStart(2, "0") + String(m % 60).padStart(2, "0");
  const fasce = data => Object.entries(CONFIG.settimana[sett(data)] || {}).map(([id, f]) => ({id, ...f}));
  const apertura = (data, min, f) => f.apTipo === "sempre" ? msDi(piu(data, -CONFIG.giorniAvanti), 0) : msDi(piu(data, -(f.apGiorni || 0)), f.apOra || 0);

  /* generatore pseudo-casuale con seme: la storia è sempre la stessa */
  function rng(seme){
    let h = 1779033703 ^ seme.length;
    for(let i = 0; i < seme.length; i++){ h = Math.imul(h ^ seme.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  const attivi = SOCI.filter(s => s[4] === "attivo" || s[0] === "ottavio-bassi");
  const pesati = attivi.flatMap(s => Array(s[5].freq || 0).fill(s));
  const nomeSocio = id => (SOCI.find(s => s[0] === id) || [])[1];

  /* ================= una giornata di prenotazioni ================= */
  function giornata(data, r, futura){
    const oggi = oggiRoma(), adesso = Date.now(), fuori = {};
    const occupati = {};   /* uid → [[da, a]] per non far giocare uno in due posti */
    const libero = (uid, a, b) => !(occupati[uid] || []).some(([x, y]) => x < b && a < y);
    const segna = (uid, a, b) => (occupati[uid] = occupati[uid] || []).push([a, b]);
    const weekend = sett(data) >= 5, giorniAvanti = futura ? Math.round((msDi(data, 0) - msDi(oggi, 0)) / 864e5) : 0;
    let n = 0;
    for(let t = 1; t <= CONFIG.tavoli; t++){
      for(const f of fasce(data)){
        let m = f.da + Math.floor(r() * 3) * 30;
        while(m <= f.al){
          /* più gente la sera e nel fine settimana; meno sui biliardi in fondo e nei giorni lontani */
          let p = m >= ora(18) ? .7 : m >= ora(14) ? .46 : .3;
          if(weekend) p += .12;
          if(t >= 5) p -= .12;
          if(futura) p *= Math.max(.18, .9 - giorniAvanti * .2);
          const durate = [60, 90, 120, 120, 120, 120, 150, 180];
          let dur = durate[Math.floor(r() * durate.length)];
          dur = Math.min(dur, f.fine - m);
          if(dur < 60 || r() > p){ m += 30 * (1 + Math.floor(r() * 3)); continue; }
          const inizio = msDi(data, m), ap = apertura(data, m, f);
          if(futura && adesso < ap){ m += 30; continue; }
          const pren = {tavolo: t, min: m, durata: dur, inizio, fine: inizio + dur * 60000, apertura: ap, g: sett(data), f: f.id,
            creata: Math.min(adesso - 3600000, inizio - Math.floor(r() * 3 * 864e5) - 3600000)};
          const tipo = r();
          let tit;
          for(let i = 0; i < 6 && !tit; i++){ const c = pesati[Math.floor(r() * pesati.length)]; if(libero(c[0], m, m + dur)) tit = c; }
          if(!tit){ m += dur; continue; }
          pren.titolare = tit[0]; pren.titolareNome = tit[1]; pren.stato = "confermata";
          if(tipo < (futura ? .035 : .08)){
            const o = OSPITI[Math.floor(r() * OSPITI.length)];
            pren.titolare = "ospite-" + Math.floor(r() * 1e6); pren.titolareNome = o[0]; pren.daOspite = true;
            if(o[1]) pren.avversarioNome = o[1];
            if(futura && CONFIG.conferma !== "subito") pren.stato = "da_confermare";
          }else if(tipo < .2){ /* da solo */ }
          else if(tipo < .3) pren.avversarioNome = NON_SOCI[Math.floor(r() * NON_SOCI.length)], pren.ospite = r() < .5 || undefined;
          else{
            let avv;
            for(let i = 0; i < 6 && !avv; i++){ const c = pesati[Math.floor(r() * pesati.length)]; if(c[0] !== tit[0] && libero(c[0], m, m + dur)) avv = c; }
            if(avv){
              pren.avversario = avv[0]; pren.avversarioNome = avv[1]; segna(avv[0], m, m + dur);
              if(tipo > .86) pren.livello = tit[2];      /* era un «Cerco avversario» poi trovato */
            }
          }
          if(!pren.daOspite) segna(tit[0], m, m + dur);
          if(!futura && r() < .04) pren.stato = "annullata";
          if(pren.ospite === undefined) delete pren.ospite;
          fuori[data.replace(/-/g, "") + "t" + t + "m" + m + "x" + n++] = pren;
          m += dur + 30 * Math.floor(r() * 2.2);
        }
      }
    }
    return fuori;
  }

  /* richieste «Cerco avversario» aperte nei prossimi giorni (una di un nuovo socio, per il riquadro dei padrini) */
  function richiesteAperte(db, r){
    const oggi = oggiRoma(), voglio = [
      ["tommaso-riva", 0, 0], ["nadia-cavalli", 1, 1], ["giorgio-ricci", 2, 3], ["elena-colombo", 4, 1]
    ];
    voglio.forEach(([uid, giorniDopo, nota]) => {
      for(let g = giorniDopo; g < giorniDopo + 3; g++){
        const data = piu(oggi, g), fs = fasce(data).filter(f => f.apTipo === "sempre");
        if(!fs.length) continue;
        const f = fs[fs.length - 1];
        for(const m of [ora(18, 30), ora(19), ora(17), ora(20, 30), ora(16), ora(21)]){
          if(m < f.da || m > f.al || m + 120 > f.fine) continue;
          const inizio = msDi(data, m);
          if(inizio - 3 * 3600000 <= Date.now() + 1800000) continue;
          const giorno = db.prenotazioni[data] = db.prenotazioni[data] || {};
          /* a quell'ora Marco Rossi (l'utente della prima visita) dev'essere libero, così può rispondere «Gioco io» */
          if(Object.values(giorno).some(p => (p.titolare === IO_DEFAULT || p.avversario === IO_DEFAULT) && p.min < m + 120 && m < p.min + p.durata)) continue;
          const tav = [3, 4, 2, 1].find(t => !Object.values(giorno).some(p => p.tavolo === t && p.min < m + 120 && m < p.min + p.durata && ["aperta", "confermata", "da_confermare"].includes(p.stato)));
          if(!tav) continue;
          const s = SOCI.find(x => x[0] === uid);
          giorno["aperta-" + uid] = {tavolo: tav, min: m, durata: 120, inizio, fine: inizio + 7200000, apertura: apertura(data, m, f), g: sett(data), f: f.id,
            titolare: uid, titolareNome: s[1], stato: "aperta", livello: s[2], scade: inizio - 3 * 3600000, creata: Date.now() - Math.floor(r() * 7200000),
            ...(NOTE[nota] ? {nota: NOTE[nota]} : {})};
          return;
        }
      }
    });
  }

  /* caselle occupate (servono agli ospiti, che non vedono i nomi) */
  function rifaiSlot(db){
    const oggi = oggiRoma();
    db.slot = {};
    Object.entries(db.prenotazioni).forEach(([data, ps]) => {
      if(data < piu(oggi, -2)) return;
      Object.entries(ps || {}).forEach(([id, p]) => {
        if(!["aperta", "confermata", "da_confermare"].includes(p.stato)) return;
        for(let m = p.min; m < p.min + p.durata; m += 30) imposta(db, `slot/${data}/${p.tavolo}/${hhmm(m)}`, id);
      });
    });
  }

  function storia(){
    const oggi = oggiRoma(), pren = {};
    for(let i = NOMI_GIORNI; i >= 1; i--){ const d = piu(oggi, -i); pren[d] = giornata(d, rng("aurora-" + d), false); }
    return pren;
  }

  function nuovoDb(){
    const oggi = oggiRoma(), r = rng("aurora-oggi-" + oggi), db = {config: CONFIG, logo: "demo/aurora.png", soci: {}, privati: {}, prenotazioni: {}, slot: {}};
    SOCI.forEach(([id, nome, livello, ruolo, stato, x], i) => {
      db.soci[id] = {nome, livello, ruolo, stato, creato: msDi(piu(oggi, -(x.nuovo || 600 - i * 9)), ora(18))};
      if(x.nuovo) db.soci[id].nuovoFinoAl = piu(oggi, 60 - x.nuovo);
      if(x.padrino) db.soci[id].padrino = true;
      db.privati[id] = {email: emailDi(id)};
    });
    for(let i = 0; i <= CONFIG.giorniAvanti; i++){ const d = piu(oggi, i); db.prenotazioni[d] = giornata(d, rng("aurora-" + d), true); }
    richiesteAperte(db, r);
    /* locale aperto: chi non si iscrive da solo non resta in attesa; telefoni di chi ha prenotato senza registrarsi */
    if(CONFIG.modo !== "soci") Object.values(db.soci).forEach(s => { if(s.stato === "attesa") s.stato = "attivo"; });
    /* una richiesta di annullamento da far vedere all'amministratore */
    const domani = Object.entries(db.prenotazioni[piu(oggi, 1)] || {}).find(([, p]) => p.stato === "confermata" && !p.daOspite && p.titolare !== IO_DEFAULT);
    if(domani) domani[1].richiestaAnnullo = Date.now() - 5400000;
    db.contatti = {};
    Object.entries(db.prenotazioni).forEach(([d, ps]) => Object.entries(ps).forEach(([id, p]) => {
      if(p.daOspite) (db.contatti[d] = db.contatti[d] || {})[id] = {tel: "3" + (30 + Math.floor(r() * 60)) + " " + String(1000000 + Math.floor(r() * 8999999)).slice(0, 7)};
    }));
    return db;
  }

  /* ================= stato del database finto ================= */
  let DB = null, STORIA = null;
  function carica(){
    if(DB) return DB;
    const oggi = oggiRoma();
    let salvato = null;
    try{ salvato = JSON.parse(localStorage.getItem(DBKEY) || "null"); }catch(e){}
    DB = salvato && salvato.v === VERSIONE && salvato.giorno === oggi ? salvato.db : nuovoDb();
    STORIA = storia();
    Object.entries(STORIA).forEach(([d, ps]) => { if(!DB.prenotazioni[d]) DB.prenotazioni[d] = ps; });
    rifaiSlot(DB);
    salva();
    return DB;
  }
  function salva(){
    const oggi = oggiRoma(), copia = {...DB, prenotazioni: Object.fromEntries(Object.entries(DB.prenotazioni).filter(([d]) => d >= oggi))};
    try{ localStorage.setItem(DBKEY, JSON.stringify({v: VERSIONE, giorno: oggi, db: copia})); }catch(e){}
  }
  function leggi(percorso){
    let v = carica();
    for(const k of percorso.split("/").filter(Boolean)){ if(v == null || typeof v !== "object") return null; v = v[k]; }
    return v === undefined ? null : v;
  }
  function imposta(radice, percorso, valore){
    const ks = percorso.split("/").filter(Boolean);
    let n = radice;
    ks.slice(0, -1).forEach(k => { if(n[k] == null || typeof n[k] !== "object") n[k] = {}; n = n[k]; });
    if(valore === null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = valore;
  }
  const conOra = v => JSON.parse(JSON.stringify(v), (k, x) => x && typeof x === "object" && x[".sv"] === "timestamp" ? Date.now() : x);
  /* filtri di Firebase sulle chiavi: orderBy="$key", startAt, endAt, limitToLast */
  function filtra(v, q){
    if(!v || typeof v !== "object" || !q.get("orderBy")) return v;
    let ks = Object.keys(v).sort();
    const sa = q.get("startAt"), ea = q.get("endAt"), ll = q.get("limitToLast");
    if(sa) ks = ks.filter(k => k >= JSON.parse(sa));
    if(ea) ks = ks.filter(k => k <= JSON.parse(ea));
    if(ll) ks = ks.slice(-+ll);
    return Object.fromEntries(ks.map(k => [k, v[k]]));
  }
  /* scrittura di più percorsi: rifiutata se occupa una casella già presa da un'altra prenotazione (come le regole vere) */
  function scrivi(corpo){
    carica();
    corpo = conOra(corpo);
    for(const [p, v] of Object.entries(corpo))
      if(p.startsWith("slot/") && v !== null){ const c = leggi(p); if(c !== null && c !== v) return false; }
    Object.entries(corpo).forEach(([p, v]) => imposta(DB, p, v));
    salva();
    setTimeout(avvisaAscolti, 30);
    return true;
  }

  /* ================= ascolti in tempo reale finti ================= */
  const aperti = new Set();
  class FintoES{
    constructor(url){
      const u = new URL(url);
      this.percorso = decodeURIComponent(u.pathname).replace(/\.json$/, "").replace(/^\//, "");
      this.q = u.searchParams; this.ascoltatori = {}; this.chiuso = false;
      aperti.add(this);
      setTimeout(() => this.manda(), 80);
    }
    addEventListener(tipo, fn){ (this.ascoltatori[tipo] = this.ascoltatori[tipo] || []).push(fn); }
    manda(){
      if(this.chiuso) return;
      const data = JSON.stringify({path: "/", data: filtra(leggi(this.percorso), this.q)});
      (this.ascoltatori.put || []).forEach(fn => fn({data}));
    }
    close(){ this.chiuso = true; aperti.delete(this); }
  }
  function avvisaAscolti(){ aperti.forEach(es => es.manda()); }
  setInterval(() => aperti.forEach(es => (es.ascoltatori["keep-alive"] || []).forEach(fn => fn({}))), 25000);
  const ESvero = window.EventSource;
  window.EventSource = function(url, opz){ return String(url).includes(URL_DB) ? new FintoES(url) : new ESvero(url, opz); };

  /* ================= fetch finto: login (Identity Toolkit) e database (REST) ================= */
  const risposta = (corpo, stato = 200) => new Promise(res => setTimeout(() =>
    res(new Response(JSON.stringify(corpo), {status: stato, headers: {"Content-Type": "application/json"}})), 60 + Math.random() * 90));
  const gettone = (uid, email) => ({localId: uid, email: email || "", idToken: "demo", refreshToken: "demo-" + uid, expiresIn: "86400"});
  const fetchVero = window.fetch.bind(window);
  window.fetch = function(url, opz = {}){
    const s = String(url && url.url || url);
    if(s.includes("identitytoolkit.googleapis.com")){
      const metodo = s.split("accounts:")[1].split("?")[0], corpo = JSON.parse(opz.body || "{}");
      carica();
      if(metodo === "signInWithPassword"){
        const email = String(corpo.email || "").toLowerCase();
        const uid = Object.keys(DB.privati).find(id => (DB.privati[id].email || "").toLowerCase() === email);
        return uid ? risposta(gettone(uid, email)) : risposta({error: {message: "INVALID_LOGIN_CREDENTIALS"}}, 400);
      }
      if(metodo === "signUp"){
        if(!corpo.email) return risposta(gettone("ospite-" + Math.random().toString(36).slice(2, 9)));
        const email = String(corpo.email).toLowerCase();
        if(Object.values(DB.privati).some(x => (x.email || "").toLowerCase() === email)) return risposta({error: {message: "EMAIL_EXISTS"}}, 400);
        return risposta(gettone("nuovo-" + Math.random().toString(36).slice(2, 9), email));
      }
      return risposta({});                      /* sendOobCode: nessuna email parte davvero */
    }
    if(s.includes("securetoken.googleapis.com")) return risposta({id_token: "demo", refresh_token: "demo", expires_in: "86400"});
    if(s.includes(URL_DB)){
      const u = new URL(s), percorso = decodeURIComponent(u.pathname).replace(/\.json$/, "").replace(/^\//, "");
      if((opz.method || "GET").toUpperCase() === "PATCH")
        return scrivi(JSON.parse(opz.body)) ? risposta({}) : risposta({error: "Permission denied"}, 401);
      return risposta(filtra(leggi(percorso), u.searchParams));
    }
    return fetchVero(url, opz);
  };

  /* ================= utente della demo ================= */
  const SKEY = PREF + "sessione";
  function entraCome(chi){
    const u = UTENTI[chi];
    const s = {uid: u.uid, email: u.email || "", idToken: "demo", refreshToken: "demo", exp: Date.now() + 864e5 * 30};
    if(u.ospite){ s.uid = "ospite-demo-" + Math.random().toString(36).slice(2, 7); s.ospite = true; }
    try{ localStorage.setItem(SKEY, JSON.stringify(s)); localStorage.setItem(PREF + "visto", "1"); }catch(e){}
    location.reload();
  }
  /* tipo di locale (Impostazioni → Chi prenota), da provare dalla finestra «Cambia utente» */
  const LOCALI = {
    aperto: {testo: "Locale aperto", nota: "prenota chiunque, con nome e telefono", modo: "aperto", conferma: "subito"},
    soci: {testo: "Circolo con soci", nota: "prenotano i soci, gli ospiti da confermare", modo: "soci", conferma: "gestore"},
    banco: {testo: "Solo dal banco", nota: "i clienti guardano, prenota il gestore", modo: "banco", conferma: "gestore"}
  };
  function cambiaLocale(k){
    const l = LOCALI[k];
    carica();
    DB.config = {...DB.config, modo: l.modo, conferma: l.conferma};
    ["sara-pagani", "ivan-zanotti"].forEach(id => { if(DB.soci[id]) DB.soci[id].stato = l.modo === "soci" ? "attesa" : "attivo"; });
    Object.values(DB.prenotazioni).forEach(ps => Object.values(ps || {}).forEach(p => {
      if(p.daOspite && p.inizio > Date.now() && (p.stato === "confermata" || p.stato === "da_confermare")) p.stato = l.conferma === "subito" ? "confermata" : "da_confermare";
    }));
    salva();
    try{ localStorage.removeItem(PREF + "config"); }catch(e){}
    location.reload();
  }
  function ricomincia(){
    try{ Object.keys(localStorage).filter(k => k.startsWith(PREF)).forEach(k => localStorage.removeItem(k)); }catch(e){}
    location.reload();
  }
  /* prima visita: si entra subito come Marco Rossi, socio */
  try{
    if(!localStorage.getItem(PREF + "visto") && !localStorage.getItem(SKEY)){
      localStorage.setItem(SKEY, JSON.stringify({uid: IO_DEFAULT, email: UTENTI.socio.email, idToken: "demo", refreshToken: "demo", exp: Date.now() + 864e5 * 30}));
      localStorage.setItem(PREF + "visto", "1");
    }
  }catch(e){}

  /* ================= striscia «Demo» e scelta dell'utente ================= */
  const video = /[?&]video\b/.test(location.search);
  const CSS = `
  .demo-striscia{display:flex;align-items:center;gap:10px;padding:6px 14px;background:#2a2108;border-bottom:1px solid #6b5418;
    color:#ffe6a3;font:600 16px/1.25 "Barlow Condensed","Arial Narrow",sans-serif}
  .demo-striscia b{background:#f2c14e;color:#1b1503;border-radius:6px;padding:1px 8px;letter-spacing:.08em}
  .demo-striscia .demo-testo{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demo-striscia .corto{display:none}
  @media (max-width:600px){.demo-striscia .lungo{display:none}.demo-striscia .corto{display:inline}}
  .demo-striscia button{flex:none;padding:3px 12px}
  .demo-striscia button,.demo-scelta button{font:inherit;font-weight:700;border-radius:999px;border:1px solid #f2c14e;background:transparent;color:#ffe6a3;
    padding:5px 14px;cursor:pointer}
  .demo-scelta{display:grid;gap:10px;margin-bottom:12px}
  .demo-scelta .demo-bottoni{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
  .demo-scelta .demo-bottoni button{display:grid;text-align:left;padding:10px 14px;border-radius:12px;background:#13213a;color:var(--ink,#eef3fb);border-color:var(--line,#2a3a55)}
  .demo-scelta .demo-bottoni button span{color:var(--mute,#a3b3c9);font-weight:500;font-size:15px}
  .demo-scelta .demo-bottoni button.attuale{border-color:#f2c14e;box-shadow:0 0 0 2px rgba(242,193,78,.35)}
  #dlg-demo .meta{color:var(--mute,#a3b3c9)}`;
  function bottoni(){
    let attuale = null;
    try{ const s = JSON.parse(localStorage.getItem(SKEY) || "null"); if(s) attuale = s.ospite ? "ospite" : Object.keys(UTENTI).find(k => UTENTI[k].uid === s.uid); }catch(e){}
    return Object.entries(UTENTI).map(([k, u]) =>
      `<button type="button" data-demo="${k}" class="${k === attuale ? "attuale" : ""}"><b>${u.testo}</b><span>${notaUtente(k, u)}</span></button>`).join("");
  }
  function notaUtente(k, u){
    const modo = (carica().config || {}).modo;
    if(modo === "soci") return u.nota;
    return {socio: "cliente registrato", nuovo: "nuovo cliente", admin: "gestore", ospite: modo === "banco" ? "guarda cosa è libero" : "senza registrazione"}[k] || u.nota;
  }
  function bottoniLocale(){
    const modo = (carica().config || {}).modo;
    return Object.entries(LOCALI).map(([k, l]) =>
      `<button type="button" data-locale="${k}" class="${l.modo === modo ? "attuale" : ""}"><b>${l.testo}</b><span>${l.nota}</span></button>`).join("");
  }
  document.addEventListener("DOMContentLoaded", () => {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    document.title = "Demo · Pallino Prenota";
    /* finestra «Cambia utente» */
    const dlg = document.createElement("dialog");
    dlg.id = "dlg-demo";
    dlg.innerHTML = `<h3>Prova la demo come…</h3>
      <div class="demo-scelta"><div class="demo-bottoni">${bottoni()}</div></div>
      <h3>Tipo di locale</h3>
      <div class="demo-scelta"><div class="demo-bottoni">${bottoniLocale()}</div></div>
      <p class="meta">Il locale, le persone e le prenotazioni sono inventati. Quello che fai resta solo su questo dispositivo e ogni giorno la demo riparte da capo.</p>
      <div class="azioni" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" data-demo="ricomincia">Ricomincia da capo</button>
      <button class="btn primario" type="button" data-demo="chiudi">Chiudi</button></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", e => {
      const l = e.target.closest("[data-locale]");
      if(l) return cambiaLocale(l.dataset.locale);
      const b = e.target.closest("[data-demo]");
      if(!b) return;
      const k = b.dataset.demo;
      if(k === "chiudi") return dlg.close();
      if(k === "ricomincia") return ricomincia();
      entraCome(k);
    });
    if(!video){
      const s = document.createElement("div");
      s.className = "demo-striscia";
      s.innerHTML = `<b>DEMO</b><span class="demo-testo"><span class="lungo">Circolo inventato con 4 biliardi a birilli e 2 da pool: prova pure, i dati restano solo su questo dispositivo.</span><span class="corto">Circolo inventato</span></span>
        <button type="button">Cambia utente o locale</button>`;
      s.querySelector("button").addEventListener("click", () => dlg.showModal());
      document.body.insertBefore(s, document.body.firstChild);
    }
    /* nella pagina di accesso: entrata rapida senza password */
    const acc = document.getElementById("accesso");
    if(acc){
      const box = document.createElement("div");
      box.className = "pannello demo-scelta";
      box.innerHTML = `<p><b>Demo:</b> scegli con chi entrare, senza password.</p><div class="demo-bottoni">${bottoni()}</div>`;
      box.addEventListener("click", e => { const b = e.target.closest("[data-demo]"); if(b) entraCome(b.dataset.demo); });
      acc.insertBefore(box, acc.firstChild);
    }
  });
  window.DEMO_PRENOTA = {entraCome, ricomincia, db: () => carica()};
})();
