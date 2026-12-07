// Konto gracza Crown & Soil (konto.html): logowanie e-mailem i hasłem (Supabase), „Połącz z grą” kodem z /strona,
// „Moje postacie” z danymi z serwera gry (kopia – serwer wysyła ją przy zapisie postaci), widok ekipy (ranga od Administratora).
// Strona tylko czyta. Reguły dostępu pilnuje baza (RLS): gracz widzi tylko postacie swojego konta gry.
"use strict";

// Adres projektu i klucz PUBLICZNY (publishable) – mogą być jawne; dostęp do danych pilnują reguły w bazie.
const SUPABASE_URL = "https://jceqqiqjpoawuwbwuchm.supabase.co";
const SUPABASE_KEY = "sb_publishable_HgHDzdKU965ZlXn-w-v3tg_wwWScHLM";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = String(txt); return e; };
const grosze = (n) => (Number(n) || 0).toLocaleString("pl-PL") + " gr";
const dataPl = (t, zGodzina = true) => {
  if (!t) return "–";
  const d = typeof t === "number" ? new Date(t * 1000) : new Date(t);
  if (isNaN(d)) return "–";
  return d.toLocaleString("pl-PL", zGodzina ? { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "long", year: "numeric" });
};
const RZYM = ["", "I", "II", "III", "IV"];

// ---------- menu (telefon) ----------
const burger = $("burger"), menu = $("menu");
burger.addEventListener("click", () => { const o = menu.classList.toggle("otwarte"); burger.setAttribute("aria-expanded", o); });

// ---------- komunikaty ----------
let komT = null;
function komunikat(t, blad = false, ms = 9000) {
  const k = $("komunikat");
  k.textContent = t; k.classList.toggle("blad", blad); k.hidden = !t;
  clearTimeout(komT);
  if (t && ms) komT = setTimeout(() => { k.hidden = true; }, ms);
  if (t) k.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
const BLEDY = {
  invalid_credentials: "Zły e-mail albo hasło.",
  email_not_confirmed: "Najpierw potwierdź adres e-mail – kliknij link w wiadomości od nas (sprawdź też spam).",
  user_already_exists: "Konto z tym adresem już istnieje. Zaloguj się albo użyj „Nie pamiętam hasła”.",
  email_exists: "Konto z tym adresem już istnieje. Zaloguj się albo użyj „Nie pamiętam hasła”.",
  weak_password: "Hasło jest za słabe – użyj co najmniej 8 znaków, najlepiej liter i cyfr.",
  same_password: "Nowe hasło musi być inne niż obecne.",
  over_email_send_rate_limit: "Wysłaliśmy już wiadomość przed chwilą. Spróbuj ponownie za kilka minut.",
  over_request_rate_limit: "Za dużo prób. Spróbuj ponownie za kilka minut.",
  email_address_invalid: "Ten adres e-mail nie wygląda na prawidłowy.",
  validation_failed: "Sprawdź adres e-mail i hasło.",
  otp_expired: "Link wygasł albo był już użyty. Poproś o nowy.",
};
const bladPl = (e) => (e && (BLEDY[e.code] || (e.message && /fetch|network/i.test(e.message) && "Brak połączenia z serwerem kont. Spróbuj za chwilę."))) || ("Coś poszło nie tak" + (e && e.message ? ": " + e.message : "."));

// ---------- start ----------
if (!SUPABASE_URL || !SUPABASE_KEY || !window.supabase) {
  $("ladowanie").textContent = "Konta graczy uruchomimy wkrótce.";
  throw new Error("brak ustawień Supabase");
}
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const ADRES = location.origin + location.pathname;

function pokaz(widok) {
  $("ladowanie").hidden = true;
  for (const id of ["brama", "nowe-haslo", "panel"]) $(id).hidden = id !== widok;
}

// błąd z linku w mailu (np. wygasły) – w adresie po #
(() => {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("error")) { komunikat(BLEDY[h.get("error_code")] || "Link z wiadomości nie zadziałał: " + (h.get("error_description") || h.get("error")), true, 0); history.replaceState(null, "", ADRES); }
})();

// ---------- zakładki logowania ----------
const zakl = ["z-logowanie", "z-rejestracja", "z-reset"].map($);
function zakladka(b) {
  zakl.forEach((z) => { const on = z === b; z.setAttribute("aria-selected", on); z.tabIndex = on ? 0 : -1; $(z.getAttribute("aria-controls")).hidden = !on; });
}
zakl.forEach((b, i) => {
  b.addEventListener("click", () => zakladka(b));
  b.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = zakl[(i + d + zakl.length) % zakl.length]; n.focus(); zakladka(n); });
});
const zajety = async (form, fn) => {
  const b = form.querySelector('button[type="submit"]');
  b.disabled = true;
  try { await fn(); } finally { b.disabled = false; }
};
const hasla = (f) => {
  const a = f.haslo.value, b = f.haslo2 ? f.haslo2.value : a;
  if (a.length < 8) { komunikat("Hasło musi mieć co najmniej 8 znaków.", true); return null; }
  if (a !== b) { komunikat("Hasła się różnią – wpisz to samo hasło dwa razy.", true); return null; }
  return a;
};

$("f-logowanie").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  zajety(f, async () => {
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.haslo.value });
    if (error) return komunikat(bladPl(error), true);
    komunikat("");
  });
});
$("f-rejestracja").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const h = hasla(f); if (!h) return;
  zajety(f, async () => {
    const { data, error } = await sb.auth.signUp({ email: f.email.value.trim(), password: h, options: { emailRedirectTo: ADRES } });
    if (error) return komunikat(bladPl(error), true);
    if (data && data.session) return;   // potwierdzanie maili wyłączone – od razu zalogowany
    komunikat("Sprawdź skrzynkę " + f.email.value.trim() + " – wysłaliśmy link potwierdzający (zajrzyj też do spamu). Po kliknięciu wrócisz tutaj zalogowany.", false, 0);
    f.reset();
  });
});
$("f-reset").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  zajety(f, async () => {
    const { error } = await sb.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: ADRES });
    if (error) return komunikat(bladPl(error), true);
    komunikat("Jeśli konto z tym adresem istnieje, wysłaliśmy link do ustawienia nowego hasła.", false, 0);
  });
});
async function ustawHaslo(f) {
  const h = hasla(f); if (!h) return false;
  const { error } = await sb.auth.updateUser({ password: h });
  if (error) { komunikat(bladPl(error), true); return false; }
  f.reset();
  komunikat("Hasło zapisane.");
  return true;
}
$("f-nowe-haslo").addEventListener("submit", (e) => { e.preventDefault(); const f = e.currentTarget; zajety(f, async () => { if (await ustawHaslo(f)) { odzyskiwanie = false; wczytajPanel(); } }); });
$("f-zmien-haslo").addEventListener("submit", (e) => { e.preventDefault(); const f = e.currentTarget; zajety(f, () => ustawHaslo(f)); });

$("wyloguj").addEventListener("click", async () => { await sb.auth.signOut(); komunikat("Wylogowano."); });

// ---------- połącz z grą ----------
// 7.12 (właściciel: „jakby można było to skopiować”): wklejony kod w każdej postaci – „K7M-42Q”, „k7m 42q”, „K7M42Q” albo cała
// linia z czatu („Kod do strony: K7M-42Q (ważny 10 minut)…”) – zostaje sam kod. Znaki kodu jak w grze: bez I, L, O, 0, 1.
const ZN_KODU = "[A-HJKMNP-Z2-9]";
function samKod(t) {
  const T = String(t || "").toUpperCase();
  const m = T.match(new RegExp("(" + ZN_KODU + "{3})-(" + ZN_KODU + "{3})(?![A-Z0-9])"))
    || T.match(new RegExp("(?:^|[^A-Z0-9])(" + ZN_KODU + "{3})\\s?(" + ZN_KODU + "{3})(?![A-Z0-9])"));
  return m ? m[1] + m[2] : T.replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
const ladnyKod = (c) => (c.length > 3 ? c.slice(0, 3) + "-" + c.slice(3) : c);
$("kod").addEventListener("input", (e) => { e.target.value = ladnyKod(samKod(e.target.value)); });
// przycisk „Wklej” – tylko tam, gdzie przeglądarka pozwala czytać schowek (zapyta o zgodę)
if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
  const b = $("wklej");
  b.hidden = false;
  b.addEventListener("click", async () => {
    try {
      const c = samKod(await navigator.clipboard.readText());
      if (c.length !== 6) return komunikat("W schowku nie ma kodu z gry. W grze wpisz /strona i kliknij „Kopiuj kod”.", true);
      $("kod").value = ladnyKod(c);
      $("f-kod").querySelector('button[type="submit"]').focus();
    } catch (e) { komunikat("Przeglądarka nie dała dostępu do schowka – kliknij w pole kodu i naciśnij Ctrl+V.", true); }
  });
}
$("f-kod").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const kod = f.kod.value.replace(/[^A-Za-z0-9]/g, "");
  if (kod.length !== 6) return komunikat("Kod ma 6 znaków, np. K7M-42Q. Dostaniesz go w grze po wpisaniu /strona.", true);
  zajety(f, async () => {
    const { data, error } = await sb.rpc("polacz_z_gra", { kod });
    if (error) return komunikat(bladPl(error), true);
    if (!data || !data.ok) return komunikat((data && data.blad) || "Nie udało się połączyć.", true);
    f.reset();
    komunikat("Konto połączone z grą. Witaj w księdze!");
    wczytajPanel();
  });
});
$("odlacz").addEventListener("click", async () => {
  if (!confirm("Odłączyć konto strony od konta gry? Dane postaci znikną ze strony, w grze nic się nie zmieni. Połączysz je znowu kodem z /strona.")) return;
  const { error } = await sb.rpc("odlacz_od_gry");
  if (error) return komunikat(bladPl(error), true);
  komunikat("Konto odłączone od gry.");
  wczytajPanel();
});
$("usun").addEventListener("click", async () => {
  if (!confirm("Usunąć konto na stronie? Tego nie da się cofnąć. Postacie w grze zostają.")) return;
  const { data, error } = await sb.rpc("usun_moje_konto");
  if (error || !data || !data.ok) return komunikat(error ? bladPl(error) : (data && data.blad) || "Nie udało się usunąć konta.", true);
  await sb.auth.signOut();
  komunikat("Konto strony usunięte.");
});

// ---------- karta postaci ----------
const KAT = {
  MeleeWeapon: "Broń", MissileWeapon: "Łuki i kusze", Ammo: "Amunicja", Armor: "Ubiór i pancerz", Helmet: "Ubiór i pancerz", Hood: "Ubiór i pancerz",
  Food: "Jedzenie i picie", Herb: "Zioła", Alchemy: "Mikstury", Potion: "Mikstury", CraftingMaterial: "Materiały", Document: "Listy i dokumenty",
  Key: "Klucze", Misc: "Różne", Tool: "Narzędzia",
};
const KAT_KOL = ["Broń", "Łuki i kusze", "Amunicja", "Ubiór i pancerz", "Narzędzia", "Materiały", "Zioła", "Mikstury", "Jedzenie i picie", "Listy i dokumenty", "Klucze", "Różne", "Inne"];

function blok(tytul, opis, szeroki) {
  const b = el("section", "blok pergamin" + (szeroki ? " szeroki" : ""));
  const h = el("h3", null, tytul);
  if (opis) h.append(el("small", null, opis));
  b.append(h);
  return b;
}
const przewin = (t) => { const d = el("div", "przewin"); d.append(t); return d; };
function dane(pary) {
  const dl = el("dl", "dane");
  for (const [k, v] of pary) { if (v === undefined || v === null || v === "") continue; dl.append(el("dt", null, k), el("dd", null, v)); }
  return dl;
}
// ikony: ikony/mapa.json (nazwa przedmiotu albo GUID → plik), pliki ikony/<plik>.webp – tools/strona/ikony.py w repo serwera
let MAPA = {};
let mapaObietnica = null;
const wczytajMape = () => (mapaObietnica = mapaObietnica || fetch("ikony/mapa.json?v=1").then((r) => r.ok ? r.json() : {}).catch(() => ({})).then((m) => { MAPA = m || {}; }));
function ikona(p) {
  const s = el("span", "ik");
  const plik = p.ik && (MAPA[p.ik] || MAPA[String(p.ik).toLowerCase()]);
  if (plik) {
    const img = el("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    img.src = "ikony/" + encodeURIComponent(plik) + ".webp";
    img.addEventListener("error", () => { img.remove(); s.append(el("span", null, (p.n || "?").slice(0, 1))); }, { once: true });
    s.append(img);
  } else s.append(el("span", null, (p.n || "?").slice(0, 1)));
  return s;
}

function rysujPostac(cel, w, korony) {
  cel.replaceChildren();
  const k = w.karta || {};
  const siatka = el("div", "postac");
  siatka.append(el("p", "stan-z", "Stan z " + dataPl(w.aktualizacja) + (k.w_grze ? " · postać jest teraz w grze" : "")));

  // karta
  const b1 = blok(((k.imie || "") + " " + (k.nazwisko || "")).trim() || "Postać", k.zawod || "");
  b1.append(dane([["Wiek", k.wiek ? k.wiek + " lat" : ""], ["Zawód", k.zawod], ["Utworzona", dataPl(k.utworzona, false)], ["Ostatnio w grze", k.w_grze ? "teraz" : dataPl(k.ostatnio)]]));
  if (k.historia) b1.append(el("p", "historia", k.historia));
  siatka.append(b1);

  // majątek
  const m = k.majatek || {};
  const b2 = blok("Majątek");
  const kw = el("div", "kwoty");
  for (const [n, v] of [["sakiewka", grosze(m.grosze)], ["u lichwiarza", grosze(m.lichwiarz)], ["korony konta", (Number(korony) || 0).toLocaleString("pl-PL")]]) { const d = el("div"); d.append(el("b", null, v), el("span", null, n)); kw.append(d); }
  b2.append(kw);
  if ((m.domy || []).length) {
    const t = el("table", "tabela");
    const tr = el("tr"); for (const n of ["Dom", "Gdzie", "Utrzymanie", "Opłacony do"]) tr.append(el("th", null, n));
    t.append(tr);
    for (const d of m.domy) {
      const r = el("tr");
      r.append(el("td", null, d.n + (d.typ ? " (" + d.typ.toLowerCase() + ")" : "")), el("td", null, d.miasto || "–"), el("td", null, d.utrz ? grosze(d.utrz) + "/tydz." : "–"), el("td", null, d.oplacone ? dataPl(d.oplacone, false) : "–"));
      t.append(r);
    }
    b2.append(przewin(t));
  } else b2.append(el("p", "uwaga", "Brak domu."));
  siatka.append(b2);

  // fachy i rzemiosła
  const b3 = blok("Fachy i rzemiosła", "poziom 0–100");
  const fl = el("ul", "fachy-lista");
  for (const f of k.fachy || []) {
    const li = el("li", "fach");
    const w1 = el("div", "wiersz");
    w1.append(el("b", null, f.n));
    if (f.glowny) w1.append(el("span", "znaczek", f.typ === "rzemioslo" ? "rzemiosło główne" : "fach główny"));
    if (f.pomoc) w1.append(el("span", "znaczek szary", "pomocnicze"));
    if (f.mistrz) w1.append(el("span", "znaczek zloty", "majstersztyk"));
    w1.append(el("span", "poz", f.poz + ". poz."));
    li.append(w1);
    const p = el("div", "pasek"); const i = el("i"); i.style.width = (f.nast ? Math.min(100, Math.round(100 * (f.pd || 0) / f.nast)) : 100) + "%"; p.append(i);
    li.append(p);
    li.append(el("small", null, (f.stopien ? f.stopien + " · " : "") + (f.nast ? (f.pd || 0) + " / " + f.nast + " PD do następnego poziomu" : "najwyższy poziom")));
    fl.append(li);
  }
  if (!fl.children.length) b3.append(el("p", "uwaga", "Postać nie zaczęła jeszcze żadnego fachu."));
  else b3.append(fl);
  b3.classList.add("szeroki");
  siatka.append(b3);

  // miasta
  const mi = k.miasta || {};
  const b4 = blok("Miasta", mi.meldunek ? "zameldowany: " + mi.meldunek : "bez meldunku");
  const t4 = el("table", "tabela");
  const h4 = el("tr"); for (const n of ["Miasto", "Stopień", "Uznanie", "Reputacja"]) h4.append(el("th", null, n));
  t4.append(h4);
  for (const c of mi.lista || []) {
    const r = el("tr", c.meldunek ? "moje" : null);
    const rep = el("div", "rep" + ((c.rep ?? 50) < 0 ? " zle" : ""));
    const os = el("span", "os"); const i = el("i");
    const v = Math.max(-100, Math.min(100, Number(c.rep ?? 50)));
    i.style.left = (v >= 0 ? 50 : 50 + v / 2) + "%"; i.style.width = Math.abs(v) / 2 + "%"; i.style.background = v >= 0 ? "linear-gradient(90deg,#8a6427,#d6ad5c)" : "linear-gradient(90deg,#a11d12,#d0675a)";
    os.append(i); rep.append(os, el("b", null, v));
    rep.title = v < 0 ? "źle widziany" : "reputacja od −100 do 100, start 50";
    const tdRep = el("td"); tdRep.append(rep);
    r.append(el("td", null, c.m), el("td", null, c.stopien || "Przybysz"), el("td", null, (c.uznanie || 0).toLocaleString("pl-PL")), tdRep);
    t4.append(r);
  }
  b4.append(przewin(t4));
  b4.classList.add("szeroki");
  siatka.append(b4);

  // ekwipunek
  const ekw = k.ekwipunek || [];
  const b5 = blok("Ekwipunek", ekw.length ? ekw.length + " rzeczy" : "");
  const grupy = {};
  for (const p of ekw) { const g = KAT[p.kat] || "Inne"; (grupy[g] = grupy[g] || []).push(p); }
  for (const g of KAT_KOL) {
    if (!grupy[g]) continue;
    const sek = el("div", "ekw-grupa");
    sek.append(el("h4", null, g));
    const ul = el("ul", "ekw");
    grupy[g].sort((a, b) => (b.zal ? 1 : 0) - (a.zal ? 1 : 0) || a.n.localeCompare(b.n, "pl"));
    for (const p of grupy[g]) {
      const li = el("li", p.zal ? "zal" : null);
      const op = el("span", "op");
      op.append(el("b", null, p.n + (p.ile > 1 ? " ×" + p.ile : "")));
      const info = [p.zal ? "na sobie" : "", p.jak && RZYM[p.jak] ? "jakość " + RZYM[p.jak] : "", p.stan !== undefined && p.stan !== null && p.stan < 100 ? "stan " + p.stan + "%" : ""].filter(Boolean).join(" · ");
      if (info) op.append(el("small", null, info));
      li.title = p.n;
      li.append(ikona(p), op);
      ul.append(li);
    }
    sek.append(ul);
    b5.append(sek);
  }
  if (!ekw.length) b5.append(el("p", "uwaga", "Pusty ekwipunek (albo serwer jeszcze go nie zapisał)."));
  b5.classList.add("szeroki");
  siatka.append(b5);

  // znajomości
  const zn = k.znajomosci || [];
  const b6 = blok("Znajomości", "pod imieniem, pod jakim postać ich zna");
  if (zn.length) { const ul = el("ul", "znajomi"); for (const z of zn) ul.append(el("li", null, z.n)); b6.append(ul); }
  else b6.append(el("p", "uwaga", "Postać nie poznała jeszcze nikogo."));
  b6.classList.add("szeroki");
  siatka.append(b6);

  cel.append(siatka);
}

function wyborPostaci(nav, cel, wiersze, korony) {
  nav.replaceChildren();
  wiersze.sort((a, b) => (a.karta.id || a.id) - (b.karta.id || b.id));
  const przyciski = wiersze.map((w) => {
    const b = el("button");
    b.type = "button";
    if (w.karta.w_grze) { const k = el("span", "kropka"); k.title = "w grze"; b.append(k); }
    b.append(document.createTextNode(((w.karta.imie || "") + " " + (w.karta.nazwisko || "")).trim() || "Postać #" + w.id));
    b.addEventListener("click", () => { przyciski.forEach((x) => x.setAttribute("aria-pressed", x === b)); rysujPostac(cel, w, korony); });
    nav.append(b);
    return b;
  });
  if (przyciski.length) { const wGrze = wiersze.findIndex((w) => w.karta.w_grze); przyciski[wGrze >= 0 ? wGrze : 0].click(); }
}

// ---------- panel ----------
let odzyskiwanie = /type=recovery/.test(location.hash);   // link „Nie pamiętam hasła” z maila
let wczytuje = false;
async function wczytajPanel() {
  if (wczytuje) return;
  wczytuje = true;
  try {
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { pokaz("brama"); return; }
    if (odzyskiwanie) { pokaz("nowe-haslo"); return; }
    pokaz("panel");
    $("kto").textContent = user.email || "";
    await wczytajMape();
    const [pol, ekipa] = await Promise.all([
      sb.from("polaczenia").select("konto, od").eq("user_id", user.id).maybeSingle(),
      sb.rpc("czy_ekipa"),
    ]);
    if (pol.error) throw pol.error;
    const konto = pol.data && pol.data.konto;
    $("polacz").hidden = !!konto;
    $("moje").hidden = !konto;
    $("odlacz").hidden = !konto;
    $("stan-polaczenia").textContent = konto ? "Połączone od " + dataPl(pol.data.od) + "." : "Konto strony nie jest połączone z grą.";
    if (konto) {
      const [ko, po] = await Promise.all([
        sb.from("konta").select("korony, ranga_nazwa, test").eq("konto", konto).maybeSingle(),
        sb.from("postacie").select("id, karta, aktualizacja").eq("konto", konto),
      ]);
      if (po.error) throw po.error;
      const wiersze = po.data || [];
      $("brak-postaci").hidden = wiersze.length > 0;
      if (ko.data && ko.data.ranga_nazwa && ko.data.ranga_nazwa !== "Gracz") $("kto").textContent = (user.email || "") + " · " + ko.data.ranga_nazwa;
      wyborPostaci($("wybor"), $("postac"), wiersze, ko.data && ko.data.korony);
    }
    $("ekipa").hidden = !ekipa.data;
    if (ekipa.data) wczytajEkipe(konto);
  } catch (e) {
    komunikat(bladPl(e), true, 0);
  } finally {
    wczytuje = false;
  }
}

// ---------- ekipa: wszystkie postacie ----------
let ekipaDane = [];
async function wczytajEkipe(mojeKonto) {
  const [po, ko, pol] = await Promise.all([
    sb.from("postacie").select("id, konto, karta, aktualizacja"),
    sb.from("konta").select("konto, korony, ranga_nazwa, test"),
    sb.from("polaczenia").select("konto"),
  ]);
  if (po.error) return komunikat(bladPl(po.error), true);
  const konta = new Map((ko.data || []).map((k) => [k.konto, k]));
  const polaczone = new Set((pol.data || []).map((p) => p.konto));
  const grupy = new Map();
  for (const w of po.data || []) { if (!grupy.has(w.konto)) grupy.set(w.konto, []); grupy.get(w.konto).push(w); }
  ekipaDane = [...grupy.entries()].map(([k, l]) => ({ konto: k, info: konta.get(k) || {}, polaczone: polaczone.has(k), moje: k === mojeKonto, postacie: l }));
  ekipaDane.sort((a, b) => (a.info.test ? 1 : 0) - (b.info.test ? 1 : 0) || nazwa(a.postacie[0]).localeCompare(nazwa(b.postacie[0]), "pl"));
  rysujEkipe();
}
const nazwa = (w) => (((w.karta || {}).imie || "") + " " + ((w.karta || {}).nazwisko || "")).trim() || "Postać #" + w.id;
function rysujEkipe() {
  const q = $("szukaj").value.trim().toLowerCase();
  const lista = $("lista-ekipy");
  lista.replaceChildren();
  let ile = 0;
  for (const g of ekipaDane) {
    const pas = g.postacie.filter((w) => !q || nazwa(w).toLowerCase().includes(q));
    if (!pas.length) continue;
    ile += pas.length;
    const d = el("div", "konto-ekipy");
    const n = el("div", "naglowek-konta");
    n.append(el("span", null, (g.info.test ? "serwer testowy · " : "") + (g.polaczone ? "połączone ze stroną" : "bez konta strony") + (g.info.ranga_nazwa && g.info.ranga_nazwa !== "Gracz" ? " · " + g.info.ranga_nazwa : "")));
    if (g.polaczone && !g.moje) {
      const b = el("button", "maly", "Rozłącz");
      b.type = "button";
      b.title = "Rozłącza konto strony od tego konta gry (np. gracz zgubił dostęp do maila)";
      b.addEventListener("click", async () => {
        if (!confirm("Rozłączyć konto strony od tego konta gry? Gracz połączy je znowu kodem z /strona.")) return;
        const { data, error } = await sb.rpc("ekipa_odlacz", { konto_gry: g.konto });
        if (error || !data || !data.ok) return komunikat(error ? bladPl(error) : (data && data.blad) || "Nie udało się.", true);
        komunikat("Rozłączono."); wczytajEkipe();
      });
      n.append(b);
    }
    d.append(n);
    for (const w of pas) {
      const b = el("button", "p", nazwa(w) + (w.karta.w_grze ? " · w grze" : ""));
      b.type = "button";
      b.addEventListener("click", () => { rysujPostac($("postac-ekipy"), w, g.info.korony); $("postac-ekipy").scrollIntoView({ behavior: "smooth", block: "start" }); });
      d.append(b);
    }
    lista.append(d);
  }
  if (!ile) lista.append(el("p", "pusto", q ? "Nikogo o takim imieniu." : "Serwer nie przysłał jeszcze żadnych postaci."));
}
$("szukaj").addEventListener("input", rysujEkipe);

// ---------- stan logowania ----------
sb.auth.onAuthStateChange((zdarzenie, sesja) => {
  if (zdarzenie === "PASSWORD_RECOVERY") { odzyskiwanie = true; pokaz("nowe-haslo"); komunikat("Ustaw nowe hasło."); return; }
  if (location.hash.includes("access_token")) history.replaceState(null, "", ADRES);
  if (zdarzenie === "SIGNED_OUT" || !sesja) { pokaz("brama"); return; }
  if (zdarzenie === "SIGNED_IN" || zdarzenie === "INITIAL_SESSION" || zdarzenie === "USER_UPDATED") setTimeout(wczytajPanel, 0);
});
