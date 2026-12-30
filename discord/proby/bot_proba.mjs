// Próba funkcji Kronikarza bez sieci: udawany Discord, prawdziwe podpisy Ed25519.
// node --experimental-strip-types discord/proby/bot_proba.mjs
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const tu = dirname(fileURLToPath(import.meta.url));
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const pubHex = Buffer.from(await crypto.subtle.exportKey("raw", publicKey)).toString("hex");
const K = { app_id: "900", bot_id: "900", public_key: pubHex, guild: "1", kat_zgloszenia: "50", kanal_archiwum: "60", rola_dyzur: "70",
  role_ekipa: ["71"], role_fachow: { Rolnik: "81", Drwal: "82" }, licznik_gracze: "90", licznik_adres: "91",
  adres: "x:1", status_url: "http://gra/status" };
let src = readFileSync(join(tu, "../bot/index.ts"), "utf8");
src = src.replace(/\/\*KONFIG\*\/[\s\S]*?\/\*KONFIG\*\//, JSON.stringify(K));
const plik = join(mkdtempSync(join(tmpdir(), "kron-")), "index.ts");
writeFileSync(plik, src);

// udawany Deno i Discord
let handler; const env = { DISCORD_TOKEN: "abc", CRON_KLUCZ: "k1" }; const tlo = [];
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.EdgeRuntime = { waitUntil: (p) => tlo.push(p) };
const wywolania = []; let kanaly = []; const statusGry = { players: 3, maxPlayers: 32 };
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url === "http://nowa-gra/status") return new Response(JSON.stringify({ players: 0, maxPlayers: 32 }));
  if (url === "http://gra/status") return new Response(JSON.stringify(statusGry));
  const sciezka = url.replace("https://discord.com/api/v10", ""); const m = init.method || "GET";
  wywolania.push({ m, sciezka, body: init.body });
  assert.equal(init.headers.Authorization, "Bot abc");
  if (m === "GET" && sciezka === "/guilds/1/channels") return new Response(JSON.stringify(kanaly));
  if (m === "POST" && sciezka === "/guilds/1/channels") { const b = JSON.parse(init.body); const k = { id: "555", ...b }; kanaly.push(k); return new Response(JSON.stringify(k)); }
  if (m === "GET" && /^\/channels\/\d+$/.test(sciezka)) { const id = sciezka.split("/")[2]; if (id === "90") return new Response(JSON.stringify({ id, name: "stara" })); return new Response(JSON.stringify(kanaly.find((k) => k.id === id) || { id, parent_id: "999" })); }
  if (m === "GET" && sciezka.startsWith("/channels/555/messages")) return new Response(JSON.stringify([
    { id: "3", content: "dzięki", author: { username: "gracz" }, timestamp: "2026-12-13T12:02:00Z" },
    { id: "2", content: "🛎️ <@7001> przejmuje zgłoszenie.", author: { id: "900", username: "Kronikarz" }, timestamp: "2026-12-13T12:01:00Z" },
    { id: "1", content: "nowe", embeds: [{ title: "⚖️ Skarga", fields: [{ name: "Postać", value: "Jan" }] }], author: { id: "900" }, timestamp: "2026-12-13T12:00:00Z" }]));
  if (m === "DELETE" && sciezka === "/channels/555") { kanaly = kanaly.filter((k) => k.id !== "555"); return new Response(null, { status: 204 }); }
  return new Response(JSON.stringify({ ok: true }));
};
await import(plik);

async function wyslij(obj, zlyPodpis = false) {
  const cialo = JSON.stringify(obj); const czas = "1700000000";
  const sig = Buffer.from(await crypto.subtle.sign("Ed25519", privateKey, new TextEncoder().encode(czas + cialo))).toString("hex");
  const req = new Request("https://x/functions/v1/kronikarz", { method: "POST", body: cialo,
    headers: { "X-Signature-Ed25519": zlyPodpis ? sig.replace(/^../, "00") : sig, "X-Signature-Timestamp": czas } });
  const r = await handler(req); return { status: r.status, json: r.status === 200 ? await r.json() : null };
}
const gracz = { user: { id: "1001", username: "jarek", global_name: "Jarek Łódź" }, roles: [], permissions: "0" };
const ekipa = { user: { id: "7001", username: "admin" }, roles: ["71"], permissions: "0" };
let ok = 0; const t = (n) => { ok++; console.log("ok", n); };

assert.equal((await wyslij({ type: 1 }, true)).status, 401); t("zły podpis odrzucony");
assert.equal((await wyslij({ type: 1 })).json.type, 1); t("PING");
assert.equal((await wyslij({ type: 3, guild_id: "2", member: gracz, data: { custom_id: "zgl:o:skarga" } })).json.data.flags, 64); t("obcy serwer");
let r = await wyslij({ type: 3, guild_id: "1", member: gracz, data: { custom_id: "zgl:o:skarga" } });
assert.equal(r.json.type, 9); assert.equal(r.json.data.custom_id, "zgl:m:skarga"); t("przycisk → okienko");
r = await wyslij({ type: 5, guild_id: "1", member: gracz, token: "tok", data: { custom_id: "zgl:m:skarga", components: [
  { type: 1, components: [{ custom_id: "postac", value: "Jan z Miskovic" }] }, { type: 1, components: [{ custom_id: "opis", value: "Ukradł mi konia" }] }] } });
assert.equal(r.json.type, 5); await Promise.all(tlo.splice(0));
const zal = wywolania.find((w) => w.m === "POST" && w.sciezka === "/guilds/1/channels"); const zb = JSON.parse(zal.body);
assert.equal(zb.name, "zgłoszenie-jarek-lodz"); assert.equal(zb.parent_id, "50"); assert.ok(zb.topic.startsWith("uid:1001 · Skarga na gracza"));
assert.ok(zb.permission_overwrites.some((o) => o.id === "1" && o.deny === String(1n << 10n)));
const wiad = JSON.parse(wywolania.find((w) => w.m === "POST" && w.sciezka === "/channels/555/messages").body);
assert.ok(wiad.content.includes("<@&70>")); assert.deepEqual(wiad.allowed_mentions.roles, ["70"]); assert.equal(wiad.embeds[0].fields[2].value, "Ukradł mi konia");
assert.ok(JSON.parse(wywolania.find((w) => w.m === "PATCH" && w.sciezka === "/webhooks/900/tok/messages/@original").body).content.includes("<#555>")); t("okienko → kanał, ping dyżuru, link dla gracza");
kanaly.push({ id: "556", parent_id: "50", topic: "uid:1001 · Inne · x" });
r = await wyslij({ type: 3, guild_id: "1", member: gracz, data: { custom_id: "zgl:o:inne" } });
assert.equal(r.json.type, 4); assert.ok(r.json.data.content.includes("Masz już 2")); kanaly = kanaly.filter((k) => k.id !== "556"); t("limit 2 zgłoszeń");
r = await wyslij({ type: 3, guild_id: "1", channel_id: "555", member: gracz, data: { custom_id: "zgl:przejmij" } });
assert.equal(r.json.data.flags, 64); t("gracz nie przejmie");
r = await wyslij({ type: 3, guild_id: "1", channel_id: "555", member: ekipa, data: { custom_id: "zgl:przejmij" } });
assert.ok(r.json.data.content.includes("<@7001> przejmuje")); t("ekipa przejmuje");
const obcy = { user: { id: "2002", username: "obcy" }, roles: [], permissions: "0" };
r = await wyslij({ type: 3, guild_id: "1", channel_id: "555", member: obcy, data: { custom_id: "zgl:zamknij:tak" } });
assert.ok(r.json.data.content.includes("autor albo ekipa")); t("obcy nie zamknie");
r = await wyslij({ type: 3, guild_id: "1", channel_id: "777", member: ekipa, data: { custom_id: "zgl:zamknij" } });
assert.ok(r.json.data.content.includes("To nie jest kanał")); t("zamknij poza zgłoszeniem");
r = await wyslij({ type: 3, guild_id: "1", channel_id: "555", member: gracz, data: { custom_id: "zgl:zamknij" } });
assert.equal(r.json.data.components[0].components[0].custom_id, "zgl:zamknij:tak"); t("autor – pytanie o zamknięcie");
wywolania.length = 0;
r = await wyslij({ type: 3, guild_id: "1", channel_id: "555", member: gracz, data: { custom_id: "zgl:zamknij:tak" } });
assert.equal(r.json.type, 7); await Promise.all(tlo.splice(0));
const arch = wywolania.find((w) => w.m === "POST" && w.sciezka === "/channels/60/messages");
assert.ok(arch.body instanceof FormData); const pj = JSON.parse(arch.body.get("payload_json"));
assert.ok(pj.embeds[0].fields.find((f) => f.name === "Przejęli").value.includes("7001"));
const plikTxt = await arch.body.get("files[0]").text(); assert.ok(plikTxt.indexOf("Postać: Jan") < plikTxt.indexOf("dzięki"));
assert.ok(wywolania.some((w) => w.m === "DELETE" && w.sciezka === "/channels/555")); t("zamknięcie → archiwum z zapisem, kanał usunięty");
wywolania.length = 0;
r = await wyslij({ type: 3, guild_id: "1", member: { ...gracz, roles: ["82"] }, data: { custom_id: "fach:wybor", values: ["81"] } });
assert.ok(wywolania.some((w) => w.m === "PUT" && w.sciezka.endsWith("/roles/81"))); assert.ok(wywolania.some((w) => w.m === "DELETE" && w.sciezka.endsWith("/roles/82"))); t("wybór fachu");
let lr = await handler(new Request("https://x/functions/v1/kronikarz/liczniki", { method: "POST", headers: { "x-klucz": "zly" } })); assert.equal(lr.status, 401);
wywolania.length = 0;
lr = await handler(new Request("https://x/functions/v1/kronikarz/liczniki", { method: "POST", headers: { "x-klucz": "k1" } }));
const lj = await lr.json(); assert.equal(lj.nazwa, "🟢 Gracze: 3/32"); assert.ok(wywolania.some((w) => w.m === "PATCH" && w.sciezka === "/channels/90")); t("liczniki");
// adres serwera gry z sekretu funkcji ma pierwszeństwo przed KONFIG
env.STATUS_URL = "http://nowa-gra/status";
lr = await handler(new Request("https://x/functions/v1/kronikarz/liczniki", { method: "POST", headers: { "x-klucz": "k1" } }));
assert.equal((await lr.json()).nazwa, "🟢 Gracze: 0/32"); t("liczniki z STATUS_URL");
delete env.STATUS_URL;
delete env.CRON_KLUCZ;
lr = await handler(new Request("https://x/functions/v1/kronikarz/liczniki", { method: "POST" }));
const lj2 = await lr.json(); assert.ok(lj2.nazwa || lj2.pominiete);
lr = await handler(new Request("https://x/functions/v1/kronikarz/liczniki", { method: "POST" }));
assert.equal((await lr.json()).pominiete, true); t("liczniki bez klucza – najwyżej raz na 4 min");
// bez żadnego adresu nazwa kanału zostaje (nie piszemy „wyłączony”, gdy tego nie wiemy)
const plik2 = join(dirname(plik), "bez-adresu.ts");
writeFileSync(plik2, src.replace('"status_url":"http://gra/status"', '"status_url":""'));
await import(plik2); wywolania.length = 0;
lr = await handler(new Request("https://x/functions/v1/kronikarz/liczniki", { method: "POST" }));
assert.equal((await lr.json()).powod, "brak STATUS_URL"); assert.equal(wywolania.length, 0); t("bez STATUS_URL nazwa kanału bez zmian");
console.log(`\n${ok} prób przeszło`);
