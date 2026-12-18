/* Pallino Prenota · pagine.js — Logo, nome e colore del circolo nelle pagine a parte (manuale, informativa privacy).
   Usa la copia salvata dall'app nel browser, poi rilegge config e logo dal database (sono pubblici). Richiede config.js. */
(function(){
  const metti = (c, logo) => {
    const nome = (c && c.nome || "").trim();
    document.querySelectorAll(".nome-circolo").forEach(e => e.textContent = nome || e.dataset.vuoto || "il circolo");
    document.querySelectorAll(".logo-circolo").forEach(i => i.src = logo || "img/pallino-prenota.svg");
    if(c && /^#[0-9a-fA-F]{6}$/.test(c.colore || "")) document.documentElement.style.setProperty("--home", c.colore);
  };
  let c = null, logo = null;
  try{ c = JSON.parse(localStorage.getItem(KEY + "config") || "null"); logo = localStorage.getItem(KEY + "logo"); }catch(e){}
  metti(c, logo);
  if(!FIREBASE || (typeof window !== "undefined" && window.DEMO)) return;     /* pagina generica o demo: niente database */
  const leggi = p => fetch(FIREBASE.databaseURL + "/" + p + ".json").then(r => r.ok ? r.json() : null).catch(() => null);
  Promise.all([leggi("config"), leggi("logo")]).then(([c2, l2]) => { if(c2 || l2) metti(c2, l2); });
})();
