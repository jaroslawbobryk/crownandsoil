// Konto gracza Crown & Soil (konto.html): logowanie loginem i hasłem z gry (14.12 – konto strony zakłada serwer gry, blok SLM;
// strona liczy skrót PBKDF2 hasła w przeglądarce i loguje przez rpc zaloguj_z_gry), dawne konta e-mail – adres w polu loginu
// i „Połącz z grą” kodem z /strona; „Moje postacie” z danymi z serwera gry (kopia), mapa na żywo (js/mapa.js), widok ekipy.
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
  invalid_credentials: "Zły login albo hasło.",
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

// ---------- logowanie: login i hasło z gry (14.12, karta „Login i hasło z gry”) ----------
// Skrót jak na serwerze gry (blok SLM): PBKDF2-HMAC-SHA256(hasło, „crownandsoil|<login>”, 10 000 przebiegów), 32 bajty hex.
const ITER = 10000, SOL = "crownandsoil|";
async function skrotHasla(login, haslo) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(haslo), "PBKDF2", false, ["deriveBits"]);
  const b = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(SOL + login), iterations: ITER }, k, 256);
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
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
  const kto = f.login.value.trim(), haslo = f.haslo.value;
  if (!kto || !haslo) return komunikat("Wpisz login i hasło z gry.", true);
  zajety(f, async () => {
    if (kto.includes("@")) {   // dawne konto e-mail
      const { error } = await sb.auth.signInWithPassword({ email: kto, password: haslo });
      if (error) return komunikat(error.code === "invalid_credentials" ? "Zły e-mail albo hasło." : bladPl(error), true);
      return komunikat("");
    }
    const login = kto.toLowerCase();
    if (!/^[a-z0-9_.-]{3,20}$/.test(login)) return komunikat("Login z gry ma od 3 do 20 znaków: litery bez polskich znaków, cyfry, _ . -", true);
    if (!(window.crypto && crypto.subtle)) return komunikat("Ta przeglądarka nie umie bezpiecznie policzyć skrótu hasła. Otwórz stronę w nowszej przeglądarce.", true);
    const v = await skrotHasla(login, haslo);
    const { data, error } = await sb.rpc("zaloguj_z_gry", { login, v });
    if (error) {
      if (error.code === "PGRST202" || /zaloguj_z_gry/.test(error.message || "")) return komunikat("Logowanie loginem z gry jeszcze nie działa – serwer strony czeka na aktualizację.", true);
      return komunikat(bladPl(error), true);
    }
    if (!data || !data.ok) {
      const z = data && Number.isFinite(data.zostalo) && data.zostalo <= 5 ? " Zostało prób: " + data.zostalo + " (potem 15 minut przerwy)." : "";
      return komunikat(((data && data.blad) || "Nie udało się zalogować.") + z + " Hasło jednorazowe od ekipy najpierw zmień w grze na własne.", true, 0);
    }
    const r = await sb.auth.signInWithPassword({ email: data.email, password: data.haslo });
    if (r.error) return komunikat(bladPl(r.error), true);
    f.reset();
    komunikat("");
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
$("f-nowe-haslo").addEventListener("submit", (e) => { e.preventDefault(); const f = e.currentTarget; zajety(f, async () => { if (await ustawHaslo(f)) { odzyskiwanie = false; wczytajPanel(); } }); });   // dawne konta e-mail (link z maila)
$("f-zmien-haslo").addEventListener("submit", (e) => { e.preventDefault(); const f = e.currentTarget; zajety(f, () => ustawHaslo(f)); });

$("wyloguj").addEventListener("click", async () => { if (window.MapaNaZywo) MapaNaZywo.zamknij(); await sb.auth.signOut(); komunikat("Wylogowano."); });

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

// ikony: ikony/mapa.json → plik ikony/<plik>.webp – tools/strona/ikony.py w repo serwera (te same ikony co okna w grze:
// nasze ikony, rysunki, ubiory w barwie, meble stolarza, ikony moda i gry). Klucze małymi literami, szukane po kolei:
// „k:<klasa>” (gdy serwer ją poda), „n:<nazwa>” (przedmioty serwera i moda), ik (nazwa przedmiotu gry albo moda), sama nazwa.
let MAPA = {};
let mapaObietnica = null;
const wczytajMape = () => (mapaObietnica = mapaObietnica || fetch("ikony/mapa.json?v=2").then((r) => r.ok ? r.json() : {}).catch(() => ({})).then((m) => { MAPA = m || {}; }));
const malymi = (x) => String(x == null ? "" : x).trim().toLowerCase();
function plikIkony(p) {
  const k = malymi(p.k), n = malymi(p.n), ik = malymi(p.ik);
  for (const klucz of [k && "k:" + k, n && "n:" + n, ik, n]) if (klucz && MAPA[klucz]) return MAPA[klucz];
  return null;
}
function ikona(p) {
  const s = el("span", "ik");
  const plik = plikIkony(p);
  if (plik) {
    const img = el("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    img.src = "ikony/" + encodeURIComponent(plik) + ".webp";
    img.addEventListener("error", () => { img.remove(); s.append(el("span", null, (p.n || "?").slice(0, 1))); }, { once: true });
    s.append(img);
  } else s.append(el("span", null, (p.n || "?").slice(0, 1)));
  return s;
}


// =====================================================================================================================
// Księga postaci (13.12, etap 1 – wzorem konta KingdomRP, po naszemu): zakładki z danymi z serwera, tylko odczyt.
// Dane: postacie.karta (serwer: bloki WWW + WWX), listy (tylko właściciel konta), swiat (królestwo, co 5 min).
// Brak części w karcie (serwer jeszcze bez WWX) = krótka informacja zamiast pustej strony.
// =====================================================================================================================
const SVG = {
  dom: '<path d="M3 11l9-7 9 7v9H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="2"/>',
  list: '<rect x="3" y="5" width="18" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 6l9 7 9-7" fill="none" stroke="currentColor" stroke-width="2"/>',
  mlot: '<path d="M4 20l9-9M11 5l4-2 6 6-2 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  worek: '<path d="M8 4h8l-2 4c4 2 6 6 6 9 0 3-3 4-8 4s-8-1-8-4c0-3 2-7 6-9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  sakwa: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v10M9 9.5h4.5a2 2 0 010 4H10a2 2 0 000 4h5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  klucz: '<circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 11l9 9M16 16l2-2M18 18l2-2" fill="none" stroke="currentColor" stroke-width="2"/>',
  wieza: '<path d="M5 21V8l2-2V3h2v2h2V3h2v2h2V3h2v3l2 2v13z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 21v-5h4v5" fill="none" stroke="currentColor" stroke-width="2"/>',
  tarcza: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  waga: '<path d="M12 4v16M6 20h12M4 8h16M7 8l-3 6h6zM17 8l-3 6h6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  korona: '<path d="M3 18l2-11 5 5 2-7 2 7 5-5 2 11z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  targ: '<path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  pioro: '<path d="M20 4c-8 0-14 6-15 15l3-3c5 0 9-4 12-12zM5 19l7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  kolo: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" stroke="currentColor" stroke-width="2"/>',
  oko: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/>',
  kal: '<rect x="3" y="5" width="18" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17h3" fill="none" stroke="currentColor" stroke-width="2"/>',
  mapa: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2"/>',
};
const svg = (n) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = SVG[n] || ""; return s; };
// znaki 32×32 (te same rysunki co na stronie głównej: urzędy w rozdz. VII, kalendarz) – kreska w kolorze tekstu
const svg32 = (sciezki) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 32 32"); s.setAttribute("aria-hidden", "true"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
  s.innerHTML = sciezki;
  return s;
};
// urzędy miasta (URZ.NAZWY w rp.lua: Pan, Rządca, Wójt, Sędzia, Kapitan straży, Strażnik, Architekt miasta) – każdy swój znak jak w rozdz. VII
const URZ_ZNAKI = [
  [/^pan/i, '<path d="M5 23h22l2-13-7 5-6-9-6 9-7-5z"/><path d="M5 27h22"/>'],
  [/^rz/i, '<circle cx="10" cy="16" r="5"/><path d="M15 16h13M24 16v5M28 16v4"/>'],
  [/^w[oó]jt/i, '<path d="M9 5h13a3 3 0 0 1 3 3v15"/><path d="M9 5a3 3 0 0 0-3 3v2h4"/><path d="M10 7v18a3 3 0 0 0 3 3h11"/><path d="M14 12h7M14 16h7M14 20h4"/><circle cx="23" cy="24" r="3"/>'],
  [/^s[eę]dzi/i, '<path d="M16 5v21M10 27h12M6 9h20"/><path d="M6 9l-4 8h8zM26 9l-4 8h8z"/><path d="M2 17a4 2 0 0 0 8 0M22 17a4 2 0 0 0 8 0"/>'],
  [/^kapitan/i, '<path d="M6 21c0-8 4.5-14 10-14s10 6 10 14v4H6z"/><path d="M16 7v18M6 19h20"/><path d="M16 3v4"/>'],
  [/^stra/i, '<path d="M16 2l3 7h-6z"/><path d="M16 9v21"/><path d="M11 13c2 1 8 1 10 0"/><path d="M19 11c3 1 5 3 5 6-2-1-4-1-5-1"/>'],
  [/^architekt/i, '<path d="M16 3v4"/><circle cx="16" cy="9.5" r="2.5"/><path d="M14.8 12L8 28M17.2 12L24 28"/><path d="M10.5 22h11"/>'],
];
const urzZnak = (n) => { const z = URZ_ZNAKI.find(([r]) => r.test(String(n || "").trim())); return z ? svg32(z[1]) : svg("wieza"); };
const liczba = (n) => (Number(n) || 0).toLocaleString("pl-PL");
const DZIEN = 86400;
const teraz = () => Date.now() / 1000;
function kiedy(t) {
  if (!t) return "–";
  const d = new Date(t * 1000), dzis = new Date();
  const dni = Math.round((new Date(dzis.getFullYear(), dzis.getMonth(), dzis.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const g = d.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
  if (dni === 0) return "dziś, " + g;
  if (dni === 1) return "wczoraj, " + g;
  if (dni > 1 && dni < 7) return dni + " dni temu";
  return d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: dni > 300 ? "numeric" : undefined });
}
const za = (t) => { const s = t - teraz(); if (s <= 0) return "minął"; const d = Math.floor(s / DZIEN); if (d >= 1) return "za " + d + (d === 1 ? " dzień" : " dni"); const h = Math.max(1, Math.round(s / 3600)); return "za " + h + " godz."; };
const imie = (k) => (((k || {}).imie || "") + " " + ((k || {}).nazwisko || "")).trim() || "Postać";

// ---------- małe klocki strony ----------
function glowa(grupa, tytul, opis, zrodlo) {
  const h = el("header", "glowa");
  h.append(el("small", null, grupa), el("h1", null, tytul));
  if (opis) h.append(el("p", null, opis));
  if (zrodlo) h.append(el("span", "zrodlo", zrodlo));
  return h;
}
const h2 = (t) => el("h2", null, t);
function liczby(pary) {
  const d = el("div", "liczby");
  for (const [w, o, cz] of pary) { const x = el("div"); x.append(el("b", cz ? "cz" : null, w), el("span", null, o)); d.append(x); }
  return d;
}
function wiersze(lista) {
  const ul = el("ul", "wiersze");
  for (const r of lista) {
    const li = el("li", [r.o ? "ostrz" : "", r.cl || ""].join(" ").trim() || null);
    const ik = el("span", "ik"); ik.append(r.znak || svg(r.i || "zwoj"));
    const op = el("span"); op.append(el("b", null, r.t)); if (r.s) op.append(el("small", null, r.s)); if (r.s2) op.append(el("small", "s2", r.s2)); if (r.pasek !== undefined) op.append(pasek(r.pasek, r.pcz));
    const p = el("span", "p " + (r.k || "")); if (r.p instanceof Node) p.append(r.p); else if (r.p) p.textContent = r.p;
    li.append(ik, op, p);
    ul.append(li);
  }
  return ul;
}
function pasek(p, cz) { const d = el("div", "pasek" + (cz ? " cz" : "")); const i = el("i"); i.style.width = Math.max(0, Math.min(100, p)) + "%"; d.append(i); return d; }
const pusto = (t) => el("p", "uwagi", t);
const brakSerwera = () => pusto("Te dane serwer zacznie wysyłać po najbliższej aktualizacji gry. Wejdź do gry albo zajrzyj później.");
// tabela od 4 kolumn – na telefonie każdy wiersz to karta (nazwa w kolumnie 1, reszta z podpisem z nagłówka), bez przewijania na boki
function tabela(nag, wiersze, num) {
  const w = el("div", "scroll" + (nag.length >= 4 ? " tab-karty" : "")), t = el("table"), th = el("thead"), tr = el("tr");
  nag.forEach((n, i) => tr.append(el("th", num && num.includes(i) ? "n" : null, n)));
  th.append(tr); t.append(th);
  const tb = el("tbody");
  for (const r of wiersze) {
    const x = el("tr");
    r.forEach((v, i) => { const td = el("td", num && num.includes(i) ? "n" : null); td.dataset.l = nag[i]; if (v instanceof Node) td.append(v); else td.textContent = v ?? "–"; x.append(td); });
    tb.append(x);
  }
  t.append(tb); w.append(t);
  return w;
}
function herbik(kolor, tekst) {
  const s = el("span"); const h = el("span", "herbik"); h.style.background = /^#[0-9a-f]{3,8}$/i.test(kolor || "") ? kolor : "#6a5a3a";
  s.append(h, document.createTextNode(tekst)); return s;
}
function filtry(opcje, naZmiane) {
  const d = el("div", "filtry"); d.setAttribute("role", "group"); d.setAttribute("aria-label", "Pokaż");
  const b = opcje.map(([k, n], i) => { const x = el("button", null, n); x.type = "button"; x.setAttribute("aria-pressed", i === 0); x.addEventListener("click", () => { b.forEach((y) => y.setAttribute("aria-pressed", y === x)); naZmiane(k); }); return x; });
  d.append(...b);
  return d;
}

// ---------- pieczęcie listów ----------
const PIECZ = { czerwona: ["#8c1c16", "#5a0d0b", "zwykła"], zlota: ["#d6a53a", "#8a5f14", "kupiecka"], rodowa: ["#2f5a3a", "#183522", "rodowa"], herbowa: ["#3f8a4c", "#12361a", "herbowa"] };   // herbowa: szlachcic i rycerz z własnym herbem (27.12)
let pieczecNr = 0;
function pieczec(rodz, litera, zlamana) {
  const [a, b] = PIECZ[rodz] || PIECZ.czerwona;
  const id = "pc" + (++pieczecNr);
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 60 60"); s.setAttribute("class", "pieczec"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = '<defs><radialGradient id="' + id + '" cx="35%" cy="30%"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient></defs>' +
    '<path d="M30 3l5 4 6-2 3 6 6 1 0 6 5 4-3 6 3 6-5 4 0 6-6 1-3 6-6-2-5 4-5-4-6 2-3-6-6-1 0-6-5-4 3-6-3-6 5-4 0-6 6-1 3-6 6 2z" fill="url(#' + id + ')"/>' +
    '<circle cx="30" cy="30" r="15" fill="none" stroke="rgba(255,235,200,.35)" stroke-width="2"/>' +
    (zlamana ? '<path d="M18 14l9 13-5 4 10 15" fill="none" stroke="rgba(30,10,5,.7)" stroke-width="2.4"/>' : "");
  const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
  t.setAttribute("x", "30"); t.setAttribute("y", "36"); t.setAttribute("text-anchor", "middle"); t.setAttribute("font-family", "Cinzel,serif"); t.setAttribute("font-weight", "700");
  t.setAttribute("font-size", "16"); t.setAttribute("fill", "#f4dfa6"); t.textContent = litera;
  s.append(t);
  return s;
}
const inicjaly = (t) => String(t || "?").split(/\s+/).filter((w) => /^\p{Lu}/u.test(w)).slice(0, 2).map((w) => w[0]).join("") || String(t || "?").slice(0, 1).toUpperCase();

// ---------- stan księgi ----------
const K = { wiersze: [], akt: 0, korony: 0, listy: [], swiat: null, swiatT: null, ekipa: false, konto: null };
const karta = () => ((K.wiersze[K.akt] || {}).karta) || {};
const wiersz = () => K.wiersze[K.akt] || {};
const listyPostaci = () => K.listy.filter((l) => l.postac === karta().id);
const nowe = () => listyPostaci().filter((l) => !l.czyt).length;
const ZAKL = [
  ["Postać"],
  ["przeglad", "Przegląd", "dom"],
  ["mapa", "Mapa na żywo", "mapa"],
  ["listy", "Listy", "list"],
  ["fachy", "Fachy i czyny", "mlot"],
  ["ekwipunek", "Ekwipunek", "worek"],
  ["pieniadze", "Pieniądze", "sakwa"],
  ["majatek", "Majątek i opłaty", "klucz"],
  ["Miasto i ród"],
  ["miasto", "Moje miasto", "wieza"],
  ["rod", "Mój ród", "tarcza"],
  ["prawo", "Prawo", "waga"],
  ["Królestwo"],
  ["kalendarz", "Kalendarz", "kal"],
  ["krolestwo", "Włości i rody", "korona"],
  ["ceny", "Ceny aukcji", "targ"],
  ["kronika", "Kronika", "pioro"],
  ["Konto"],
  ["ustawienia", "Ustawienia", "kolo"],
  ["ekipa", "Ekipa", "oko"],
];
const zaklAkt = () => { const h = location.hash.slice(1); return !h.includes("=") && STRONY[h] && (h !== "ekipa" || K.ekipa) ? h : "przeglad"; };
function rysujSpis(akt) {
  const nav = $("spis");
  nav.replaceChildren();
  for (const z of ZAKL) {
    if (z.length === 1) { nav.append(el("div", "grupa", z[0])); continue; }
    const [id, n, ik] = z;
    if (id === "ekipa" && !K.ekipa) continue;
    const a = el("a", id === akt ? "akt" : null);
    a.href = "#" + id;
    if (id === akt) a.setAttribute("aria-current", "page");
    const i = el("i"); i.append(svg(ik));
    a.append(i, document.createTextNode(n));
    if (id === "listy" && nowe()) { const e = el("em", null, nowe()); e.title = "nieodebrane w grze"; a.append(e); }
    nav.append(a);
  }
  // telefon: przycisk spisu pokazuje otwartą zakładkę (i nowe listy), lista zakładek rozwija się pod nim
  const zt = ZAKL.find((x) => x[0] === akt) || ZAKL[1];
  const prz = $("spis-przelacz");
  const zi = el("i"); zi.append(svg(zt[2]));
  const zn = el("span", "sp-nazwa"); zn.append(el("small", null, "Zakładka"), el("b", null, zt[1]));
  prz.replaceChildren(zi, zn);
  if (akt !== "listy" && nowe()) { const e = el("em", null, nowe()); e.title = "nowe listy"; prz.append(e); }
  prz.append(el("span", "sp-wiecej", "Wszystkie zakładki"));
}
function spisOtwarty(o) {
  $("spis-przelacz").setAttribute("aria-expanded", o);
  $("spis-przelacz").closest(".spis").classList.toggle("otwarty", o);
}
$("spis-przelacz").addEventListener("click", () => spisOtwarty($("spis-przelacz").getAttribute("aria-expanded") !== "true"));
$("spis").addEventListener("click", (e) => { if (e.target.closest("a")) spisOtwarty(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("spis-przelacz").getAttribute("aria-expanded") === "true") { spisOtwarty(false); $("spis-przelacz").focus(); } });
function rysujKto() {
  const k = karta();
  $("ks-imie").textContent = imie(k);
  $("ks-litera").textContent = inicjaly(imie(k)).slice(0, 1);
  const m = k.miasto || {}, mi = k.miasta || {};
  $("ks-opis").textContent = [k.zawod, m.m || mi.meldunek].filter(Boolean).join(" · ") || "–";
  $("ks-stan").textContent = "Stan z " + dataPl(wiersz().aktualizacja) + (k.w_grze ? " · postać jest teraz w grze" : "") + ". Strona niczego w grze nie zmienia.";
}
function pokazStrone(przewin) {
  if (window.MapaNaZywo) MapaNaZywo.zamknij();   // mapa pyta bazę tylko, gdy jej zakładka jest otwarta
  const id = zaklAkt();
  rysujSpis(id);
  rysujKto();
  const s = $("strona");
  s.replaceChildren();
  try { STRONY[id](s); } catch (e) {
    console.error(e);
    s.replaceChildren(glowa("Księga", "Coś poszło nie tak"));
    tresc(s).append(pusto("Tej strony nie da się teraz pokazać. Odśwież stronę za chwilę."));
  }
  if (przewin && window.scrollY > 300) s.scrollIntoView({ block: "start" });
}
window.addEventListener("hashchange", () => { if (!$("moje").hidden) pokazStrone(true); });
setInterval(() => { if (!$("moje").hidden && zaklAkt() === "kalendarz") pokazStrone(false); }, 60000);   // „za 5 min”, „trwa” – co minutę
$("ks-postac").addEventListener("change", (e) => { K.akt = Number(e.target.value) || 0; pokazStrone(false); });

// ---------- kalendarz królestwa (15.12; Jarosław 13:32 „Tutaj nie mamy kalendarza” – zrzut Moje konto) ----------
// Te same wydarzenia co w grze (Panel → Kalendarz, /kalendarz, Obwieszczenia) i na stronie głównej. Dane: swiat.dane.kalendarz
// (serwer, blok KLW: { w:[{t,d,data,g,k,i,m,o}], tz:"Europe/Warsaw" }); bez nich – stały tydzień, ten sam co KALENDARZ w index.html.
// Godziny i „dziś” w czasie polskim, dni także po dawnemu (święta stałe – jak w Obwieszczeniach w grze).
const KAL = (() => {
  const ZAPAS = [
    { d: 3, g: "20:00", k: 60, i: "miecz", t: "Turniej przy kukle", m: "Miskovice", o: "Kto zada najwięcej ciosów w 30 sekund. Nagrody ogłasza ekipa." },
    { d: 6, g: "18:00", k: 180, i: "waga", t: "Jarmark", m: "Targ w Miskovicach", o: "Stragany graczy, dom aukcyjny i handel z wozów. Przywieź towar z innych miast." },
    { d: 0, g: "20:00", k: 60, i: "tarcza", t: "Obrona przed najazdem", m: "Miasto podajemy w grze", o: "Zbójcy ruszają na jedno z miast. Ostrzeżenie przyjdzie 10, 5 i 1 minutę przed atakiem." },
  ];
  const DNI = ["Niedziela", "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota"];
  const DNI_KR = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];
  const DNI_W = ["w niedzielę", "w poniedziałek", "we wtorek", "w środę", "w czwartek", "w piątek", "w sobotę"];
  const MIES = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
  // święta stałe ok. 1400 – [dopełniacz, miejscownik] (ta sama tabela co ui/tablica/obwieszczenia.js w grze)
  const SW = {
    "01-01": ["Nowego Roku", "Nowym Roku"], "01-06": ["Trzech Króli", "Trzech Królach"], "01-21": ["św. Agnieszki", "św. Agnieszce"],
    "01-25": ["Nawrócenia św. Pawła", "Nawróceniu św. Pawła"], "02-02": ["Matki Boskiej Gromnicznej", "Matce Boskiej Gromnicznej"],
    "02-05": ["św. Agaty", "św. Agacie"], "03-12": ["św. Grzegorza", "św. Grzegorzu"], "03-25": ["Zwiastowania Pańskiego", "Zwiastowaniu Pańskim"],
    "04-23": ["św. Wojciecha", "św. Wojciechu"], "04-25": ["św. Marka", "św. Marku"], "05-01": ["świętych Filipa i Jakuba", "świętych Filipie i Jakubie"],
    "05-04": ["św. Floriana", "św. Florianie"], "05-08": ["św. Stanisława", "św. Stanisławie"], "06-15": ["św. Wita", "św. Wicie"],
    "06-24": ["św. Jana Chrzciciela", "św. Janie Chrzcicielu"], "06-29": ["świętych Piotra i Pawła", "świętych Piotrze i Pawle"],
    "07-04": ["św. Prokopa", "św. Prokopie"], "07-22": ["św. Marii Magdaleny", "św. Marii Magdalenie"], "07-25": ["św. Jakuba", "św. Jakubie"],
    "07-26": ["św. Anny", "św. Annie"], "08-10": ["św. Wawrzyńca", "św. Wawrzyńcu"], "08-15": ["Wniebowzięcia Panny Maryi", "Wniebowzięciu Panny Maryi"],
    "08-24": ["św. Bartłomieja", "św. Bartłomieju"], "09-01": ["św. Idziego", "św. Idzim"], "09-08": ["Narodzenia Panny Maryi", "Narodzeniu Panny Maryi"],
    "09-16": ["św. Ludmiły", "św. Ludmile"], "09-21": ["św. Mateusza", "św. Mateuszu"], "09-28": ["św. Wacława", "św. Wacławie"],
    "09-29": ["św. Michała", "św. Michale"], "10-15": ["św. Jadwigi", "św. Jadwidze"], "10-18": ["św. Łukasza", "św. Łukaszu"],
    "10-28": ["świętych Szymona i Judy", "świętych Szymonie i Judzie"], "11-01": ["Wszystkich Świętych", "Wszystkich Świętych"],
    "11-02": ["Zaduszek", "Zaduszkach"], "11-11": ["św. Marcina", "św. Marcinie"], "11-19": ["św. Elżbiety", "św. Elżbiecie"],
    "11-25": ["św. Katarzyny", "św. Katarzynie"], "11-30": ["św. Andrzeja", "św. Andrzeju"], "12-04": ["św. Barbary", "św. Barbarze"],
    "12-06": ["św. Mikołaja", "św. Mikołaju"], "12-08": ["Poczęcia Panny Maryi", "Poczęciu Panny Maryi"], "12-13": ["św. Łucji", "św. Łucji"],
    "12-21": ["św. Tomasza", "św. Tomaszu"], "12-25": ["Bożego Narodzenia", "Bożym Narodzeniu"], "12-26": ["św. Szczepana", "św. Szczepanie"],
    "12-27": ["św. Jana Ewangelisty", "św. Janie Ewangeliście"], "12-28": ["Młodzianków", "Młodziankach"],
  };
  // znaki wydarzeń (viewBox 32 – te same co na stronie głównej i w grze)
  const ZNAKI = {
    woz: '<path d="M3 11h17v7H3z"/><path d="M20 14l8-4"/><circle cx="8" cy="22" r="4"/><circle cx="17" cy="22" r="4"/><path d="M8 20v4M6 22h4M17 20v4M15 22h4"/>',
    miecz: '<path d="M26 4l-1 5L12 22l-3-3L22 6z"/><path d="M7 16l9 9"/><path d="M10 22l-5 5"/><circle cx="4.5" cy="27.5" r="1.6"/>',
    kufel: '<path d="M8 11h12v15a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z"/><path d="M20 14h3a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-3"/><path d="M7 11c-1-4 3-6 5-4 1-3 6-3 7 0 3-1 4 2 2 4"/><path d="M12 15v9M16 15v9"/>',
    waga: '<path d="M16 5v21M10 27h12M6 9h20"/><path d="M6 9l-4 8h8zM26 9l-4 8h8z"/><path d="M2 17a4 2 0 0 0 8 0M22 17a4 2 0 0 0 8 0"/>',
    tarcza: '<path d="M16 3l11 4v8c0 7.5-4.8 11.6-11 14-6.2-2.4-11-6.5-11-14V7z"/><path d="M16 8v16M10 14h12"/>',
    korona: '<path d="M5 24 3 10l7 6 6-10 6 10 7-6-2 14z"/><path d="M5 28h22"/><circle cx="16" cy="4.5" r="1.5"/>',
    krzyz: '<path d="M16 3v23M9 10h14"/><path d="M11 29h10"/>',
    luk: '<path d="M9 3c9 4 13 9 13 13s-4 9-13 13"/><path d="M9 3v26"/><path d="M4 16h24M24 13l4 3-4 3"/>',
  };
  const znak = (i) => svg32(ZNAKI[i] || ZNAKI.tarcza);
  const GODZ = /^([01]?\d|2[0-3]):[0-5]\d$/;
  const minuty = (g) => { const [h, m] = String(g).split(":").map(Number); return h * 60 + (m || 0); };
  const doGodz = (n) => { n = ((n % 1440) + 1440) % 1440; return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0"); };
  const dzienNr = (t) => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ""); return x ? Math.round(Date.UTC(+x[1], +x[2] - 1, +x[3]) / 864e5) : null; };
  const dataD = (n) => new Date(n * 864e5);
  const slownie = (n) => { const d = dataD(n); return d.getUTCDate() + " " + MIES[d.getUTCMonth()]; };
  const md = (n) => { const d = dataD(n); return String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); };
  // dzień po dawnemu: „w dzień św. Łucji”, „w wigilię św. Tomasza”, „w sobotę po św. Łucji” (do 6 dni po święcie); poza tym – nic
  function poDawnemu(n) {
    if (n === null) return "";
    if (SW[md(n)]) return "w dzień " + SW[md(n)][0];
    if (SW[md(n + 1)]) return "w wigilię " + SW[md(n + 1)][0];
    for (let k = 1; k <= 6; k++) { const w = SW[md(n - k)]; if (w) return DNI_W[dataD(n).getUTCDay()] + " po " + w[1]; }
    return "";
  }
  // teraz w czasie polskim; podgląd może podać window.KAL_TERAZ = { d, g, data }
  function teraz() {
    if (window.KAL_TERAZ) return { d: window.KAL_TERAZ.d, min: minuty(window.KAL_TERAZ.g), dz: dzienNr(window.KAL_TERAZ.data) };
    const c = {};
    new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Warsaw", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach((p) => { c[p.type] = p.value; });
    return { d: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(c.weekday), min: Number(c.hour) % 24 * 60 + Number(c.minute), dz: dzienNr(c.year + "-" + c.month + "-" + c.day) };
  }
  // wydarzenia: z gry (gdy serwer przysłał kalendarz – także pusty), inaczej stały tydzień; złe wpisy pomijane
  function wydarzenia(sw) {
    const k = sw && sw.kalendarz;
    const z = k && k.w ? (Array.isArray(k.w) ? k.w : Object.values(k.w)) : null;
    const L = (z || ZAPAS).filter((e) => e && e.t && GODZ.test(e.g || "") && (dzienNr(e.data) !== null || (Number.isInteger(e.d) && e.d >= 0 && e.d <= 6)))
      .map((e) => ({ t: String(e.t), d: dzienNr(e.data) !== null ? null : e.d, dz: dzienNr(e.data), g: e.g, k: Math.max(1, Number(e.k) || 60), i: e.i, m: e.m || "", o: e.o || "" }));
    return { L, zGry: !!z };
  }
  // jeden wpis na konkretny dzień (nr dnia): start i koniec w minutach od „teraz”
  function wpisy(W, n, od, ile) {
    const o = [];
    for (let dz = od; dz < od + ile; dz++) {
      const wd = dataD(dz).getUTCDay();
      for (const e of W) {
        if (e.dz !== null ? e.dz !== dz : e.d !== wd) continue;
        const start = (dz - n.dz) * 1440 + minuty(e.g) - n.min;
        o.push({ e, dz, wd, start, kon: start + e.k, trwa: start <= 0 && start + e.k > 0, bylo: start + e.k <= 0 });
      }
    }
    return o.sort((a, b) => a.start - b.start);
  }
  function kiedyTxt(x) {
    if (x.trwa) return "trwa do " + doGodz(minuty(x.e.g) + x.e.k);
    if (x.bylo) return "minęło";
    if (x.start < 60) return "za " + x.start + " min";
    const r = x.dz - teraz().dz;
    return r === 0 ? "dziś o " + x.e.g : r === 1 ? "jutro o " + x.e.g : r <= 6 ? DNI_W[x.wd] + " o " + x.e.g : slownie(x.dz) + " o " + x.e.g;
  }
  const dzienMies = (n) => dataD(n).getUTCDate();
  return { DNI, DNI_KR, DNI_W, znak, minuty, doGodz, slownie, dzienMies, poDawnemu, teraz, wydarzenia, wpisy, kiedyTxt };
})();

// ---------- strony ----------
const tresc = (s) => { const d = el("div", "tresc"); s.append(d); return d; };
const STRONY = {
  przeglad(s) {
    const k = karta(), m = k.majatek || {}, mi = k.miasto, rod = k.rod, pr = k.prawo || {};
    s.append(glowa("Postać", "Przegląd", "Wszystko najważniejsze o postaci na jednej stronie – i co czeka na Ciebie w grze."));
    const t = tresc(s);
    const p = el("div", "ks-postac");
    const h = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    h.setAttribute("viewBox", "0 0 44 52"); h.setAttribute("aria-hidden", "true");
    h.innerHTML = '<path d="M2 2h40v26c0 12-10 19-20 22C12 47 2 40 2 28z" fill="' + (rod && /^#[0-9a-f]{3,8}$/i.test(rod.kolor || "") ? rod.kolor : "#7a1717") + '" stroke="#b8955a" stroke-width="2"/>';
    const lit = document.createElementNS("http://www.w3.org/2000/svg", "text");
    lit.setAttribute("x", "22"); lit.setAttribute("y", "31"); lit.setAttribute("text-anchor", "middle"); lit.setAttribute("font-family", "Cinzel,serif"); lit.setAttribute("font-weight", "700"); lit.setAttribute("font-size", "16"); lit.setAttribute("fill", "#f4dfa6");
    lit.textContent = inicjaly(imie(k)).slice(0, 1); h.append(lit);
    const o = el("div");
    o.append(el("h3", null, imie(k)));
    o.append(el("p", null, [k.zawod, k.wiek ? k.wiek + " lat" : "", k.w_grze ? "teraz w grze" : "ostatnio w grze " + kiedy(k.ostatnio)].filter(Boolean).join(" · ")));
    if (mi && mi.stopien) o.append(el("span", "chip", mi.stopien + " · " + mi.m));
    if (rod) o.append(el("span", "chip", rod.n + " · " + rod.ranga));
    for (const u of k.urzedy || []) o.append(el("span", "chip", u.u + " · " + u.m));
    if (k.prawo) o.append(el("span", "chip" + ((pr.gonczy || []).length || (pr.grzywny || []).some((g) => g.dlug) ? " cz" : ""), (pr.gonczy || []).length ? "List gończy" : (pr.grzywny || []).some((g) => g.dlug) ? "Grzywna do zapłaty" : "Czysta kartoteka"));
    if (k.historia) o.append(el("q", null, k.historia));
    p.append(h, o);
    t.append(p);
    const fg = (k.fachy || [])[0];
    t.append(h2("W skrócie"), liczby([[grosze(m.grosze), "w sakiewce"], [grosze(m.lichwiarz), "u lichwiarza"], [String((m.domy || []).length), (m.domy || []).length === 1 ? "dom" : "domy"], [fg ? fg.poz + ". poz." : "–", fg ? fg.n : "bez fachu"]]));
    const dwie = el("div", "dwie"), l = el("div"), r = el("div");
    // czeka na Ciebie
    const cz = [];
    const n = nowe();
    if (n) { const a = el("a", null, "Czytaj"); a.href = "#listy"; cz.push({ i: "list", t: n + (n === 1 ? " nowy list" : " nowe listy"), s: "nieodebrane u gońca w grze", p: a }); }
    for (const d of k.dobytek || []) {
      if (d.prz) cz.push({ i: "klucz", t: "Zaległa opłata: " + d.n, s: "przepadnie " + kiedy(d.prz) + " – zapłać u lichwiarza", p: za(d.prz), o: 1 });
      else if (d.opl && d.opl - teraz() < 3 * DZIEN) cz.push({ i: "klucz", t: "Opłata: " + d.n, s: (d.u ? grosze(d.u) + " na tydzień · " : "") + "u lichwiarza", p: za(d.opl), o: d.opl < teraz() });
    }
    for (const g of (pr.grzywny || []).filter((x) => x.dlug)) cz.push({ i: "waga", t: "Grzywna " + grosze(g.kw), s: [g.pw, g.m].filter(Boolean).join(" · "), p: "do zapłaty", o: 1, k: "minus" });
    for (const g of pr.gonczy || []) cz.push({ i: "tarcza", t: "List gończy – " + g.m, s: g.pw, p: g.nagroda ? grosze(g.nagroda) : "", o: 1, k: "minus" });
    if (mi && mi.nast && mi.nastU) cz.push({ i: "wieza", t: "Do stopnia „" + mi.nast + "” brakuje " + liczba(mi.nastU - mi.uznanie) + " uznania", s: mi.m + " · " + liczba(mi.uznanie) + " z " + liczba(mi.nastU), p: Math.floor(100 * mi.uznanie / mi.nastU) + "%" });
    l.append(h2("Czeka na Ciebie"), cz.length ? wiersze(cz) : pusto("Nic pilnego. Opłaty, listy i grzywny pojawią się tutaj."));
    const zn = k.znajomosci || [];
    if (zn.length) { const ul = el("ul", "znajomi"); for (const z of zn) ul.append(el("li", null, z.n)); l.append(h2("Znajomi"), ul); }
    const sw = K.swiat || {};
    const kr = [];
    if (sw.online !== undefined) kr.push({ i: "korona", t: sw.online + (sw.online === 1 ? " osoba w grze" : " osób w grze"), s: "stan z " + kiedy(sw.czas) });
    for (const x of (sw.kronika || []).slice(0, 3)) kr.push({ i: "pioro", t: x.x, s: kiedy(x.t) });
    r.append(h2("Królestwo teraz"), kr.length ? wiersze(kr) : pusto("Wieści z królestwa przyjdą z serwera po aktualizacji gry."));
    dwie.append(l, r);
    t.append(dwie);
  },

  listy(s) {
    s.append(glowa("Postać", "Listy", "Listy, które doniósł Ci goniec, i pisma z urzędów. Czytasz je tu, odpisujesz i odbierasz w grze u gońca.", "treść widzisz tylko Ty – ekipa serwera nie ma do niej wglądu"));
    const t = tresc(s);
    const L = listyPostaci();
    if (!L.length) { t.append(pusto("Brak listów. Gdy goniec doniesie list tej postaci, pojawi się tutaj w ciągu kilku minut.")); return; }
    const sk = el("div");
    const rysuj = (f) => {
      sk.replaceChildren();
      for (const l of L) {
        if (f === "gracz" && l.urzad) continue;
        if (f === "urzad" && !l.urzad) continue;
        const a = el("article", "list " + (l.czyt ? "czyt" : "nowy"));
        const b = el("button"); b.type = "button"; b.setAttribute("aria-expanded", "false");
        const od = el("span", "od", l.od || "Nieznany");
        od.append(el("small", null, " · " + (l.urzad ? "pismo urzędowe" : "list") + " · pieczęć " + ((PIECZ[l.pieczec] || PIECZ.czerwona)[2]) + (l.rod ? " " + l.rod : "")));
        b.append(pieczec(l.pieczec, inicjaly(l.rod || l.od).slice(0, 2), l.czyt), od, el("span", "temat", l.temat || "bez tematu"), el("span", "kiedy", kiedy(Date.parse(l.t) / 1000)));
        const kt = el("div", "karta", l.tresc || "");
        kt.append(el("em", null, l.czyt ? "Odebrany w grze." : "Nieodebrany – odbierzesz go u gońca w grze (list trafi do sakwy)."));
        b.addEventListener("click", () => { const o = !a.classList.contains("otw"); a.classList.toggle("otw", o); b.setAttribute("aria-expanded", o); });
        a.append(b, kt);
        sk.append(a);
      }
      if (!sk.children.length) sk.append(pusto("Brak listów tego rodzaju."));
    };
    const ileU = L.filter((l) => l.urzad).length;
    t.append(filtry([["all", "Wszystkie (" + L.length + ")"], ["gracz", "Od ludzi (" + (L.length - ileU) + ")"], ["urzad", "Urzędowe (" + ileU + ")"]], rysuj), sk);
    rysuj("all");
    t.append(el("p", "uwagi", "Pieczęć: czerwona – zwykła, złota – kupiecka, zielona – rodowa. Złamana pieczęć – list odebrany w grze. Strona pokazuje 60 ostatnich listów postaci."));
  },

  fachy(s) {
    const k = karta();
    s.append(glowa("Postać", "Fachy i czyny", "Fachy i rzemiosła z poziomami oraz czyny zdobyte w grze."));
    const t = tresc(s);
    t.append(h2("Fachy i rzemiosła"));
    const fl = el("ul", "fachy-lista");
    for (const f of k.fachy || []) {
      const li = el("li", "fach");
      const w1 = el("div", "wiersz");
      w1.append(el("b", null, f.n));
      if (f.glowny) w1.append(el("span", "znaczek", f.typ === "rzemioslo" ? "rzemiosło główne" : "fach główny"));
      if (f.pomoc) w1.append(el("span", "znaczek szary", "pomocnicze"));
      if (f.mistrz) w1.append(el("span", "znaczek zloty", "majstersztyk"));
      w1.append(el("span", "poz", f.poz + ". poz."));
      li.append(w1, pasek(f.nast ? 100 * (f.pd || 0) / f.nast : 100));
      li.append(el("small", null, (f.stopien ? f.stopien + " · " : "") + (f.nast ? (f.pd || 0) + " / " + f.nast + " PD do następnego poziomu" : "najwyższy poziom")));
      fl.append(li);
    }
    t.append(fl.children.length ? fl : pusto("Postać nie zaczęła jeszcze żadnego fachu."));
    const c = k.czyny;
    if (!c) { t.append(h2("Czyny"), brakSerwera()); return; }
    t.append(h2("Czyny – " + c.ile + " z " + c.wsz + " · " + c.pkt + " pkt"));
    for (const kat of c.kat || [{ k: null, n: "" }]) {
      const l = (c.lista || []).filter((x) => !kat.k || x.kat === kat.k);
      if (!l.length) continue;
      if (kat.n) t.append(el("h3", "ks-h3", kat.n));
      const d = el("div", "medale");
      for (const x of l) {
        const m = el("div", "medal" + (x.t ? "" : " brak"));
        const i = el("i", x.r, x.t ? "✓" : "?"); i.title = { braz: "brąz", srebro: "srebro", zloto: "złoto", purpura: "purpura" }[x.r] || "";
        const o = el("span"); o.append(el("b", null, x.n), el("small", null, x.o + (x.t ? " · " + kiedy(x.t) : " · " + liczba(x.v) + " z " + liczba(x.prog))));
        if (!x.t) o.append(pasek(100 * x.v / (x.prog || 1)));
        m.append(i, o); d.append(m);
      }
      t.append(d);
    }
    t.append(el("p", "uwagi", "Rzadkość jak w oknie czynów w grze: brąz 10 pkt, srebro 25, złoto 50, purpura 100. Postęp zdobywanych czynów odświeża się co kilka procent."));
  },

  ekwipunek(s) {
    const k = karta(), ekw = k.ekwipunek || [];
    s.append(glowa("Postać", "Ekwipunek", "Co postać miała przy sobie przy ostatnim zapisie gry."));
    const t = tresc(s);
    if (!ekw.length) { t.append(pusto("Pusty ekwipunek (albo serwer jeszcze go nie zapisał).")); return; }
    t.append(liczby([[String(ekw.length), "rzeczy przy sobie"], [String(ekw.filter((p) => p.zal).length), "na sobie"]]));
    const grupy = {};
    for (const p of ekw) { const g = KAT[p.kat] || "Inne"; (grupy[g] = grupy[g] || []).push(p); }
    for (const g of KAT_KOL) {
      if (!grupy[g]) continue;
      t.append(el("h3", "ks-h3", g));
      const ul = el("ul", "ekw");
      grupy[g].sort((a, b) => (b.zal ? 1 : 0) - (a.zal ? 1 : 0) || a.n.localeCompare(b.n, "pl"));
      for (const p of grupy[g]) {
        const li = el("li", p.zal ? "zal" : null);
        const op = el("span", "op");
        op.append(el("b", null, p.n + (p.ile > 1 ? " ×" + p.ile : "")));
        const info = [p.zal ? "na sobie" : "", p.jak && RZYM[p.jak] ? "jakość " + RZYM[p.jak] : "", p.stan !== undefined && p.stan !== null && p.stan < 100 ? "stan " + p.stan + "%" : ""].filter(Boolean).join(" · ");
        if (info) op.append(el("small", null, info));
        li.title = p.n; li.append(ikona(p), op); ul.append(li);
      }
      t.append(ul);
    }
  },

  pieniadze(s) {
    const k = karta(), m = k.majatek || {};
    s.append(glowa("Postać", "Pieniądze", "Sakiewka, lichwiarz i ostatnie ruchy na koncie u lichwiarza.", "księga lichwiarza – 30 ostatnich wpisów"));
    const t = tresc(s);
    const R = k.ruchy;
    let wp = 0, wy = 0;
    for (const r of R || []) if (r.t && teraz() - r.t < 7 * DZIEN) { if (r.kw > 0) wp += r.kw; else wy += r.kw; }
    t.append(liczby([[grosze(m.grosze), "w sakiewce"], [grosze(m.lichwiarz), "u lichwiarza"], ["+" + grosze(wp), "wpływy u lichwiarza, 7 dni"], [grosze(wy).replace("-", "−"), "wydatki u lichwiarza, 7 dni", wy < 0], [liczba(K.korony), "korony konta"]]));
    t.append(h2("Ostatnie ruchy u lichwiarza"));
    if (!R) { t.append(brakSerwera()); return; }
    if (!R.length) { t.append(pusto("Brak ruchów na koncie u lichwiarza.")); return; }
    t.append(wiersze(R.map((r) => ({ i: r.kw >= 0 ? "sakwa" : "targ", t: r.o || (r.kw >= 0 ? "Wpłata" : "Wypłata"), s: kiedy(r.t), p: (r.kw > 0 ? "+" : r.kw < 0 ? "−" : "") + grosze(Math.abs(r.kw)), k: r.kw > 0 ? "plus" : r.kw < 0 ? "minus" : "" }))));
  },

  majatek(s) {
    const k = karta(), m = k.majatek || {};
    s.append(glowa("Postać", "Majątek i opłaty", "Domy, składy, wozy i konie – z tygodniową opłatą i terminem, płacisz u lichwiarza („Zapłać za moje dobytki”). Stragany są bez opłat."));
    const t = tresc(s);
    let D = k.dobytek;
    if (!D) D = (m.domy || []).map((d) => ({ rodz: "dom", n: d.n, pod: d.miasto, u: d.utrz, opl: d.oplacone }));
    if (!D.length) { t.append(pusto("Postać nie ma domu, składu, wozu ani konia.")); return; }
    const ile = (r) => D.filter((x) => x.rodz === r).length;
    const tydz = D.reduce((a, x) => a + (Number(x.u) || 0), 0);
    t.append(liczby([[String(ile("dom")), "domy"], [String(ile("sklad")), "składy"], [ile("woz") + " + " + ile("kon"), "wozy i konie"], [String(ile("stragan")), "stragany"], [grosze(tydz), "opłat na tydzień"]]));
    const IK = { dom: "dom", sklad: "worek", woz: "klucz", kon: "klucz", stragan: "targ" };
    t.append(h2("Twój dobytek"), wiersze(D.map((x) => {
      const pod = [x.pod, x.opl ? "opłacone do " + dataPl(x.opl, false) : x.rodz === "stragan" ? "" : "termin opłaty – w grze u lichwiarza"].filter(Boolean).join(" · ");
      return { i: IK[x.rodz] || "klucz", t: x.n, s: x.prz ? pod + " · ZALEGŁE – przepadnie " + kiedy(x.prz) : pod, p: x.u ? grosze(x.u) + " / tydz." : "", o: x.prz || (x.opl && x.opl - teraz() < 3 * DZIEN) };
    })));
    t.append(el("p", "uwagi", "Gdy termin minie, goniec przynosi list zaległości – na zapłatę zostaje 48 godzin, potem rzecz przechodzi na miasto. Płacić można najwyżej 14 dni naprzód."));
  },

  miasto(s) {
    const k = karta(), mi = k.miasto, sw = K.swiat || {};
    s.append(glowa("Miasto i ród", mi ? "Moje miasto – " + mi.m : "Moje miasto", "Miasto, w którym postać jest zameldowana: urzędy, skarbiec, rody i Twój stopień."));
    const t = tresc(s);
    if (!mi) {
      if (!k.czyny) t.append(brakSerwera()); else t.append(pusto("Postać nie jest nigdzie zameldowana. Meldunek – u pisarza miejskiego w grze."));
    } else {
      const wm = (sw.miasta || []).find((x) => x.m === mi.m) || {};
      t.append(liczby([[liczba(wm.obyw ?? "–"), "obywateli"], [liczba(wm.akt ?? 0), "w grze teraz"], [grosze(mi.skarb), "w skarbcu miasta"], [String((wm.wolne || []).length), "wolne domy"]]));
      const dwie = el("div", "dwie"), l = el("div"), r = el("div");
      l.append(h2("Urzędy"), wiersze((mi.urz || []).map((u) => ({ znak: urzZnak(u.u), t: u.u, s: u.i.length ? u.i.join(", ") : "wolne" }))));
      if (mi.rod) l.append(h2("Władza"), wiersze([{ i: "tarcza", t: mi.rod, s: "trzyma miasto" + (mi.od_rodu ? " od " + dataPl(mi.od_rodu, false) : "") + (mi.wlosc ? " · " + mi.wlosc : "") }]));
      if ((mi.wplywy || []).length) l.append(h2("Wpływy rodów"), wiersze(mi.wplywy.map((w) => ({ i: "korona", t: w.n, s: "wśród zameldowanych", p: w.p + "%", pasek: w.p }))));
      const ty = el("p", "ks-ty");
      ty.append(el("b", null, mi.stopien), document.createTextNode(" – stopień " + mi.nr + (mi.wsz ? " z " + mi.wsz : "")), el("br"), el("small", null, liczba(mi.uznanie) + " uznania" + (mi.nast ? " · do stopnia „" + mi.nast + "” brakuje " + liczba(mi.nastU - mi.uznanie) : " · najwyższy stopień") + (mi.od ? " · zameldowany od " + dataPl(mi.od, false) : "")));
      r.append(h2("Ty w " + mi.m), ty, pasek(mi.nastU ? 100 * mi.uznanie / mi.nastU : 100));
      if ((wm.wolne || []).length) r.append(h2("Domy na sprzedaż"), wiersze(wm.wolne.slice(0, 8).map((d) => ({ i: "dom", t: d.n, s: d.typ, p: d.cena ? grosze(d.cena) : "" }))));
      dwie.append(l, r);
      t.append(dwie);
    }
    const lm = (k.miasta || {}).lista || [];
    if (lm.length) {
      t.append(h2("Reputacja w miastach"));
      t.append(wiersze(lm.map((c) => { const v = Math.max(-100, Math.min(100, Number(c.rep ?? 50))); return { i: "tarcza", t: c.m + (c.meldunek ? " – meldunek" : ""), s: (c.stopien || "Przybysz") + " · " + (v < 0 ? "źle widziany" : v >= 70 ? "szanowany" : "neutralnie"), p: String(v), k: v < 0 ? "minus" : "", pasek: (v + 100) / 2, pcz: v < 0 }; })));
      t.append(el("p", "uwagi", "Reputacja od −100 do 100, start 50. Od niej zależą ceny u kramarzy miasta."));
    }
  },

  rod(s) {
    const k = karta(), r = k.rod;
    s.append(glowa("Miasto i ród", r ? r.n : "Mój ród", "Ród postaci: rangi z żołdem, członkowie, skarbiec i miasta, które trzyma."));
    const t = tresc(s);
    if (!r) { t.append(k.czyny ? pusto("Postać nie należy do żadnego rodu. Ród zakłada się albo dołącza w grze (menu F2 → Ród).") : brakSerwera()); return; }
    t.append(liczby([[String(r.czl), "członków"], [String((r.miasta || []).length), "miasta"], [grosze(r.skarb), "w skarbcu rodu"], [r.ranga, "Twoja ranga (" + r.nr + " z 7)"]]));
    if (r.wiad) t.append(el("p", "ks-wiad", "„" + r.wiad + "”"));
    const dwie = el("div", "dwie"), l = el("div"), p = el("div");
    l.append(h2("Rangi i żołd"), wiersze((r.rangi || []).map((x) => ({ i: "korona", t: x.nr + ". " + x.n + (x.nr === r.nr ? " – Ty" : ""), s: x.ile + (x.ile === 1 ? " osoba" : " osób"), p: x.zold ? grosze(x.zold) + " / dzień" : "bez żołdu", o: x.nr === r.nr }))));
    if ((r.miasta || []).length) l.append(h2("Miasta rodu"), wiersze(r.miasta.map((m) => ({ i: "wieza", t: m }))));
    const naz = {}; for (const x of r.rangi || []) naz[x.nr] = x.n;
    p.append(h2("Członkowie"), wiersze((r.lista || []).map((x) => ({ i: "tarcza", t: x.i + (x.ja ? " (Ty)" : ""), s: (naz[x.r] || "ranga " + x.r) + (x.od ? " · w rodzie od " + dataPl(x.od, false) : "") }))));
    if ((r.rej || []).length) p.append(h2("Księga rodu"), wiersze(r.rej.map((x) => ({ i: "pioro", t: x.x, s: kiedy(x.t) }))));
    dwie.append(l, p);
    t.append(dwie);
  },

  prawo(s) {
    const k = karta(), p = k.prawo;
    s.append(glowa("Miasto i ród", "Prawo", "Co straż i sąd wiedzą o Twojej postaci – i jakie masz zezwolenia."));
    const t = tresc(s);
    if (!p) { t.append(brakSerwera()); return; }
    const dlug = (p.grzywny || []).filter((g) => g.dlug);
    const czysta = !dlug.length && !(p.gonczy || []).length;
    t.append(liczby([[czysta ? "Czysta" : "Uwaga", "kartoteka", !czysta], [String((p.gonczy || []).length), "listy gończe", (p.gonczy || []).length > 0], [grosze(dlug.reduce((a, g) => a + g.kw, 0)), "grzywny do zapłaty", dlug.length > 0], [String((p.zezwolenia || []).length), "ważne zezwolenia"]]));
    if ((p.gonczy || []).length) t.append(h2("Listy gończe"), wiersze(p.gonczy.map((g) => ({ i: "tarcza", t: "List gończy – " + g.m, s: [g.pw, kiedy(g.t)].filter(Boolean).join(" · "), p: g.nagroda ? "nagroda " + grosze(g.nagroda) : "", o: 1, k: "minus" }))));
    const zez = (p.zezwolenia || []).map((z) => ({ i: "tarcza", t: z.n + (z.m ? " – " + z.m : ""), s: "ważne do " + dataPl(z.do_, false), p: za(z.do_) }));
    for (const z of p.zbroja || []) zez.push({ i: "tarcza", t: "Zezwolenie na broń – " + z.m, s: z.do_ ? "ważne do " + dataPl(z.do_, false) : "bezterminowe", p: z.do_ ? za(z.do_) : "" });
    for (const z of p.zawieszone || []) zez.push({ i: "waga", t: "Zawieszone prawa miejskie – " + z.m, s: [z.pw, "do " + dataPl(z.do_, false)].filter(Boolean).join(" · "), p: za(z.do_), o: 1, k: "minus" });
    t.append(h2("Zezwolenia"), zez.length ? wiersze(zez) : pusto("Brak ważnych zezwoleń. Zezwolenia na połów i polowanie kupisz u kramarza w grze."));
    t.append(h2("Grzywny"), (p.grzywny || []).length ? wiersze(p.grzywny.map((g) => ({ i: "waga", t: "Grzywna " + grosze(g.kw) + (g.dlug ? " – do zapłaty" : " – zapłacona"), s: [g.pw, g.m, g.kto ? "nałożył " + g.kto : "", kiedy(g.t)].filter(Boolean).join(" · "), p: (g.dlug ? "−" : "") + grosze(g.kw), k: g.dlug ? "minus" : "", o: g.dlug }))) : pusto("Brak grzywien."));
    if (p.cennik && (p.cennik.l || []).length) t.append(h2("Cennik grzywien – " + (p.cennik.m || "Twoje miasto")), tabela(["Wykroczenie", "Grzywna"], p.cennik.l.map((x) => [x.n, grosze(x.kw)]), [1]));
  },

  krolestwo(s) {
    const sw = K.swiat;
    s.append(glowa("Królestwo", "Włości i rody", "Które miasto jest w czyich rękach, ilu ma obywateli i kto z kim wojuje.", K.swiatT ? "stan z " + dataPl(K.swiatT) : null));
    const t = tresc(s);
    if (!sw) { t.append(brakSerwera()); return; }
    const rodyZ = new Set((sw.miasta || []).filter((m) => m.rod).map((m) => m.rod));
    t.append(liczby([[String(sw.online ?? "–"), "osób w grze"], [String((sw.miasta || []).length), "miast"], [String(rodyZ.size), "rody trzymające miasta"], [String((sw.rody || []).length), "rodów"]]));
    t.append(h2("Miasta"), tabela(["Miasto", "W rękach", "Włość", "Obywatele", "W grze"], (sw.miasta || []).map((m) => [el("b", null, m.m), m.rod ? herbik(m.kolor, m.rod) : "Korona", m.wlosc || "–", liczba(m.obyw), liczba(m.akt)]), [3, 4]));
    if ((sw.wlosci || []).length) t.append(h2("Włości"), wiersze(sw.wlosci.map((w) => ({ i: "korona", t: w.n, s: [w.stolica ? "stolica " + w.stolica : "", w.pan ? "pan: " + w.pan : "", w.opis].filter(Boolean).join(" · ") }))));
    if ((sw.rody || []).length) t.append(h2("Rody"), tabela(["Ród", "Członków", "Miasta"], sw.rody.map((r) => [herbik(r.kolor, r.n), liczba(r.czl), (r.miasta || []).join(", ") || "–"]), [1]));
    if ((sw.wojny || []).length) {
      const ST = { wojna: "wojna", sojusz: "sojusz", rozejm: "rozejm" };
      t.append(h2("Wojny i sojusze"), wiersze(sw.wojny.map((w) => ({ i: w.stan === "wojna" ? "tarcza" : "korona", t: w.a + " – " + w.b, s: (ST[w.stan] || w.stan) + (w.od ? " od " + dataPl(w.od, false) : ""), k: w.stan === "wojna" ? "minus" : "plus", p: ST[w.stan] || w.stan }))));
    }
  },

  ceny(s) {
    const sw = K.swiat;
    s.append(glowa("Królestwo", "Ceny w domach aukcyjnych", "Za ile towary idą między graczami: najtańsza oferta teraz i sprzedaż z ofert z ostatnich 7 dni.", K.swiatT ? "stan z " + dataPl(K.swiatT) : null));
    const t = tresc(s);
    if (!sw) { t.append(brakSerwera()); return; }
    const C = sw.ceny || [];
    if (!C.length) { t.append(pusto("W domach aukcyjnych nie ma teraz ofert.")); return; }
    const dz = (sw.dzialy || []).filter((d) => C.some((c) => c.d === d.k));
    const pole = el("label", "pole"); pole.append(el("span", null, "Szukaj towaru")); const q = el("input"); q.type = "search"; q.autocomplete = "off"; pole.append(q);
    const miejsce = el("div");
    let fd = "";
    const rysuj = () => {
      const f = q.value.trim().toLowerCase();
      const L = C.filter((c) => (!fd || c.d === fd) && (!f || String(c.n).toLowerCase().includes(f)));
      miejsce.replaceChildren(L.length ? tabela(["Towar", "Najtaniej", "Oferty", "Sztuk", "Sprzedano, 7 dni", "Średnio"], L.map((c) => {
        const n = el("span", "ks-tow"); n.append(ikona(c), el("b", null, c.n)); if (c.dn) n.append(el("small", null, c.dn));
        return [n, c.min !== undefined && c.min !== null ? grosze(c.min) : "–", liczba(c.oferty) + (c.domy > 1 ? " w " + c.domy + " domach" : ""), liczba(c.szt), liczba(c.sprz), c.sr ? grosze(c.sr) : "–"];
      }), [1, 2, 3, 4, 5]) : pusto("Nic nie pasuje."));
    };
    t.append(filtry([["", "Wszystko"], ...dz.map((d) => [d.k, d.n])], (k) => { fd = k; rysuj(); }), pole, miejsce);
    q.addEventListener("input", rysuj);
    rysuj();
    t.append(el("p", "uwagi", "Ceny za sztukę. Oferty domu aukcyjnego liczą się po pełnej wartości towaru."));
  },

  mapa(s) {
    s.append(glowa("Postać", "Mapa na żywo", "Gdzie jest teraz Twoja postać i ludzie z Twojego rodu – otwórz na drugim monitorze albo w telefonie i graj.", "region Kuttenbergu"));
    const t = tresc(s);
    if (!window.MapaNaZywo) { t.append(pusto("Mapa nie wczytała się. Odśwież stronę.")); return; }
    MapaNaZywo.otworz(t, {
      sb, konto: K.konto,
      imiePostaci: (id) => { const w = K.wiersze.find((x) => Number((x.karta || {}).id ?? x.id) === Number(id)); return w ? imie(w.karta) : null; },
      rodPostaci: (id) => { const w = K.wiersze.find((x) => Number((x.karta || {}).id ?? x.id) === Number(id)); return (w && w.karta && w.karta.rod) || null; },
    });
  },

  kalendarz(s) {
    const { L, zGry } = KAL.wydarzenia(K.swiat), n = KAL.teraz();
    s.append(glowa("Królestwo", "Kalendarz", "Wydarzenia królestwa – te same, co w grze pod /kalendarz i w „Obwieszczeniach”. Godziny podajemy w czasie polskim.",
      zGry ? "z gry" + (K.swiatT ? " · stan z " + dataPl(K.swiatT) : "") : "stały tydzień – gra jeszcze nie przysłała kalendarza"));
    const t = tresc(s);
    if (n.dz === null) { t.append(pusto("Nie da się teraz ustalić daty. Odśwież stronę.")); return; }
    const pon = n.dz - (n.d + 6) % 7;
    const tydz = KAL.wpisy(L, n, pon, 7);
    const dalej = KAL.wpisy(L, n, n.dz, 32).filter((x) => !x.bylo);
    const duza = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    // najbliższe albo trwające – obwieszczenie po dawnemu, godzina prawdziwa
    const nb = dalej[0];
    if (nb) {
      const b = el("div", "kal-najb" + (nb.trwa ? " trwa" : ""));
      const ik = el("span", "kal-znak"); ik.append(KAL.znak(nb.e.i));
      const o = el("div");
      o.append(el("small", null, nb.trwa ? "Trwa teraz" : "Najbliższe"), el("b", null, nb.e.t), el("span", "kal-kiedy", [nb.e.m, KAL.kiedyTxt(nb)].filter(Boolean).join(" · ")));
      o.append(el("q", null, duza(KAL.poDawnemu(nb.dz) || KAL.DNI_W[nb.wd]) + ", dnia " + KAL.slownie(nb.dz) +
        (nb.trwa ? ", od godziny " + nb.e.g + " do " + KAL.doGodz(KAL.minuty(nb.e.g) + nb.e.k) + "." : ", o godzinie " + nb.e.g + ".")));
      b.append(ik, o);
      t.append(b);
    } else t.append(pusto(zGry ? "Na najbliższy miesiąc nic nie zapisano. Wydarzenia wpisuje ekipa w grze." : "Brak wydarzeń."));
    // ten tydzień: pasek pn–nd i wpisy po kolei
    t.append(h2("Ten tydzień"));
    const pas = el("ol", "kal-tydz");
    for (let i = 0; i < 7; i++) {
      const dz = pon + i, w = tydz.filter((x) => x.dz === dz);
      const li = el("li", [dz === n.dz ? "dzis" : dz < n.dz ? "bylo" : "", w.length ? "ma" : ""].join(" ").trim() || null);
      li.title = KAL.DNI[(i + 1) % 7] + ", " + KAL.slownie(dz) + (w.length ? ": " + w.map((x) => x.e.g + " " + x.e.t).join(", ") : " – dzień pracy");
      li.append(el("small", null, KAL.DNI_KR[(i + 1) % 7]), el("b", null, String(KAL.dzienMies(dz))));
      const zn = el("span", "kal-zn");
      for (const x of w.slice(0, 2)) zn.append(KAL.znak(x.e.i));
      li.append(zn);
      pas.append(li);
    }
    t.append(pas);
    t.append(tydz.length ? wiersze(tydz.map((x) => {
      const pd = KAL.poDawnemu(x.dz);
      return {
        znak: KAL.znak(x.e.i), t: x.e.t, o: x.trwa, cl: x.bylo ? "bylo" : null,
        s: [KAL.DNI[x.wd] + ", " + KAL.slownie(x.dz) + (pd ? " (" + pd + ")" : ""), x.e.g + "–" + KAL.doGodz(KAL.minuty(x.e.g) + x.e.k), x.e.m, x.e.dz !== null ? "tylko tego dnia" : ""].filter(Boolean).join(" · "),
        s2: x.e.o, p: KAL.kiedyTxt(x), k: x.trwa ? "plus" : "",
      };
    })) : pusto("W tym tygodniu nic nie zapisano – dni pracy: handel, rzemiosło i sprawy u pisarza."));
    // dalej: jednorazowe po tym tygodniu (do miesiąca)
    const poza = dalej.filter((x) => x.e.dz !== null && x.dz > pon + 6).slice(0, 6);
    if (poza.length) t.append(h2("Dalej w kalendarzu"), wiersze(poza.map((x) => ({
      znak: KAL.znak(x.e.i), t: x.e.t, s: [KAL.DNI[x.wd] + ", " + KAL.slownie(x.dz), x.e.g, x.e.m].filter(Boolean).join(" · "), s2: x.e.o, p: KAL.kiedyTxt(x),
    }))));
    t.append(h2("W grze"), pusto("Herold ogłasza każde wydarzenie na czacie 30 i 10 minut przed startem i na początku. Kalendarz w grze: komenda /kalendarz i rozdział „Obwieszczenia” w księdze woźnego sądowego (w mieście bez woźnego – u pisarza). Wydarzenia wpisuje ekipa w Panelu."));
  },

  kronika(s) {
    const sw = K.swiat;
    s.append(glowa("Królestwo", "Kronika", "Wydarzenia królestwa – te same, co w grze w Księdze królestwa."));
    const t = tresc(s);
    if (!sw) { t.append(brakSerwera()); return; }
    if (!(sw.kronika || []).length) { t.append(pusto("Kronika jest jeszcze pusta.")); return; }
    for (const x of sw.kronika) { const w = el("div", "ks-kron"); w.append(el("small", null, dataPl(x.t)), el("p", null, x.x)); t.append(w); }
  },

  ustawienia(s) {
    s.append(glowa("Konto", "Ustawienia", "Hasło, połączenie z grą i usunięcie konta strony."));
    const t = tresc(s);
    t.append(USTAW);
    USTAW.hidden = false;
  },

  ekipa(s) {
    s.append(glowa("Konto", "Ekipa – wszystkie postacie", "Podgląd kart wszystkich postaci, do pomocy graczom. Tylko do odczytu."));
    const t = tresc(s);
    t.append(EKIPA);
    EKIPA.hidden = false;
    if (!ekipaDane.length) wczytajEkipe(K.konto);
  },
};
const USTAW = $("ust"), EKIPA = $("ekipa");

// ekipa: krótka karta wybranej postaci (bez listów – ekipa ich nie widzi)
function rysujPostac(cel, w, korony) {
  cel.replaceChildren();
  const k = w.karta || {}, m = k.majatek || {};
  const d = el("div", "ks-ekipa-karta");
  d.append(el("h3", "ks-h3", imie(k) + (k.w_grze ? " · w grze" : "")));
  d.append(el("p", "uwagi", [k.zawod, k.wiek ? k.wiek + " lat" : "", "stan z " + dataPl(w.aktualizacja), "ostatnio " + (k.w_grze ? "teraz" : kiedy(k.ostatnio))].filter(Boolean).join(" · ")));
  d.append(liczby([[grosze(m.grosze), "w sakiewce"], [grosze(m.lichwiarz), "u lichwiarza"], [liczba(korony), "korony konta"], [String((k.ekwipunek || []).length), "rzeczy"]]));
  const f = (k.fachy || []).map((x) => ({ i: "mlot", t: x.n + " – " + x.poz + ". poz.", s: x.stopien || "" }));
  if (f.length) d.append(wiersze(f));
  const mi = k.miasto || {};
  if (mi.m || k.rod) d.append(wiersze([mi.m ? { i: "wieza", t: mi.m, s: mi.stopien } : null, k.rod ? { i: "tarcza", t: k.rod.n, s: k.rod.ranga } : null].filter(Boolean)));
  if (k.historia) d.append(el("q", null, k.historia));
  cel.append(d);
}

function pokazKsiege(wiersze, korony) {
  K.wiersze = wiersze.sort((a, b) => (a.karta.id || a.id) - (b.karta.id || b.id));
  K.korony = korony || 0;
  const sel = $("ks-postac");
  sel.replaceChildren(...K.wiersze.map((w, i) => { const o = el("option", null, imie(w.karta) + (w.karta.w_grze ? " · w grze" : "")); o.value = i; return o; }));
  sel.hidden = K.wiersze.length < 2;
  const wGrze = K.wiersze.findIndex((w) => w.karta.w_grze);
  K.akt = Math.min(K.akt, Math.max(0, K.wiersze.length - 1));
  if (!K.zainicjowana) { K.akt = wGrze >= 0 ? wGrze : 0; K.zainicjowana = true; }
  sel.value = K.akt;
  pokazStrone(false);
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
    const loginGry = (user.user_metadata && user.user_metadata.z_gry && user.user_metadata.login) || "";
    const ktoTekst = loginGry ? "login: " + loginGry : (user.email || "");
    $("kto").textContent = ktoTekst;
    $("ust-haslo").hidden = !loginGry;
    $("f-zmien-haslo").hidden = !!loginGry;   // dawne konto e-mail – hasło zmienia się tutaj
    $("usun-opis").textContent = loginGry
      ? "Usuwa konto na stronie. Postacie w grze zostają, a przy następnym logowaniu w grze strona założy konto od nowa."
      : "Usuwa konto na stronie i połączenie z grą. Postacie w grze zostają.";
    await wczytajMape();
    const [pol, ekipa] = await Promise.all([
      sb.from("polaczenia").select("konto, od").eq("user_id", user.id).maybeSingle(),
      sb.rpc("czy_ekipa"),
    ]);
    if (pol.error) throw pol.error;
    const konto = pol.data && pol.data.konto;
    K.konto = konto; K.ekipa = !!ekipa.data;
    $("polacz").hidden = !!konto || !!loginGry;
    $("odlacz").hidden = !konto || !!loginGry;
    $("stan-polaczenia").textContent = loginGry
      ? (konto ? "Konto z loginu „" + loginGry + "” – połączone z grą samo, od " + dataPl(pol.data.od) + "." : "Konto z loginu „" + loginGry + "” czeka na dane z gry – zaloguj się w grze.")
      : (konto ? "Połączone od " + dataPl(pol.data.od) + "." : "Konto strony nie jest połączone z grą.");
    if (!konto) {
      $("moje").hidden = true; $("brak-postaci").hidden = true;
      $("panel").append(USTAW); USTAW.hidden = false;
      return;
    }
    const [ko, po, li] = await Promise.all([
      sb.from("konta").select("korony, ranga_nazwa, test").eq("konto", konto).maybeSingle(),
      sb.from("postacie").select("id, karta, aktualizacja").eq("konto", konto),
      sb.from("listy").select("id, postac, od, urzad, temat, tresc, pieczec, rod, t, czyt").eq("konto", konto).order("t", { ascending: false }).limit(400),
    ]);
    if (po.error) throw po.error;
    const sw = await sb.from("swiat").select("dane, aktualizacja").eq("srodowisko", ko.data && ko.data.test ? "test" : "glowny").maybeSingle();
    K.listy = li.error ? [] : (li.data || []);   // tabela listy przed aktualizacją bazy – bez listów
    K.swiat = (!sw.error && sw.data && sw.data.dane) || null;
    K.swiatT = (!sw.error && sw.data && sw.data.aktualizacja) || null;
    const wiersze = po.data || [];
    $("brak-postaci").hidden = wiersze.length > 0;
    $("moje").hidden = wiersze.length === 0;
    if (ko.data && ko.data.ranga_nazwa && ko.data.ranga_nazwa !== "Gracz") $("kto").textContent = ktoTekst + " · " + ko.data.ranga_nazwa;
    if (!$("strona").contains(USTAW)) USTAW.hidden = true;   // ustawienia – w zakładce księgi
    if (wiersze.length) pokazKsiege(wiersze, ko.data && ko.data.korony);
    else { $("panel").append(USTAW); USTAW.hidden = false; }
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
  // pola ekipy szukane w jej bloku – blok bywa odpięty od strony (inna zakładka), a dane mogą przyjść później
  const q = EKIPA.querySelector("#szukaj").value.trim().toLowerCase();
  const lista = EKIPA.querySelector("#lista-ekipy");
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
        komunikat("Rozłączono."); wczytajEkipe(K.konto);
      });
      n.append(b);
    }
    d.append(n);
    for (const w of pas) {
      const b = el("button", "p", nazwa(w) + (w.karta.w_grze ? " · w grze" : ""));
      b.type = "button";
      b.addEventListener("click", () => { const cel = EKIPA.querySelector("#postac-ekipy"); rysujPostac(cel, w, g.info.korony); cel.scrollIntoView({ behavior: "smooth", block: "start" }); });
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
  if (zdarzenie === "SIGNED_OUT" || !sesja) { if (window.MapaNaZywo) MapaNaZywo.zamknij(); pokaz("brama"); return; }
  if (zdarzenie === "SIGNED_IN" || zdarzenie === "INITIAL_SESSION" || zdarzenie === "USER_UPDATED") setTimeout(wczytajPanel, 0);
});
