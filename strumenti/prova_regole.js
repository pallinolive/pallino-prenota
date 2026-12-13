// Prova delle regole di Pallino Prenota: valuta le espressioni di regole_database.json (stesso testo, sintassi JS)
// contro prenotazioni costruite con le funzioni dell'app (util.js). Dati finti, nessun database vero.
const fs = require("fs"), vm = require("vm"), path = require("path");
const REPO = process.argv[2];
const ctx = {console, Intl, Date, Math, JSON, Object, Array, String, Number, Set, Infinity, document: {querySelector(){}, querySelectorAll(){ return []; }}};
vm.createContext(ctx);
for(const f of ["js/config.js", "js/util.js"]) vm.runInContext(fs.readFileSync(path.join(REPO, f), "utf8").replace(/^const /gm, "var ").replace(/^let /gm, "var "), ctx);

String.prototype.matches = function(r){ return r.test(String(this)); };
String.prototype.beginsWith = function(p){ return String(this).startsWith(p); };
class Snap{
  constructor(v){ this.v = v === undefined ? null : v; }
  child(p){ let v = this.v; for(const k of String(p).split("/").filter(Boolean)){ v = v && typeof v === "object" ? v[k] : undefined; } return new Snap(v); }
  val(){ return this.v === undefined ? null : this.v; }
  exists(){ return this.v !== null && this.v !== undefined; }
  hasChildren(ks){ return this.exists() && typeof this.v === "object" && ks.every(k => this.v[k] !== undefined && this.v[k] !== null); }
  isNumber(){ return typeof this.v === "number"; } isString(){ return typeof this.v === "string"; } isBoolean(){ return typeof this.v === "boolean"; }
}
const regole = JSON.parse(fs.readFileSync(path.join(REPO, "regole_database.json"), "utf8")).rules;
const WRITE = regole.prenotazioni.$data.$id[".write"];
const valuta = (expr, env) => Function("root", "newData", "data", "auth", "now", "$g", "$f", "return (" + expr + ");")(env.root, env.newData, env.data, env.auth, env.now, env.$g, env.$f);

// configurazione finta: lun–dom come B2P (mattino 21 sera prima, pomeriggio 9 stesso giorno),
// sabato invece "sempre" (7 giorni) e "mezzanotte"; domenica chiuso
const cfg = JSON.parse(JSON.stringify(ctx.CONFIG_PROPOSTA));
cfg.tavoli = 6; cfg.giorniAvanti = 7;
cfg.settimana[5] = {f0: {da: 540, al: 720, fine: 780, apTipo: "sempre"}, f1: {da: 900, al: 1320, fine: 1440, apTipo: "mezzanotte"}};
delete cfg.settimana[6];
ctx.CFG = ctx.normalizzaConfig(cfg);
const UID = "socio1";
const db = {config: cfg, soci: {[UID]: {nome: "Mario Rossi", stato: "attivo", ruolo: "socio"}}};

function prenota(data, min, durata, tavolo, extra = {}){
  const inizio = ctx.msRoma(data, min), f = ctx.fasciaDi(data, min);
  return {tavolo, min, durata, inizio, fine: inizio + durata * 60000, apertura: ctx.apreAlle(data, min, f), g: ctx.giornoSett(data), f: f ? f.id : "f0",
    titolare: UID, titolareNome: "Mario Rossi", stato: "confermata", ...extra};
}
function prova(nome, p, now, atteso){
  const ok = !!valuta(WRITE, {root: new Snap(db), newData: new Snap(p), data: new Snap(null), auth: {uid: UID, provider: "password"}, now});
  const app = now >= p.apertura && !!ctx.fasciaDi(new Date(p.inizio + 7200000).toISOString().slice(0, 10), p.min);
  console.log((ok === atteso ? "OK   " : "ERR  ") + nome + " → regole " + (ok ? "accettano" : "rifiutano"));
  return ok === atteso;
}
const ms = ctx.msRoma;
let tutto = true;
const T = (...a) => { tutto = prova(...a) && tutto; };
// 2026-12-15 martedì (inverno)
T("mar mattino 9:00, alle 21:00 del giorno prima", prenota("2026-12-15", 540, 120, 1), ms("2026-12-14", 1260), true);
T("mar mattino 9:00, alle 20:59 del giorno prima (troppo presto)", prenota("2026-12-15", 540, 120, 1), ms("2026-12-14", 1259), false);
T("mar pomeriggio 15:00, alle 9:00 stesso giorno", prenota("2026-12-15", 900, 120, 2), ms("2026-12-15", 540), true);
T("mar pomeriggio 15:00, alle 8:30 (troppo presto)", prenota("2026-12-15", 900, 120, 2), ms("2026-12-15", 510), false);
T("mar 12:30 per 4 ore (fine 16:30 entro le 24)", prenota("2026-12-15", 750, 240, 3), ms("2026-12-15", 600), true);
T("mar 22:00 per 2 ore (fine 24:00)", prenota("2026-12-15", 1320, 120, 1), ms("2026-12-15", 600), true);
T("mar 22:30 (dopo l'ultimo inizio)", {...prenota("2026-12-15", 1320, 60, 1), min: 1350, inizio: ms("2026-12-15", 1350), fine: ms("2026-12-15", 1410)}, ms("2026-12-15", 600), false);
T("mar 7:30 (prima del primo inizio)", {...prenota("2026-12-15", 480, 60, 1), min: 450, inizio: ms("2026-12-15", 450), fine: ms("2026-12-15", 510)}, ms("2026-12-15", 0), false);
T("biliardo 6 su 6", prenota("2026-12-15", 900, 60, 6), ms("2026-12-15", 600), true);
T("biliardo 7 su 6", prenota("2026-12-15", 900, 60, 7), ms("2026-12-15", 600), false);
T("giorno della settimana falso (g=5)", {...prenota("2026-12-15", 900, 60, 1), g: 5}, ms("2026-12-15", 600), false);
T("min non coerente con inizio", {...prenota("2026-12-15", 900, 60, 1), min: 930}, ms("2026-12-15", 600), false);
T("apertura anticipata di 1 giorno (truffa)", {...prenota("2026-12-15", 900, 60, 1), apertura: ms("2026-12-14", 540)}, ms("2026-12-14", 600), false);
T("prenotazione vecchia senza g/f", (() => { const p = prenota("2026-12-15", 900, 60, 1); delete p.g; delete p.f; return p; })(), ms("2026-12-15", 600), false);
// sabato 2026-12-19: "sempre" (7 giorni prima, da mezzanotte) e "mezzanotte"
T("sab 10:00 «sempre», 7 giorni prima", prenota("2026-12-19", 600, 120, 1), ms("2026-12-12", 0), true);
T("sab 10:00 «sempre», 8 giorni prima", prenota("2026-12-19", 600, 120, 1), ms("2026-12-11", 1439), false);
T("sab 11:30 per 2 ore oltre la fine della fascia (13:00)", prenota("2026-12-19", 690, 120, 1), ms("2026-12-15", 0), false);
T("sab 11:30 per 1,5 ore (fine 13:00)", prenota("2026-12-19", 690, 90, 1), ms("2026-12-15", 0), true);
T("sab 13:30 (fra le due fasce)", {...prenota("2026-12-19", 690, 30, 1), min: 810, inizio: ms("2026-12-19", 810), fine: ms("2026-12-19", 840)}, ms("2026-12-19", 0), false);
T("sab 16:00 «mezzanotte», alle 0:00", prenota("2026-12-19", 960, 120, 1), ms("2026-12-19", 0), true);
T("sab 16:00 «mezzanotte», la sera prima", prenota("2026-12-19", 960, 120, 1), ms("2026-12-18", 1430), false);
// domenica chiusa
T("dom 2026-12-20 (chiuso)", {...prenota("2026-12-15", 900, 60, 1), g: 6, f: "f0", min: 900, inizio: ms("2026-12-20", 900), fine: ms("2026-12-20", 960), apertura: ms("2026-12-20", 540)}, ms("2026-12-20", 600), false);
// cambio d'ora: 2027-03-28 domenica → usare lunedì 2027-03-29 mattino (apertura la sera del 28, dopo il cambio)
// e la notte del cambio: martedì 2026-10-27 dopo il ritorno all'ora solare (25 ottobre)
T("estate: mer 2027-07-14 mattino 9:00 dalle 21 del 13", prenota("2027-07-14", 540, 120, 1), ms("2027-07-13", 1260), true);
T("estate: mer 2027-07-14 pomeriggio 15:00 dalle 9", prenota("2027-07-14", 900, 120, 1), ms("2027-07-14", 540), true);
T("lun 2027-03-29 mattino (giorno dopo il cambio d'ora)", prenota("2027-03-29", 540, 120, 1), ms("2027-03-28", 1260), true);
T("lun 2026-10-26 mattino (giorno dopo il ritorno all'ora solare)", prenota("2026-10-26", 540, 120, 1), ms("2026-10-25", 1260), true);
T("sab 2027-04-03 «sempre» 7 giorni prima, a cavallo del cambio d'ora", prenota("2027-04-03", 600, 60, 1), ms("2027-03-27", 0), true);
// cerco avversario: scadenza 3 ore prima
T("cerco avversario, scade 3 h prima", prenota("2026-12-15", 1200, 120, 1, {stato: "aperta", scade: ms("2026-12-15", 1020), livello: "intermedio"}), ms("2026-12-15", 600), true);
// regole della configurazione
const C = regole.config;
const vcfg = c => {
  let ok = valuta(C[".validate"], {newData: new Snap(c)});
  for(const [k, v] of Object.entries(c)){
    const r = C[k] || C.$altro;
    if(k === "settimana"){
      for(const [g, fsx] of Object.entries(v)){ ok = ok && valuta(r.$g[".validate"], {newData: new Snap(fsx), $g: g});
        for(const [fid, fx] of Object.entries(fsx)){ ok = ok && valuta(r.$g.$f[".validate"], {newData: new Snap(fx), $f: fid});
          for(const [kk, vv] of Object.entries(fx)) ok = ok && valuta((r.$g.$f[kk] || r.$g.$f.$altro)[".validate"] + "", {newData: new Snap(vv)}); } }
    }else ok = ok && (r[".validate"] === false ? false : valuta(r[".validate"], {newData: new Snap(v)}));
  }
  return !!ok;
};
const t2 = (n, c, a) => { const ok = vcfg(c); console.log((ok === a ? "OK   " : "ERR  ") + n + " → " + (ok ? "valida" : "rifiutata")); tutto = tutto && ok === a; };
t2("configurazione di prova", cfg, true);
t2("configurazione proposta (nome vuoto)", JSON.parse(JSON.stringify(ctx.CONFIG_PROPOSTA)), true);
t2("configurazione proposta senza nome vuoto", (() => { const c = JSON.parse(JSON.stringify(ctx.CONFIG_PROPOSTA)); delete c.nome; return c; })(), true);
t2("13 biliardi", {...cfg, tavoli: 13}, false);
t2("colore non valido", {...cfg, colore: "blu"}, false);
t2("fascia con fine prima dell'ultimo inizio", {...cfg, settimana: {0: {f0: {da: 600, al: 900, fine: 900, apTipo: "mezzanotte"}}}}, false);
t2("ora non a mezz'ora", {...cfg, settimana: {0: {f0: {da: 610, al: 900, fine: 1440, apTipo: "mezzanotte"}}}}, false);
t2("campo sconosciuto", {...cfg, extra: 1}, false);
console.log(tutto ? "\nTUTTE LE PROVE SUPERATE" : "\nCI SONO ERRORI");
process.exit(tutto ? 0 : 1);
