"""Próba uloz.py na udawanym Discordzie w stanie z 30.11 (jak po zaloz-discord.ps1 i otworz-kanaly.ps1).
python3 -I discord/proby/uloz_proba.py"""
import json, sys, pathlib, re, itertools, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import uloz

nr = itertools.count(1000)
BOT = "900"; GID = "1"
role = [{"id": GID, "name": "@everyone", "position": 0}]
for n in ["👑 Właściciel", "⚔️ Administrator", "🛡️ Strażnik", "📜 Pisarz", "🌾 Gracz", "🧺 Wędrowiec", "🔔 Powiadomienia",
          "Rolnik", "Drwal", "Górnik", "Rybak", "Zielarz", "Myśliwy", "Kowal", "Kronikarz"]:
    role.append({"id": str(next(nr)), "name": n, "position": len(role)})
kanaly, wiad, watki = [], {}, []
def kat(n, ow=None):
    k = {"id": str(next(nr)), "name": n, "type": 4, "position": len(kanaly), "permission_overwrites": ow or [{"id": GID, "type": 0, "allow": "0", "deny": "1024"}]}
    kanaly.append(k); return k["id"]
def kan(n, t, p, topic=None):
    k = {"id": str(next(nr)), "name": n, "type": t, "parent_id": p, "position": len(kanaly), "topic": topic, "permission_overwrites": []}
    kanaly.append(k); wiad[k["id"]] = []; return k["id"]
b = kat("🏰 BRAMA GRODU"); pw = kan("👋・powitanie", 0, b); rg = kan("📜・regulamin", 0, b); jk = kan("🗝️・jak-dołączyć", 0, b)
o = kat("📯 OBWIESZCZENIA"); kan("📣・ogłoszenia", 5, o); kan("🛠️・zmiany-na-serwerze", 0, o); kan("📊・ankiety", 0, o)
kr = kat("📖 KRONIKA"); zs = kan("⚖️・zasady-rp", 0, kr); kan("🏞️・lore-krainy", 0, kr); kan("❓・faq", 0, kr)
ka = kat("🍺 KARCZMA"); og = kan("💬・ogólny", 0, ka); kan("🖼️・obrazy-i-filmy", 0, ka); kan("🤡・memy", 0, ka); kan("💡・propozycje", 15, ka); kan("🔊 Karczma I", 2, ka); kan("🔊 Karczma II", 2, ka)
fr = kat("🛡️ FRAKCJE I CECHY"); zf = kan("🏹・znajdź-frakcję", 15, fr); kan("🛒・targ", 0, fr)
cp = kat("🔔 CENTRUM POMOCY"); zg = kan("🎫・zgłoszenia", 0, cp); kan("🐞・zgłoś-błąd", 15, cp); kan("🔊 Poczekalnia", 2, cp)
kc = kat("🔒 KANCELARIA"); [kan(n, 0, kc) for n in ["🗨️・ekipa-czat", "📝・ekipa-logi", "🔧・budowa-serwera"]]; [kan(n, 2, kc) for n in ["🔊 Narada ekipy", "🔊 Pomoc #1", "🔊 Pomoc #2", "🔊 Pomoc #3"]]
def msg(c, autor, tresc): wiad[c].insert(0, {"id": str(next(nr)), "author": {"id": autor, "username": "Kronikarz" if autor == BOT else "gracz"}, "content": tresc, "embeds": []})
msg(pw, BOT, "stare powitanie"); msg(rg, BOT, "stary regulamin 1"); msg(rg, BOT, "stary regulamin 2"); msg(jk, BOT, "biography.tun")
msg(zs, BOT, "stare zasady"); msg(og, "5", "siema"); msg(zg, BOT, "wzór zgłoszenia")
zapisy = []
class R:
    def __init__(s, kod, dane=None): s.status_code = kod; s._d = dane; s.text = "" if dane is None else json.dumps(dane)
    def json(s): return s._d
def fake(metoda, url, json=None, data=None, files=None, timeout=None):
    p = url.replace(uloz.API, ""); zapisy.append((metoda, p, json))
    if metoda == "GET":
        if p == "/users/@me": return R(200, {"id": BOT, "username": "Kronikarz"})
        if p == "/users/@me/guilds": return R(200, [{"id": GID, "name": "Crown & Soil | KCD2 Roleplay"}])
        if p.startswith(f"/guilds/{GID}?"): return R(200, {"id": GID, "name": "Crown & Soil | KCD2 Roleplay", "verification_level": 1, "features": ["COMMUNITY"]})
        if p == "/oauth2/applications/@me": return R(200, {"id": BOT, "verify_key": "ab" * 32})
        if p == f"/guilds/{GID}/roles": return R(200, role)
        if p == f"/guilds/{GID}/channels": return R(200, kanaly)
        if p.endswith("/onboarding") or p.endswith("/welcome-screen"): return R(200, {})
        if p == f"/guilds/{GID}/threads/active": return R(200, {"threads": watki})
        if "/threads/archived/public" in p: return R(200, {"threads": []})
        m = re.match(r"/channels/(\d+)/messages", p)
        if m: return R(200, list(wiad.get(m.group(1), [])))
    if metoda == "POST" and p == f"/guilds/{GID}/roles":
        r = {"id": str(next(nr)), "name": json["name"], "position": 1}; role.append(r); return R(200, r)
    if metoda == "POST" and p == f"/guilds/{GID}/channels":
        k = dict(json, id=str(next(nr))); kanaly.append(k); wiad[k["id"]] = []; return R(200, k)
    m = re.match(r"/channels/(\d+)$", p)
    if m and metoda == "PATCH":
        k = next(k for k in kanaly if k["id"] == m.group(1)); k.update(json); return R(200, k)
    if m and metoda == "DELETE":
        kanaly[:] = [k for k in kanaly if k["id"] != m.group(1)]; return R(204)
    m = re.match(r"/channels/(\d+)/messages/(\d+)$", p)
    if m and metoda == "DELETE":
        wiad[m.group(1)] = [x for x in wiad[m.group(1)] if x["id"] != m.group(2)]; return R(204)
    if m and metoda == "PATCH": return R(200, {})
    m = re.match(r"/channels/(\d+)/messages$", p)
    if m and metoda == "POST": msg(m.group(1), BOT, ""); return R(200, {"id": "1"})
    m = re.match(r"/channels/(\d+)/threads$", p)
    if m and metoda == "POST": watki.append({"id": str(next(nr)), "name": json["name"], "parent_id": m.group(1), "owner_id": BOT}); return R(200, {})
    return R(200, {})
uloz.S.request = fake
uloz.KOPIA = pathlib.Path(tempfile.mkdtemp())
uloz.time.sleep = lambda s: None

# 1. plan nic nie zapisuje
uloz.WYKONAJ = False
st = uloz.Stan(); uloz.uloz(st); uloz.teksty(st, uloz.zbierz_ids(st))
assert not [z for z in zapisy if z[0] != "GET"], "plan coś zapisał"
print("ok plan bez zapisów")
# 2. wykonaj
uloz.WYKONAJ = True
st = uloz.Stan(); ids, ids_rol = uloz.uloz(st); st = uloz.Stan(); ids = uloz.zbierz_ids(st)
uloz.teksty(st, ids); uloz.powitanie_discorda(st, ids, {r["name"]: r["id"] for r in st.role}); uloz.panel_pomocy(st, ids)
nazwy = {k["name"] for k in kanaly}
for n in ["📚 PORADNIK", "🛡️ RODY I CECHY", "🆘 POMOC", "🎫 ZGŁOSZENIA", "👑 CROWN & SOIL", "🏰・rody", "📚・poradnik", "⌨️・klawisze-i-komendy",
          "⚔️・prawa-wojny", "💥・wypadłem-z-gry", "🤝・podziękowania", "🧭・szukam-drużyny", "🆘・pomoc", "📥・zgłoszenia-z-gry", "🗄️・archiwum-zgłoszeń", "🟢 Gracze: –"]:
    assert n in nazwy, n
assert "🎫・zgłoszenia" not in nazwy and "📖 KRONIKA" not in nazwy and "🏹・znajdź-frakcję" not in nazwy
assert next(k for k in kanaly if k["name"] == "🏰・rody")["id"] == zf, "rody to ten sam kanał (webhook)"
print("ok kanały i kategorie")
assert {r["name"] for r in role} >= {"Młynarz", "Alchemik", "Karczmarz", "🛎️ Dyżur"} and sum(r["name"] == "Rolnik" for r in role) == 1
print("ok role bez dubli")
assert [m["content"] for m in wiad[og]] == ["siema"], "cudza wiadomość ruszona"
assert all(m["author"]["id"] == BOT for c in (pw, rg, jk, zs) for m in wiad[c])
assert len([z for z in zapisy if z[0] == "POST" and z[1] == f"/channels/{rg}/messages"]) == 1
print("ok teksty: stare bota zastąpione, cudze nietknięte")
assert len(watki) == 9 and [w["name"] for w in watki[-2:]] == ["I. Pierwsze kroki", "Najczęstsze pytania"]
print("ok poradnik: pytania na górze, potem 8 rozdziałów")
pom = next(k for k in kanaly if k["name"] == "🆘・pomoc")
ow = {o["id"]: o for o in pom["permission_overwrites"]}
assert int(ow[GID]["deny"]) & uloz.SEND and int(ow[GID]["allow"]) & uloz.VIEW
panel = [z for z in zapisy if z[0] == "POST" and z[1] == f"/channels/{pom['id']}/messages"][-1][2]
assert [c["custom_id"] for r in panel["components"] for c in r["components"]][0] == "zgl:o:wejscie"
print("ok pomoc: tylko odczyt, panel z 6 przyciskami")
tekst = json.dumps([z[2] for z in zapisy if z[2]], ensure_ascii=False)
assert "<#kanal:" not in tekst and "<#0>" not in tekst, re.findall(r"<#(?:kanal:\w+|0)>", tekst)[:5]
print("ok odnośniki do kanałów podstawione")
ukryte = {ids[kn["k"]]: kn["nazwa"] for kw in uloz.PLAN for kn in kw["kanaly"] if kn.get("ow") == "ukryte"}
assert len(ukryte) == 15
for k in kanaly:
    if k["id"] in ukryte:
        assert k["permission_overwrites"] == [{"id": GID, "type": 0, "allow": "0", "deny": str(uloz.VIEW)}] and k["parent_id"] == ids["kancelaria"], k["name"]
ekran = next(z for z in zapisy if z[1].endswith("/welcome-screen") and z[0] == "PATCH")[2]
wszystko = json.dumps(ekran)
for i, n in ukryte.items():
    assert f"<#{i}>" not in tekst and f'"channel_id": "{i}"' not in wszystko, n
    assert i not in next(z for z in zapisy if z[1].endswith("/onboarding") and z[0] == "PUT")[2]["default_channel_ids"], n
pokoj = {o["id"]: o for o in next(k for k in kanaly if k["name"] == "Pokój administracyjny")["permission_overwrites"]}
assert int(pokoj[GID]["allow"]) == uloz.VIEW and int(pokoj[GID]["deny"]) == uloz.CONNECT | uloz.HIST | uloz.SEND
print("ok schowane kanały: nikt ich nie widzi i nic do nich nie prowadzi; pokój administracyjny tylko do podglądu")
onb = next(z for z in zapisy if z[1].endswith("/onboarding") and z[0] == "PUT")[2]
assert len(onb["prompts"][0]["options"]) == 12 and len(onb["prompts"][1]["options"]) == 7 and len(onb["default_channel_ids"]) >= 7
print("ok pytania powitalne 12 + 7")
# 3. drugie uruchomienie nie dubluje
przed = len(kanaly), len(role), len(watki)
st = uloz.Stan(); uloz.uloz(st); st = uloz.Stan(); uloz.teksty(st, uloz.zbierz_ids(st))
assert (len(kanaly), len(role), len(watki)) == przed, ((len(kanaly), len(role), len(watki)), przed)
print("ok ponowne uruchomienie bez dubli")
# 4. adres serwera z nazwy kanału: nie cofany, bez drugiego kanału, trafia do „jak-dołączyć”
jak_teksty = lambda: [z[2]["embeds"][0]["description"] for z in zapisy if z[2] and f"/channels/{jk}/messages" in z[1]]
assert "Adres i datę otwarcia podamy tutaj" in jak_teksty()[-1]
ka_adres = next(k for k in kanaly if k["name"].startswith("📌 Adres")); ka_adres["name"] = "📌 Adres: przyklad.pl:7777"
st = uloz.Stan(); uloz.uloz(st); st = uloz.Stan(); uloz.teksty(st, uloz.zbierz_ids(st))
assert [k["name"] for k in kanaly if k["name"].startswith("📌 Adres")] == ["📌 Adres: przyklad.pl:7777"]
assert "`przyklad.pl:7777`" in jak_teksty()[-1] and "<<ADRES>>" not in jak_teksty()[-1]
print("ok adres z nazwy kanału")
