// Kronikarz – bot Discorda serwera Crown & Soil (funkcja Supabase Edge, Deno).
// Obsługuje przyciski i okienka Discorda (Interactions Endpoint URL aplikacji „Kronikarz”):
//   • zgłoszenia: przycisk na kanale „pomoc” → okienko → prywatny kanał gracza i ekipy → „Przejmuję” / „Zamknij” → zapis do archiwum
//   • wybór fachu (zapas, gdy powitanie Discorda nie działa): lista na kanale → role fachów
//   • liczniki: POST /liczniki (z harmonogramu w bazie co 10 min) → nazwy kanałów „Gracze” i „Adres”
// Sekrety funkcji (Supabase → Edge Functions → Secrets): DISCORD_TOKEN (token bota); CRON_KLUCZ nieobowiązkowy (hasło harmonogramu);
// STATUS_URL (strona /status serwera gry) – tylko tam, bo to repo jest publiczne, a adresu serwera jeszcze nie podajemy.
// KONFIG (numery kanałów i ról) wpisuje discord/uloz.py po ułożeniu serwera – nie poprawiaj ręcznie.

const KONFIG: Konfig = /*KONFIG*/ {
  "app_id": "1576993301616263188",
  "bot_id": "1576993301616263188",
  "public_key": "de1cab7cdd3badf577d49be74ecdc99ecc923aa8c03eadc51ec5dcc3432b5f8e",
  "guild": "1576992556485574757",
  "kat_zgloszenia": "1581637315607003146",
  "kanal_archiwum": "1581637321831350343",
  "rola_dyzur": "1581637247621398698",
  "role_ekipa": [
    "1576999476604960900",
    "1576999480803459072",
    "1576999485031055512",
    "1577022777389617192"
  ],
  "role_fachow": {
    "Rolnik": "1576999505881079869",
    "Drwal": "1576999511228948671",
    "Górnik": "1576999515972435999",
    "Rybak": "1576999520213143622",
    "Zielarz": "1576999524277297152",
    "Myśliwy": "1576999528198967456",
    "Młynarz": "1581637207137980546",
    "Hodowca": "1581637212234186803",
    "Goniec": "1581637216076308691",
    "Woźnica": "1581637219225968741",
    "Kupiec": "1581637222396985374",
    "Karczmarz": "1581637225282543626",
    "Kowal": "1576999532548333740",
    "Płatnerz": "1581637228667605053",
    "Łuczarz": "1581637231443976303",
    "Stolarz": "1581637234434510848",
    "Krawiec": "1581637237144031264",
    "Piwowar": "1581637240214265978",
    "Alchemik": "1581637243376902274"
  },
  "licznik_gracze": "1581637252918804502",
  "licznik_adres": "1581637256278446080",
  "adres": "",
  "status_url": ""
} /*KONFIG*/;

interface Konfig {
  app_id: string;
  bot_id: string;
  public_key: string;
  guild: string;
  kat_zgloszenia: string;
  kanal_archiwum: string;
  rola_dyzur: string;
  role_ekipa: string[];
  role_fachow: Record<string, string>;
  licznik_gracze: string;
  licznik_adres: string;
  adres: string;
  status_url: string;
}

const API = "https://discord.com/api/v10";
const LIMIT_ZGLOSZEN = 2;
const ZLOTY = 0xc9a227;
const CZERWONY = 0xa83232;

const RODZAJE: Record<string, { nazwa: string; emoji: string }> = {
  wejscie: { nazwa: "Nie mogę wejść", emoji: "🚪" },
  pytanie: { nazwa: "Pytanie o grę", emoji: "❓" },
  skarga: { nazwa: "Skarga na gracza", emoji: "⚖️" },
  odwolanie: { nazwa: "Odwołanie od kary", emoji: "📜" },
  blad: { nazwa: "Błąd", emoji: "🐞" },
  inne: { nazwa: "Inne", emoji: "✉️" },
};

// uprawnienia (bity)
const P = {
  VIEW: 1n << 10n,
  SEND: 1n << 11n,
  EMBED: 1n << 14n,
  ATTACH: 1n << 15n,
  HIST: 1n << 16n,
  REACT: 1n << 6n,
  MANAGE_MSG: 1n << 13n,
  ADMIN: 1n << 3n,
};
const ROZMOWA = P.VIEW | P.SEND | P.EMBED | P.ATTACH | P.HIST | P.REACT;

// ---------- pomocnicze ----------

function tokenBota(): string {
  const t = (Deno.env.get("DISCORD_TOKEN") ?? "").trim();
  return t.startsWith("Bot ") ? t : `Bot ${t}`;
}

async function discord(metoda: string, sciezka: string, cialo?: unknown, proby = 3): Promise<any> {
  for (let i = 0; i < proby; i++) {
    const init: RequestInit = { method: metoda, headers: { Authorization: tokenBota(), "User-Agent": "DiscordBot (crownandsoil, 1.0)" } };
    if (cialo instanceof FormData) init.body = cialo;
    else if (cialo !== undefined) {
      init.body = JSON.stringify(cialo);
      (init.headers as Record<string, string>)["Content-Type"] = "application/json";
    }
    const r = await fetch(API + sciezka, init);
    if (r.status === 429) {
      const j = await r.json().catch(() => ({}));
      await new Promise((ok) => setTimeout(ok, Math.min(5000, ((j as any).retry_after ?? 1) * 1000)));
      continue;
    }
    if (r.status === 204) return null;
    const tekst = await r.text();
    if (!r.ok) throw new Error(`Discord ${metoda} ${sciezka}: ${r.status} ${tekst.slice(0, 300)}`);
    return tekst ? JSON.parse(tekst) : null;
  }
  throw new Error(`Discord ${metoda} ${sciezka}: za dużo zapytań`);
}

function hexNaBajty(h: string): Uint8Array {
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

let kluczPubliczny: CryptoKey | null = null;
async function podpisOk(req: Request, cialo: string): Promise<boolean> {
  const podpis = req.headers.get("X-Signature-Ed25519");
  const czas = req.headers.get("X-Signature-Timestamp");
  if (!podpis || !czas || !KONFIG.public_key) return false;
  try {
    if (!kluczPubliczny) {
      kluczPubliczny = await crypto.subtle.importKey("raw", hexNaBajty(KONFIG.public_key), { name: "Ed25519" }, false, ["verify"]);
    }
    return await crypto.subtle.verify("Ed25519", kluczPubliczny, hexNaBajty(podpis), new TextEncoder().encode(czas + cialo));
  } catch (_e) {
    return false;
  }
}

function json(dane: unknown, status = 200): Response {
  return new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });
}

const EFEMERYCZNA = 64;
function prywatnie(tresc: string): Response {
  return json({ type: 4, data: { content: tresc, flags: EFEMERYCZNA, allowed_mentions: { parse: [] } } });
}

function wTle(p: Promise<unknown>) {
  const z = p.catch((e) => console.error("tło:", e));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(z);
}

function czyEkipa(czlonek: any): boolean {
  if (!czlonek) return false;
  const prawa = BigInt(czlonek.permissions ?? "0");
  if ((prawa & P.ADMIN) || (prawa & P.MANAGE_MSG)) return true;
  const role: string[] = czlonek.roles ?? [];
  return role.some((r) => r === KONFIG.rola_dyzur || KONFIG.role_ekipa.includes(r));
}

function nazwaUzytkownika(czlonek: any): string {
  const u = czlonek?.user ?? {};
  return czlonek?.nick || u.global_name || u.username || "gracz";
}

function naSlug(t: string): string {
  const mapa: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
  const s = t.toLowerCase().replace(/[ąćęłńóśźż]/g, (z) => mapa[z] ?? z).normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (s || "gracz").slice(0, 40);
}

// ---------- zgłoszenia ----------

async function moje(uid: string): Promise<any[]> {
  const kanaly: any[] = await discord("GET", `/guilds/${KONFIG.guild}/channels`);
  return kanaly.filter((k) => k.parent_id === KONFIG.kat_zgloszenia && (k.topic ?? "").startsWith(`uid:${uid} `));
}

function okienko(rodzaj: string) {
  const r = RODZAJE[rodzaj] ?? RODZAJE.inne;
  return json({
    type: 9,
    data: {
      custom_id: `zgl:m:${rodzaj}`,
      title: `Zgłoszenie: ${r.nazwa}`.slice(0, 45),
      components: [
        { type: 1, components: [{ type: 4, custom_id: "postac", label: "Imię i nazwisko postaci", style: 1, required: false, max_length: 80, placeholder: "np. Jan z Miskovic" }] },
        { type: 1, components: [{ type: 4, custom_id: "opis", label: "Co się stało? Gdzie i kiedy?", style: 2, required: true, min_length: 5, max_length: 1500 }] },
      ],
    },
  });
}

function poleOkienka(dane: any, id: string): string {
  for (const wiersz of dane?.components ?? []) for (const c of wiersz.components ?? []) if (c.custom_id === id) return (c.value ?? "").trim();
  return "";
}

async function zalozZgloszenie(it: any, rodzaj: string) {
  const czlonek = it.member;
  const uid: string = czlonek.user.id;
  const r = RODZAJE[rodzaj] ?? RODZAJE.inne;
  const postac = poleOkienka(it.data, "postac");
  const opis = poleOkienka(it.data, "opis");
  const odpowiedz = (tresc: string) => discord("PATCH", `/webhooks/${KONFIG.app_id}/${it.token}/messages/@original`, { content: tresc });

  const juz = await moje(uid);
  if (juz.length >= LIMIT_ZGLOSZEN) {
    await odpowiedz(`Masz już ${juz.length} otwarte zgłoszenia: ${juz.map((k) => `<#${k.id}>`).join(", ")}. Dopisz się tam albo zamknij jedno z nich.`);
    return;
  }
  const nadpisania = [
    { id: KONFIG.guild, type: 0, allow: "0", deny: String(P.VIEW) },
    { id: uid, type: 1, allow: String(ROZMOWA), deny: "0" },
    ...[KONFIG.rola_dyzur, ...KONFIG.role_ekipa].filter(Boolean).map((id) => ({ id, type: 0, allow: String(ROZMOWA | P.MANAGE_MSG), deny: "0" })),
    { id: KONFIG.bot_id || KONFIG.app_id, type: 1, allow: String(ROZMOWA | P.MANAGE_MSG), deny: "0" },
  ];
  const kanal = await discord("POST", `/guilds/${KONFIG.guild}/channels`, {
    name: `zgłoszenie-${naSlug(nazwaUzytkownika(czlonek))}`,
    type: 0,
    parent_id: KONFIG.kat_zgloszenia,
    topic: `uid:${uid} · ${r.nazwa} · otwarte ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`,
    permission_overwrites: nadpisania,
  });
  await discord("POST", `/channels/${kanal.id}/messages`, {
    content: `${KONFIG.rola_dyzur ? `<@&${KONFIG.rola_dyzur}> ` : ""}nowe zgłoszenie od <@${uid}>`,
    allowed_mentions: { users: [uid], roles: KONFIG.rola_dyzur ? [KONFIG.rola_dyzur] : [] },
    embeds: [{
      title: `${r.emoji} ${r.nazwa}`,
      color: ZLOTY,
      fields: [
        { name: "Postać", value: postac || "nie podano", inline: true },
        { name: "Gracz", value: `<@${uid}>`, inline: true },
        { name: "Co się stało", value: opis.slice(0, 1024) },
      ],
      footer: { text: "Ekipa odpowie tutaj. Dopisz szczegóły, zrzuty albo nagrania." },
    }],
    components: [{
      type: 1,
      components: [
        { type: 2, style: 2, custom_id: "zgl:przejmij", label: "Przejmuję", emoji: { name: "🛎️" } },
        { type: 2, style: 4, custom_id: "zgl:zamknij", label: "Zamknij zgłoszenie", emoji: { name: "🔒" } },
      ],
    }],
  });
  await odpowiedz(`Twoje zgłoszenie jest tutaj: <#${kanal.id}>. Ekipa dostała powiadomienie.`);
}

async function zamknijZgloszenie(it: any) {
  const kanalId: string = it.channel_id;
  const kanal = await discord("GET", `/channels/${kanalId}`);
  if (kanal.parent_id !== KONFIG.kat_zgloszenia) return;
  // zapis rozmowy (do 500 wiadomości)
  let wszystkie: any[] = [];
  let przed = "";
  for (let i = 0; i < 5; i++) {
    const porcja: any[] = await discord("GET", `/channels/${kanalId}/messages?limit=100${przed ? `&before=${przed}` : ""}`);
    wszystkie = wszystkie.concat(porcja);
    if (porcja.length < 100) break;
    przed = porcja[porcja.length - 1].id;
  }
  wszystkie.reverse();
  const linie = wszystkie.map((m) => {
    const kto = m.member?.nick || m.author?.global_name || m.author?.username || "?";
    const czas = (m.timestamp ?? "").slice(0, 16).replace("T", " ");
    let t = m.content ?? "";
    for (const e of m.embeds ?? []) t += ` [${e.title ?? ""}] ${(e.fields ?? []).map((f: any) => `${f.name}: ${f.value}`).join(" | ")} ${e.description ?? ""}`;
    for (const a of m.attachments ?? []) t += ` (plik: ${a.url})`;
    return `[${czas}] ${kto}: ${t.trim()}`;
  });
  const przejeli = [...new Set(wszystkie.filter((m) => m.author?.id === (KONFIG.bot_id || KONFIG.app_id) && (m.content ?? "").includes("przejmuje zgłoszenie")).map((m) => (m.content.match(/<@(\d+)>/) ?? [])[1]).filter(Boolean))];
  const tematy = (kanal.topic ?? "").split(" · ");
  const gracz = (tematy[0] ?? "").replace("uid:", "");
  const zamyka = it.member.user.id;
  const fd = new FormData();
  fd.append("payload_json", JSON.stringify({
    embeds: [{
      title: `🗄️ ${kanal.name}`,
      color: CZERWONY,
      fields: [
        { name: "Rodzaj", value: tematy[1] ?? "?", inline: true },
        { name: "Gracz", value: gracz ? `<@${gracz}>` : "?", inline: true },
        { name: "Zamknął", value: `<@${zamyka}>`, inline: true },
        { name: "Przejęli", value: przejeli.length ? przejeli.map((p) => `<@${p}>`).join(", ") : "nikt", inline: true },
        { name: "Otwarte", value: (tematy[2] ?? "").replace("otwarte ", ""), inline: true },
        { name: "Wiadomości", value: String(wszystkie.length), inline: true },
      ],
      timestamp: new Date().toISOString(),
    }],
    allowed_mentions: { parse: [] },
    attachments: [{ id: 0, filename: `${kanal.name}.txt` }],
  }));
  fd.append("files[0]", new Blob([`${kanal.name}\n${kanal.topic ?? ""}\n\n${linie.join("\n")}\n`], { type: "text/plain" }), `${kanal.name}.txt`);
  if (KONFIG.kanal_archiwum) await discord("POST", `/channels/${KONFIG.kanal_archiwum}/messages`, fd);
  await discord("DELETE", `/channels/${kanalId}`);
}

// ---------- wybór fachu (zapas) ----------

async function ustawFachy(it: any): Promise<Response> {
  const uid: string = it.member.user.id;
  const wybrane: string[] = it.data.values ?? [];
  const wszystkie = Object.values(KONFIG.role_fachow);
  const ma: string[] = it.member.roles ?? [];
  const zmiany: Promise<unknown>[] = [];
  for (const rola of wszystkie) {
    const chce = wybrane.includes(rola);
    if (chce && !ma.includes(rola)) zmiany.push(discord("PUT", `/guilds/${KONFIG.guild}/members/${uid}/roles/${rola}`));
    if (!chce && ma.includes(rola)) zmiany.push(discord("DELETE", `/guilds/${KONFIG.guild}/members/${uid}/roles/${rola}`));
  }
  await Promise.all(zmiany);
  const nazwy = Object.entries(KONFIG.role_fachow).filter(([, id]) => wybrane.includes(id)).map(([n]) => n);
  return prywatnie(nazwy.length ? `Twoje role: ${nazwy.join(", ")}.` : "Zdjęto role fachów.");
}

// ---------- liczniki ----------

let ostatnieLiczniki = 0;

async function liczniki(): Promise<Record<string, unknown>> {
  const statusUrl = (Deno.env.get("STATUS_URL") ?? "").trim() || KONFIG.status_url;
  // bez adresu nie wiemy, czy serwer działa – nazwa kanału zostaje, zamiast pisać „wyłączony”
  if (!statusUrl) return { pominiete: true, powod: "brak STATUS_URL" };
  let nazwa = "🔴 Serwer: wyłączony";
  try {
    const r = await fetch(statusUrl, { signal: AbortSignal.timeout(6000) });
    const s: any = await r.json();
    const gracze = s.players ?? s.playerCount ?? s.online ?? s.clients ?? (Array.isArray(s.playerList) ? s.playerList.length : undefined);
    const max = s.maxPlayers ?? s.max_players ?? s.maxplayers ?? s.slots;
    const ile = Array.isArray(gracze) ? gracze.length : gracze;
    nazwa = ile === undefined ? "🟢 Serwer działa" : `🟢 Gracze: ${ile}${max ? `/${max}` : ""}`;
  } catch (_e) { /* serwer gry nie odpowiada */ }
  const wynik: Record<string, unknown> = { nazwa };
  if (KONFIG.licznik_gracze) {
    const k = await discord("GET", `/channels/${KONFIG.licznik_gracze}`);
    if (k.name !== nazwa) {
      await discord("PATCH", `/channels/${KONFIG.licznik_gracze}`, { name: nazwa }, 1).catch((e) => (wynik.blad = String(e)));
      wynik.zmiana = true;
    }
  }
  return wynik;
}

// ---------- wejście ----------

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const cialo = await req.text();

  if (url.pathname.endsWith("/liczniki")) {
    // CRON_KLUCZ nieobowiązkowy: ustawiony – wymagany nagłówek x-klucz; bez niego – najwyżej raz na 4 min na instancję
    // (licznik tylko czyta /status gry i zmienia nazwę jednego kanału, gdy się różni – nadużycie nic nie psuje).
    const klucz = Deno.env.get("CRON_KLUCZ") ?? "";
    if (klucz && req.headers.get("x-klucz") !== klucz) return json({ blad: "zły klucz" }, 401);
    if (!klucz) {
      if (Date.now() - ostatnieLiczniki < 240_000) return json({ pominiete: true });
      ostatnieLiczniki = Date.now();
    }
    return json(await liczniki());
  }

  if (req.method !== "POST" || !(await podpisOk(req, cialo))) return new Response("zły podpis", { status: 401 });
  const it = JSON.parse(cialo);

  if (it.type === 1) return json({ type: 1 }); // PING od Discorda
  if (!it.guild_id || it.guild_id !== KONFIG.guild) return prywatnie("Ten przycisk działa tylko na serwerze Crown & Soil.");

  if (it.type === 3) { // przycisk albo lista
    const id: string = it.data.custom_id ?? "";
    if (id.startsWith("zgl:o:")) {
      const juz = await moje(it.member.user.id);
      if (juz.length >= LIMIT_ZGLOSZEN) return prywatnie(`Masz już ${juz.length} otwarte zgłoszenia: ${juz.map((k) => `<#${k.id}>`).join(", ")}. Dopisz się tam albo zamknij jedno z nich.`);
      return okienko(id.slice(6));
    }
    if (id === "zgl:przejmij") {
      if (!czyEkipa(it.member)) return prywatnie("Zgłoszenie przejmuje ktoś z ekipy.");
      return json({ type: 4, data: { content: `🛎️ <@${it.member.user.id}> przejmuje zgłoszenie.`, allowed_mentions: { parse: [] } } });
    }
    if (id === "zgl:zamknij" || id === "zgl:zamknij:tak") {
      const kanal = await discord("GET", `/channels/${it.channel_id}`);
      if (kanal.parent_id !== KONFIG.kat_zgloszenia) return prywatnie("To nie jest kanał zgłoszenia.");
      if (!czyEkipa(it.member) && !(kanal.topic ?? "").startsWith(`uid:${it.member.user.id} `)) return prywatnie("Zgłoszenie zamyka jego autor albo ekipa.");
    }
    if (id === "zgl:zamknij") {
      return json({ type: 4, data: { flags: EFEMERYCZNA, content: "Zamknąć zgłoszenie? Rozmowa trafi do archiwum ekipy, a ten kanał zniknie.", components: [{ type: 1, components: [{ type: 2, style: 4, custom_id: "zgl:zamknij:tak", label: "Tak, zamknij" }] }] } });
    }
    if (id === "zgl:zamknij:tak") {
      wTle(zamknijZgloszenie(it));
      return json({ type: 7, data: { content: "Zamykam zgłoszenie…", components: [] } });
    }
    if (id === "fach:wybor") return await ustawFachy(it);
    return prywatnie("Ten przycisk już nie działa.");
  }

  if (it.type === 5) { // okienko wysłane
    const id: string = it.data.custom_id ?? "";
    if (id.startsWith("zgl:m:")) {
      wTle(zalozZgloszenie(it, id.slice(6)).catch(async (e) => {
        console.error(e);
        await discord("PATCH", `/webhooks/${KONFIG.app_id}/${it.token}/messages/@original`, { content: "Nie udało się założyć zgłoszenia. Spróbuj za chwilę albo napisz w grze /zgloszenie." }).catch(() => {});
      }));
      return json({ type: 5, data: { flags: EFEMERYCZNA } });
    }
  }
  return prywatnie("Nie rozumiem tej czynności.");
});
