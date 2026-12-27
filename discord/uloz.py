#!/usr/bin/env python3
"""Układanie Discorda Crown & Soil przez bota Kronikarza (REST API Discorda).

Użycie (z katalogu repo):
  python3 -I discord/uloz.py stan       – kopia obecnego stanu do /mnt/project-files/discord/kopia/ + krótki spis
  python3 -I discord/uloz.py plan       – co by się zmieniło (nic nie zapisuje na Discordzie)
  python3 -I discord/uloz.py wykonaj    – zmiany: role, kategorie, kanały, teksty, poradnik, powitanie, weryfikacja
  python3 -I discord/uloz.py pomoc      – wiadomość z przyciskami zgłoszeń na kanale „pomoc” (po wdrożeniu funkcji bota)
  python3 -I discord/uloz.py konfig     – wpisuje numery kanałów i ról do discord/bot/index.ts
  python3 -I discord/uloz.py kronika PLIK.md [everyone|powiadomienia] – wpis „Kronika zmian” na kanale zmiany-na-serwerze,
                                       z powiadomieniem @everyone albo roli 🔔 Powiadomienia (bez – cicho)

Token: w chmurze Claude dokleja go brama sieci (Network secret dla discord.com, nagłówek Authorization „Bot …”).
Na własnym komputerze: zmienna DISCORD_TOKEN. Skrypt nie usuwa cudzych wiadomości; teksty bota podmienia.
"""
import json, os, re, sys, time, datetime, pathlib
import requests

API = "https://discord.com/api/v10"
TU = pathlib.Path(__file__).resolve().parent
TRESCI = TU / "tresci"
KOPIA = pathlib.Path("/mnt/project-files/discord/kopia")
ZLOTY = 0xC9A227
WYKONAJ = False
S = requests.Session()
S.headers["User-Agent"] = "DiscordBot (crownandsoil, 1.0)"
if os.environ.get("DISCORD_TOKEN"):
    S.headers["Authorization"] = "Bot " + os.environ["DISCORD_TOKEN"].strip()

# uprawnienia
VIEW, SEND, HIST, REACT = 1 << 10, 1 << 11, 1 << 16, 1 << 6
EMBED, ATTACH = 1 << 14, 1 << 15
CONNECT, SPEAK = 1 << 20, 1 << 21
PUBTHR, PRIVTHR, SEND_THR = 1 << 35, 1 << 36, 1 << 38
CREATE_INV = 1 << 0
ROZMOWA = VIEW | SEND | HIST | REACT | EMBED | ATTACH


def api(metoda, sciezka, cialo=None, pliki=None, zapis=True):
    """Zapytanie do Discorda. Zapisy (POST/PATCH/PUT/DELETE) tylko przy WYKONAJ."""
    if metoda != "GET" and zapis and not WYKONAJ:
        print(f"    [plan] {metoda} {sciezka}")
        return {}
    for proba in range(6):
        if pliki:
            r = S.request(metoda, API + sciezka, data={"payload_json": json.dumps(cialo)}, files=pliki, timeout=30)
        else:
            r = S.request(metoda, API + sciezka, json=cialo, timeout=30)
        if r.status_code == 429:
            czekaj = float(r.json().get("retry_after", 2))
            time.sleep(min(czekaj + 0.3, 30))
            continue
        if r.status_code == 204:
            return None
        if r.status_code >= 400:
            raise SystemExit(f"Discord {metoda} {sciezka}: {r.status_code} {r.text[:400]}")
        if metoda != "GET":
            time.sleep(0.4)
        return r.json() if r.text else None
    raise SystemExit(f"Discord {metoda} {sciezka}: za dużo zapytań")


def baza(nazwa):
    """Nazwa kanału bez ozdobnika: '📜・regulamin' → 'regulamin', '🏰 BRAMA GRODU' → 'brama grodu'."""
    n = nazwa.split("・", 1)[1] if "・" in nazwa else nazwa
    n = re.sub(r"^[^\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ]+", "", n)
    return n.strip().lower()


# ---------------- plan serwera ----------------
# typy: 0 tekst, 2 głos, 4 kategoria, 5 ogłoszenia, 15 forum
# ow: 'kategoria' (jak kategoria), 'czytaj' (tylko odczyt), 'licznik', 'ekipa', 'ekipa+dyzur', 'zgloszenia'
PLAN = [
    {"k": "liczniki_kat", "nazwa": "👑 CROWN & SOIL", "stare": ["crown & soil"], "ow": "licznik", "kanaly": [
        {"k": "licznik_gracze", "typ": 2, "nazwa": "🟢 Gracze: –", "ow": "licznik", "stale": False,
         "prefiksy": ["gracze:", "serwer działa"]},  # nazwę zmienia bot co 10 min (bot/index.ts) – szukam po początku
        {"k": "licznik_adres", "typ": 2, "nazwa": "📌 Adres: dismissed-biography.tun.ply.gg:26823", "ow": "licznik"},
    ]},
    {"k": "brama", "nazwa": "🏰 BRAMA GRODU", "stare": ["brama grodu"], "kanaly": [
        {"k": "powitanie", "typ": 0, "nazwa": "👋・powitanie", "tekst": "powitanie.md", "temat": "Witaj w krainie Crown & Soil – od czego zacząć"},
        {"k": "regulamin", "typ": 0, "nazwa": "📜・regulamin", "tekst": "regulamin.md", "temat": "Prawa grodu. Przeczytaj, zanim przejdziesz dalej."},
        {"k": "jak", "typ": 0, "nazwa": "🗝️・jak-dołączyć", "tekst": "jak.md", "temat": "Gra, KCD:MP, adres serwera i pierwsza postać"},
    ]},
    {"k": "obw", "nazwa": "📯 OBWIESZCZENIA", "stare": ["obwieszczenia"], "kanaly": [
        {"k": "ogloszenia", "typ": 5, "nazwa": "📣・ogłoszenia"},
        {"k": "zmiany", "typ": 0, "nazwa": "🛠️・zmiany-na-serwerze", "temat": "Kronika zmian – co nowego w grze"},
        {"k": "ankiety", "typ": 0, "nazwa": "📊・ankiety"},
    ]},
    {"k": "poradnik_kat", "nazwa": "📚 PORADNIK", "stare": ["kronika", "poradnik"], "kanaly": [
        {"k": "zasady", "typ": 0, "nazwa": "⚖️・zasady-rp", "tekst": "zasady.md", "temat": "Prawa krainy – zasady odgrywania postaci"},
        {"k": "prawa_wojny", "typ": 0, "nazwa": "⚔️・prawa-wojny", "tekst": "prawa-wojny.md", "temat": "Napady, porwania, wojny rodów, oblężenia i najazdy", "ow": "czytaj"},
        {"k": "poradnik", "typ": 15, "nazwa": "📚・poradnik", "temat": "Przewodnik po grze w ośmiu rozdziałach. Pytania zadawaj w karczmie albo na kanale pomoc.", "ow": "czytaj", "forum": "poradnik"},
        {"k": "klawisze", "typ": 0, "nazwa": "⌨️・klawisze-i-komendy", "tekst": "klawisze.md", "temat": "Klawisze i komendy gracza", "ow": "czytaj"},
        {"k": "lore", "typ": 0, "nazwa": "🏞️・lore-krainy", "tekst": "lore.md", "temat": "Rok 1403, Miskovice, Suchodol i władza w krainie"},
        {"k": "faq", "typ": 0, "nazwa": "❓・faq", "tekst": "faq.md", "temat": "Najczęstsze pytania"},
    ]},
    {"k": "karczma", "nazwa": "🍺 KARCZMA", "stare": ["karczma"], "kanaly": [
        {"k": "ogolny", "typ": 0, "nazwa": "💬・ogólny"},
        {"k": "obrazy", "typ": 0, "nazwa": "🖼️・obrazy-i-filmy"},
        {"k": "memy", "typ": 0, "nazwa": "🤡・memy"},
        {"k": "propozycje", "typ": 15, "nazwa": "💡・propozycje"},
        {"k": "wypadlem", "typ": 0, "nazwa": "💥・wypadłem-z-gry", "temat": "Rozłączyło Cię w trakcie sceny? Napisz krótko: gdzie, z kim i czy wracasz. Jedna wiadomość na 5 minut.", "wolno": 300},
        {"k": "podziekowania", "typ": 0, "nazwa": "🤝・podziękowania", "temat": "Pochwal dobrą grę innych postaci – scena, przeciwnik, kompan. Jedna wiadomość na 10 minut.", "wolno": 600},
        {"k": "karczma1", "typ": 2, "nazwa": "🔊 Karczma I"},
        {"k": "karczma2", "typ": 2, "nazwa": "🔊 Karczma II"},
    ]},
    {"k": "rody_kat", "nazwa": "🛡️ RODY I CECHY", "stare": ["frakcje i cechy", "rody i cechy"], "kanaly": [
        {"k": "rody", "typ": 15, "nazwa": "🏰・rody", "stare": ["znajdź-frakcję", "rody"], "temat": "Rody serwera. Nowe rody ogłasza tu gra. Jeden wątek = jeden ród: kim jesteście, kogo szukacie."},
        {"k": "szukam", "typ": 0, "nazwa": "🧭・szukam-drużyny", "temat": "Szukasz kompanów, rodu albo ludzi do pracy? Napisz, kogo szukasz i kiedy grasz. Miasta i rody piszą, kogo potrzebują.", "wolno": 120},
        {"k": "targ", "typ": 0, "nazwa": "🛒・targ"},
    ]},
    {"k": "pomoc_kat", "nazwa": "🆘 POMOC", "stare": ["centrum pomocy", "pomoc"], "kanaly": [
        {"k": "pomoc", "typ": 0, "nazwa": "🆘・pomoc", "temat": "Przycisk = prywatne zgłoszenie do ekipy", "ow": "czytaj"},
        {"k": "blad", "typ": 15, "nazwa": "🐞・zgłoś-błąd", "temat_plik": "blad.md"},
        {"k": "poczekalnia", "typ": 2, "nazwa": "🔊 Poczekalnia"},
    ]},
    {"k": "kat_zgloszenia", "nazwa": "🎫 ZGŁOSZENIA", "stare": ["zgłoszenia"], "ow": "zgloszenia", "kanaly": []},
    {"k": "kancelaria", "nazwa": "🔒 KANCELARIA", "stare": ["kancelaria"], "kanaly": [
        {"k": "ekipa_czat", "typ": 0, "nazwa": "🗨️・ekipa-czat"},
        {"k": "ekipa_logi", "typ": 0, "nazwa": "📝・ekipa-logi"},
        {"k": "budowa", "typ": 0, "nazwa": "🔧・budowa-serwera"},
        {"k": "zgl_gra", "typ": 0, "nazwa": "📥・zgłoszenia-z-gry", "temat": "Zgłoszenia graczy z gry (/zgloszenie) – obsługa w panelu gry", "ow": "ekipa+dyzur"},
        {"k": "archiwum", "typ": 0, "nazwa": "🗄️・archiwum-zgłoszeń", "temat": "Zapis zamkniętych zgłoszeń z Discorda", "ow": "ekipa+dyzur"},
        {"k": "narada", "typ": 2, "nazwa": "🔊 Narada ekipy"},
        {"k": "pomoc1", "typ": 2, "nazwa": "🔊 Pomoc #1"},
        {"k": "pomoc2", "typ": 2, "nazwa": "🔊 Pomoc #2"},
        {"k": "pomoc3", "typ": 2, "nazwa": "🔊 Pomoc #3"},
    ]},
]

FACHY = [("Rolnik", "🌾"), ("Drwal", "🌲"), ("Górnik", "⛏️"), ("Rybak", "🎣"), ("Zielarz", "🌿"), ("Myśliwy", "🏹"),
         ("Młynarz", "⚙️"), ("Hodowca", "🐓"), ("Goniec", "📨"), ("Woźnica", "🐴"), ("Kupiec", "💰"), ("Karczmarz", "🍺")]
RZEMIOSLA = [("Kowal", "⚒️"), ("Płatnerz", "🛡️"), ("Złotnik", "💍"), ("Łuczarz", "🏹"), ("Stolarz", "🪚"), ("Krawiec", "🧵"), ("Piwowar", "🍻"), ("Alchemik", "⚗️")]
ROLA_DYZUR = "🛎️ Dyżur"
EKIPA = ["⚔️ Administrator", "🛡️ Strażnik", "📜 Pisarz", "Członek Administracji"]  # Członek Administracji – rola ekipy dodana ręcznie po 30.11
KATEGORIE_OBCE_ZA = "kancelaria"  # kategorie spoza planu (np. STREFA ADMINISTRACJI) – zaraz za tą, w swojej kolejności
PORADNIK = [  # (plik, tytuł wątku)
    ("1-pierwsze-kroki.md", "I. Pierwsze kroki"), ("2-fachy.md", "II. Fachy"), ("3-rzemiosla.md", "III. Rzemiosła"),
    ("4-od-surowca.md", "IV. Od surowca do wyrobu"), ("5-handel.md", "V. Handel i pieniądze"), ("6-dom.md", "VI. Dom, konie i wozy"),
    ("7-miasto.md", "VII. Miasto, urzędy i rody"), ("8-prawo.md", "VIII. Prawo, walka i życie"),
]


# ---------------- odczyt ----------------
class Stan:
    def __init__(s):
        s.ja = api("GET", "/users/@me")
        gildie = api("GET", "/users/@me/guilds")
        g = next((x for x in gildie if "crown" in x["name"].lower()), gildie[0] if gildie else None)
        if not g:
            raise SystemExit("Kronikarz nie jest na żadnym serwerze – zaproś go linkiem OAuth2 (bot + Administrator).")
        s.gid = g["id"]
        s.gildia = api("GET", f"/guilds/{s.gid}?with_counts=true")
        s.role = api("GET", f"/guilds/{s.gid}/roles")
        s.kanaly = api("GET", f"/guilds/{s.gid}/channels")
        try:
            s.app = api("GET", "/oauth2/applications/@me")
        except SystemExit:
            s.app = {"id": s.ja["id"], "verify_key": ""}

    def rola(s, nazwa):
        return next((r for r in s.role if r["name"] == nazwa), None)

    def kategoria(s, wpis):
        for k in s.kanaly:
            if k["type"] == 4 and baza(k["name"]) in [baza(wpis["nazwa"])] + wpis.get("stare", []):
                return k
        return None

    def kanal(s, kat_id, wpis, wszedzie=False):
        imiona = [baza(wpis["nazwa"])] + [baza(x) for x in wpis.get("stare", [])]
        for k in s.kanaly:
            if k["type"] == 4:
                continue
            if (wszedzie or k.get("parent_id") == kat_id) and (baza(k["name"]) in imiona or
                                                                any(baza(k["name"]).startswith(x) for x in wpis.get("prefiksy", []))):
                return k
        return None


def wiadomosci(kanal_id, ile=50):
    return api("GET", f"/channels/{kanal_id}/messages?limit={ile}")


def zrzut_stanu(st):
    dane = {"czas": datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None).isoformat() + "Z", "gildia": st.gildia, "role": st.role, "kanaly": st.kanaly, "wiadomosci": {}}
    for k in st.kanaly:
        if k["type"] in (0, 5):
            try:
                dane["wiadomosci"][k["id"]] = wiadomosci(k["id"], 30)
            except SystemExit as e:
                dane["wiadomosci"][k["id"]] = str(e)
    for sc in ("onboarding", "welcome-screen"):
        try:
            dane[sc] = api("GET", f"/guilds/{st.gid}/{sc}")
        except SystemExit as e:
            dane[sc] = str(e)
    KOPIA.mkdir(parents=True, exist_ok=True)
    plik = KOPIA / f"stan-{datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None):%Y%m%d-%H%M%S}.json"
    plik.write_text(json.dumps(dane, ensure_ascii=False, indent=1), encoding="utf-8")
    return plik, dane


def wypisz(st, dane):
    g = st.gildia
    print(f"Serwer: {g['name']} – członków ok. {g.get('approximate_member_count')}, weryfikacja {g.get('verification_level')}, cechy: {', '.join(g.get('features', []))}")
    print(f"Bot: {st.ja['username']} ({st.ja['id']})")
    print("Role:", ", ".join(f"{r['name']}" for r in sorted(st.role, key=lambda r: -r["position"])))
    kat = sorted([k for k in st.kanaly if k["type"] == 4], key=lambda k: k["position"])
    bez = [k for k in st.kanaly if k["type"] != 4 and not k.get("parent_id")]
    for k in bez:
        print(f"  (bez kategorii) {k['name']} typ {k['type']}")
    for c in kat:
        print(f"[{c['name']}]")
        for k in sorted([k for k in st.kanaly if k.get("parent_id") == c["id"]], key=lambda k: (k["type"] == 2, k["position"])):
            w = dane["wiadomosci"].get(k["id"])
            opis = ""
            if isinstance(w, list):
                autorzy = {}
                for m in w:
                    autorzy[m["author"]["username"]] = autorzy.get(m["author"]["username"], 0) + 1
                opis = " · " + ", ".join(f"{a}×{n}" for a, n in autorzy.items()) if autorzy else " · pusty"
            print(f"  {k['name']} (typ {k['type']}){opis}")


# ---------------- teksty ----------------
def czesci(plik):
    """Plik .md → lista osadzeń: '# Tytuł' na początku części, części rozdziela linia '---'."""
    tekst = (TRESCI / plik).read_text(encoding="utf-8").strip()
    wynik = []
    for kawalek in re.split(r"\n---\n", tekst):
        linie = kawalek.strip().split("\n")
        tytul = linie[0][2:].strip() if linie and linie[0].startswith("# ") else None
        opis = "\n".join(linie[1:] if tytul else linie).strip()
        wynik.append({"title": tytul, "description": opis, "color": ZLOTY})
    return wynik


def podstaw(obj, mapa):
    s = json.dumps(obj, ensure_ascii=False)
    s = re.sub(r"<#kanal:(\w+)>", lambda m: f"<#{mapa.get(m.group(1), '0')}>", s)
    return json.loads(s)


def ten_sam(m, osadzenia):
    """Czy wiadomość bota ma już te same osadzenia (tytuł i treść) – wtedy jej nie ruszam (bez „edytowano”)."""
    e = m.get("embeds") or []
    return len(e) == len(osadzenia) and all((a.get("title") or None) == (b.get("title") or None) and
                                            (a.get("description") or "") == (b.get("description") or "") for a, b in zip(e, osadzenia))


def wklej_teksty(kanal_id, osadzenia, bot_id, komponenty=None):
    stare = [m for m in reversed(wiadomosci(kanal_id, 50)) if m["author"]["id"] == bot_id]
    if len(stare) == len(osadzenia) and not komponenty:
        ile = 0
        for m, e in zip(stare, osadzenia):
            if ten_sam(m, [e]):
                continue
            api("PATCH", f"/channels/{kanal_id}/messages/{m['id']}", {"content": "", "embeds": [e]})
            ile += 1
        print(f"    poprawione {ile} z {len(stare)} wiadomości bota")
        return
    for m in stare:
        api("DELETE", f"/channels/{kanal_id}/messages/{m['id']}")
    for i, e in enumerate(osadzenia):
        cialo = {"embeds": [e]}
        if komponenty and i == len(osadzenia) - 1:
            cialo["components"] = komponenty
        api("POST", f"/channels/{kanal_id}/messages", cialo)
    print(f"    usunięte {len(stare)}, wklejone {len(osadzenia)} wiadomości bota")


# ---------------- układanie ----------------
def nadpisania(rodzaj, st, kat, ids_rol):
    ev = st.gid
    ekipa = [ids_rol[n] for n in EKIPA if n in ids_rol]
    if rodzaj == "licznik":
        return [{"id": ev, "type": 0, "allow": str(VIEW), "deny": str(CONNECT)}]
    if rodzaj == "zgloszenia":
        return [{"id": ev, "type": 0, "allow": "0", "deny": str(VIEW)}] + \
               [{"id": r, "type": 0, "allow": str(ROZMOWA), "deny": "0"} for r in ekipa + [ids_rol[ROLA_DYZUR]]]
    baza_ow = [dict(o) for o in (kat or {}).get("permission_overwrites", [])]
    if rodzaj == "czytaj":
        nowe = [o for o in baza_ow if o["id"] != ev and o["id"] != ids_rol.get("🌾 Gracz")]
        nowe.append({"id": ev, "type": 0, "allow": str(VIEW | HIST | REACT), "deny": str(SEND | PUBTHR | PRIVTHR | SEND_THR)})
        if ids_rol.get("🌾 Gracz"):
            nowe.append({"id": ids_rol["🌾 Gracz"], "type": 0, "allow": str(VIEW | HIST | REACT), "deny": str(SEND | PUBTHR | PRIVTHR | SEND_THR)})
        return nowe
    if rodzaj == "ekipa+dyzur":
        return baza_ow + [{"id": ids_rol[ROLA_DYZUR], "type": 0, "allow": str(ROZMOWA), "deny": "0"}]
    return baza_ow


def uloz(st):
    ids = {}
    # 1. role
    print("ROLE")
    ids_rol = {r["name"]: r["id"] for r in st.role}
    for nazwa, _ in FACHY + RZEMIOSLA:
        if nazwa not in ids_rol:
            print(f"  nowa rola: {nazwa}")
            r = api("POST", f"/guilds/{st.gid}/roles", {"name": nazwa, "color": 0, "hoist": False, "mentionable": False, "permissions": "0"})
            ids_rol[nazwa] = r.get("id", f"<{nazwa}>")
    if ROLA_DYZUR not in ids_rol:
        print(f"  nowa rola: {ROLA_DYZUR}")
        r = api("POST", f"/guilds/{st.gid}/roles", {"name": ROLA_DYZUR, "color": 0xD4A017, "hoist": False, "mentionable": False, "permissions": "0"})
        ids_rol[ROLA_DYZUR] = r.get("id", "<dyzur>")

    # 2. kategorie i kanały
    print("KANAŁY")
    pozycje = []
    poz = 0
    uzyte = set()
    for kw in PLAN:
        kat = st.kategoria(kw)
        if not kat:
            print(f"  nowa kategoria: {kw['nazwa']}")
            ow = nadpisania(kw.get("ow", "kategoria"), st, None, ids_rol)
            kat = api("POST", f"/guilds/{st.gid}/channels", {"name": kw["nazwa"], "type": 4, "permission_overwrites": ow}) or {"id": f"<{kw['k']}>", "permission_overwrites": ow}
        elif kat["name"] != kw["nazwa"]:
            print(f"  kategoria: {kat['name']} → {kw['nazwa']}")
            api("PATCH", f"/channels/{kat['id']}", {"name": kw["nazwa"]})
        ids[kw["k"]] = kat["id"]
        pozycje.append({"id": kat["id"], "position": poz}); poz += 1
        for kn in kw["kanaly"]:
            k = st.kanal(kat["id"], kn) or st.kanal(kat["id"], kn, wszedzie=True)
            zmiany = {}
            if not k:
                print(f"  nowy kanał: {kn['nazwa']} w {kw['nazwa']}")
                cialo = {"name": kn["nazwa"], "type": kn["typ"], "parent_id": kat["id"],
                         "permission_overwrites": nadpisania(kn.get("ow", "kategoria"), st, kat, ids_rol)}
                if kn.get("temat") and kn["typ"] != 2:
                    cialo["topic"] = kn["temat"]
                if kn.get("temat_plik"):
                    cialo["topic"] = (TRESCI / kn["temat_plik"]).read_text(encoding="utf-8").strip()
                if kn.get("wolno"):
                    cialo["rate_limit_per_user"] = kn["wolno"]
                if kn["typ"] == 15:
                    cialo["default_sort_order"] = 1
                k = api("POST", f"/guilds/{st.gid}/channels", cialo) or {"id": f"<{kn['k']}>"}
            else:
                if k["name"] != kn["nazwa"] and kn.get("stale", True):
                    zmiany["name"] = kn["nazwa"]
                if k.get("parent_id") != kat["id"]:
                    zmiany["parent_id"] = kat["id"]
                temat = kn.get("temat")
                if kn.get("temat_plik"):
                    temat = (TRESCI / kn["temat_plik"]).read_text(encoding="utf-8").strip()
                if temat and kn["typ"] != 2 and (k.get("topic") or "") != temat:
                    zmiany["topic"] = temat
                if kn.get("wolno") and k.get("rate_limit_per_user") != kn["wolno"]:
                    zmiany["rate_limit_per_user"] = kn["wolno"]
                if kn.get("ow") in ("czytaj", "licznik", "ekipa+dyzur"):
                    zmiany["permission_overwrites"] = nadpisania(kn["ow"], st, kat, ids_rol)
                if kn["typ"] == 15 and kn.get("forum") and k.get("default_sort_order") != 1:
                    zmiany["default_sort_order"] = 1
                if zmiany:
                    print(f"  kanał {k['name']}: {', '.join(zmiany)}")
                    api("PATCH", f"/channels/{k['id']}", zmiany)
            ids[kn["k"]] = k["id"]
            uzyte.add(k["id"])
            pozycje.append({"id": k["id"], "position": poz}); poz += 1

    # stary kanał „zgłoszenia” (wzór do kopiowania) – zastąpiony przez „pomoc”
    for k in st.kanaly:
        if k["type"] == 0 and baza(k["name"]) == "zgłoszenia" and k["id"] not in uzyte:
            w = wiadomosci(k["id"], 50)
            obce = [m for m in w if m["author"]["id"] != st.ja["id"]]
            if obce:
                print(f"  stary kanał {k['name']}: {len(obce)} wiadomości graczy – przenoszę do KANCELARII jako „stare-zgłoszenia”")
                api("PATCH", f"/channels/{k['id']}", {"name": "📦・stare-zgłoszenia", "parent_id": ids["kancelaria"],
                                                     "permission_overwrites": nadpisania("kategoria", st, st.kategoria(PLAN[-1]), ids_rol)})
            else:
                print(f"  stary kanał {k['name']}: tylko wzór bota – usuwam")
                api("DELETE", f"/channels/{k['id']}")
    # kanały spoza planu zostają, na końcu swoich kategorii
    for k in st.kanaly:
        if k["type"] != 4 and k["id"] not in uzyte and baza(k["name"]) != "zgłoszenia":
            print(f"  zostaje bez zmian (spoza planu): {k['name']}")
    # kategorie spoza planu (STREFA ADMINISTRACJI itp.) zostają nietknięte, tylko w kolejności za KANCELARIĄ
    obce_kat = sorted([k for k in st.kanaly if k["type"] == 4 and k["id"] not in ids.values()], key=lambda k: k.get("position", 0))
    if obce_kat:
        for k in obce_kat:
            print(f"  zostaje bez zmian (kategoria spoza planu): {k['name']}")
        # kategorie mają osobną numerację względem siebie – przesuwamy plan za KANCELARIĄ o liczbę obcych
        kat_ids = [kw_id for kw_id in (ids.get(kw["k"]) for kw in PLAN) if kw_id]
        kol = []
        for kid in kat_ids:
            kol.append(kid)
            if kid == ids.get(KATEGORIE_OBCE_ZA):
                kol += [k["id"] for k in obce_kat]
        if ids.get(KATEGORIE_OBCE_ZA) not in kat_ids:
            kol += [k["id"] for k in obce_kat]
        poz_kat = {kid: i for i, kid in enumerate(kol)}
        pozycje = [p for p in pozycje if p["id"] not in poz_kat] + [{"id": kid, "position": i} for kid, i in poz_kat.items()]
    if pozycje:
        print(f"  kolejność: {len(pozycje)} pozycji")
        api("PATCH", f"/guilds/{st.gid}/channels", pozycje)
    return ids, ids_rol


def ekipa_w_kancelarii(st, ids, ids_rol):
    """Role ekipy (EKIPA), których brak w nadpisaniach KANCELARII i jej kanałów – dopisuje (PUT jednej roli, reszta bez zmian)."""
    kat = ids.get("kancelaria")
    if not kat:
        return
    for k in [x for x in st.kanaly if x["id"] == kat or x.get("parent_id") == kat]:
        jest = {o["id"] for o in k.get("permission_overwrites", [])}
        for n in EKIPA:
            rid = ids_rol.get(n)
            if rid and rid not in jest:
                print(f"  {k['name']}: dostęp dla roli {n}")
                api("PUT", f"/channels/{k['id']}/permissions/{rid}", {"type": 0, "allow": str(ROZMOWA | CONNECT | SPEAK), "deny": "0"})


def spolecznosc(st, ids):
    """Pytania powitalne Discorda wymagają trybu Społeczność (Community): regulamin, kanał wiadomości od Discorda dla ekipy,
    weryfikacja co najmniej niska, filtr treści dla wszystkich. Ochrona przed spamem: @everyone bez „wzmianki @everyone”."""
    ev = next((r for r in st.role if r["id"] == st.gid), None)
    MENTION_EVERYONE = 1 << 17
    if ev and int(ev["permissions"]) & MENTION_EVERYONE:
        print("OCHRONA: @everyone nie może już pingować wszystkich (@everyone/@here)")
        api("PATCH", f"/guilds/{st.gid}/roles/{st.gid}", {"permissions": str(int(ev["permissions"]) & ~MENTION_EVERYONE)})
    if st.gildia.get("preferred_locale") != "pl":
        print("JĘZYK SERWERA: polski (był " + str(st.gildia.get("preferred_locale")) + ")")
        api("PATCH", f"/guilds/{st.gid}", {"preferred_locale": "pl"})
    rola_bota = next((r for r in st.role if r["name"] == "nowa rola" and int(r["permissions"]) & 8), None)
    if rola_bota:  # rola z uprawnieniami administratora, którą właściciel dał Kronikarzowi 30.11 – tylko nazwa
        print("ROLA BOTA: „nowa rola” → „🤖 Kronikarz”")
        try:  # bot nie może zmienić swojej najwyższej roli (403) – wtedy nazwę zmienia właściciel w Ustawieniach serwera → Role
            api("PATCH", f"/guilds/{st.gid}/roles/{rola_bota['id']}", {"name": "🤖 Kronikarz"})
        except SystemExit:
            print("  nie da się z bota (to jego najwyższa rola) – nazwę zmienia właściciel ręcznie")
    if "COMMUNITY" in (st.gildia.get("features") or []):
        return
    print("SPOŁECZNOŚĆ (Community) – potrzebna do pytań powitalnych")
    api("PATCH", f"/guilds/{st.gid}", {"features": list(st.gildia.get("features") or []) + ["COMMUNITY"], "verification_level": 2,
                                        "explicit_content_filter": 2, "rules_channel_id": ids["regulamin"],
                                        "public_updates_channel_id": ids["ekipa_logi"]})
    st.gildia["features"] = list(st.gildia.get("features") or []) + ["COMMUNITY"]
    st.gildia["verification_level"] = 2


def czytanie_wiadomosci():
    """Zapis zgłoszeń do archiwum czyta wiadomości graczy – aplikacja bota potrzebuje „Message Content” (flaga 1<<19)."""
    app = api("GET", "/applications/@me")
    flagi = int(app.get("flags") or 0)
    if flagi & ((1 << 18) | (1 << 19)):
        return
    print("BOT: włączam czytanie treści wiadomości (Message Content) – do zapisu zgłoszeń w archiwum")
    api("PATCH", "/applications/@me", {"flags": flagi | (1 << 19)})


def teksty(st, ids):
    print("TEKSTY")
    for kw in PLAN:
        for kn in kw["kanaly"]:
            if kn.get("tekst") and kn["k"] in ids:
                print(f"  {kn['nazwa']}")
                if WYKONAJ:
                    wklej_teksty(ids[kn["k"]], podstaw(czesci(kn["tekst"]), ids), st.ja["id"])
    # poradnik – forum, od ostatniego rozdziału, żeby „I.” był na górze
    forum = ids.get("poradnik")
    print("  📚・poradnik (forum)")
    if not WYKONAJ:
        return
    watki = api("GET", f"/guilds/{st.gid}/threads/active").get("threads", [])
    watki += api("GET", f"/channels/{forum}/threads/archived/public?limit=100").get("threads", [])
    watki = [w for w in watki if w.get("parent_id") == forum]
    for plik, tytul in reversed(PORADNIK):
        osadzenia = podstaw(czesci("poradnik/" + plik), ids)
        osadzenia[0]["title"] = osadzenia[0]["title"] or tytul
        w = next((w for w in watki if w["name"] == tytul), None)
        if w and w.get("owner_id") == st.ja["id"]:
            pierwsza = api("GET", f"/channels/{w['id']}/messages/{w['id']}")
            if pierwsza and ten_sam(pierwsza, osadzenia):
                print(f"    bez zmian: {tytul}")
                continue
            if w.get("thread_metadata", {}).get("archived"):
                api("PATCH", f"/channels/{w['id']}", {"archived": False})
            api("PATCH", f"/channels/{w['id']}/messages/{w['id']}", {"embeds": osadzenia})
            print(f"    poprawiony wątek {tytul}")
        else:
            api("POST", f"/channels/{forum}/threads", {"name": tytul, "message": {"embeds": osadzenia}})
            print(f"    nowy wątek {tytul}")


def powitanie_discorda(st, ids, ids_rol):
    print("POWITANIE DISCORDA (pytania o fach) i EKRAN POWITALNY")
    domyslne = [ids[k] for k in ("powitanie", "regulamin", "jak", "ogloszenia", "zmiany", "zasady", "poradnik", "klawisze",
                                 "ogolny", "obrazy", "memy", "propozycje", "wypadlem", "podziekowania", "rody", "szukam", "targ", "pomoc", "blad") if k in ids]
    nr = (int(time.time() * 1000) - 1420070400000) << 22  # numer w stylu Discorda

    def opcje(lista):
        nonlocal nr
        wynik = []
        for nazwa, emoji in lista:
            nr += 1
            wynik.append({"id": str(nr), "title": nazwa, "emoji": {"name": emoji}, "role_ids": [ids_rol[nazwa]], "channel_ids": []})
        return wynik
    powiad = ids_rol.get("🔔 Powiadomienia")
    pytania = [
        {"id": str(nr + 100), "type": 0, "title": "Jaki masz fach? (możesz zaznaczyć dwa)", "single_select": False, "required": False, "in_onboarding": True, "options": opcje(FACHY)},
        {"id": str(nr + 200), "type": 0, "title": "Jakie rzemiosło?", "single_select": False, "required": False, "in_onboarding": True, "options": opcje(RZEMIOSLA)},
    ]
    if powiad:
        pytania.append({"id": str(nr + 300), "type": 0, "title": "Chcesz powiadomienia o ogłoszeniach?", "single_select": True, "required": False, "in_onboarding": True,
                        "options": [{"id": str(nr + 301), "title": "Tak, powiadamiaj mnie", "emoji": {"name": "🔔"}, "role_ids": [powiad], "channel_ids": []}]})
    try:
        api("PUT", f"/guilds/{st.gid}/onboarding", {"prompts": pytania, "default_channel_ids": domyslne, "enabled": True, "mode": 0})
        print("  pytania powitalne ustawione")
    except SystemExit as e:
        print(f"  pytania powitalne NIE weszły: {e}")
    ekran = {"enabled": True, "description": "Polski serwer roleplay KCD2 – rok 1403, fachy, rody, handel i prawo.",
             "welcome_channels": [
                 {"channel_id": ids["powitanie"], "description": "Od czego zacząć", "emoji_name": "👋"},
                 {"channel_id": ids["jak"], "description": "Instalacja i adres serwera", "emoji_name": "🗝️"},
                 {"channel_id": ids["poradnik"], "description": "Przewodnik po grze", "emoji_name": "📚"},
                 {"channel_id": ids["pomoc"], "description": "Zgłoszenie do ekipy", "emoji_name": "🆘"},
                 {"channel_id": ids["ogolny"], "description": "Przywitaj się", "emoji_name": "💬"}]}
    try:
        api("PATCH", f"/guilds/{st.gid}/welcome-screen", ekran)
        print("  ekran powitalny ustawiony")
    except SystemExit as e:
        print(f"  ekran powitalny NIE wszedł: {e}")
    if st.gildia.get("verification_level", 0) < 2:
        print("  weryfikacja: średnia (e-mail + 5 min na Discordzie)")
        api("PATCH", f"/guilds/{st.gid}", {"verification_level": 2})
    if ids.get("ogolny") and st.gildia.get("system_channel_id") != ids["ogolny"]:
        api("PATCH", f"/guilds/{st.gid}", {"system_channel_id": ids["ogolny"]})


def panel_pomocy(st, ids):
    przyciski = [("wejscie", "Nie mogę wejść", "🚪", 1), ("pytanie", "Pytanie o grę", "❓", 1), ("skarga", "Skarga na gracza", "⚖️", 2),
                 ("odwolanie", "Odwołanie od kary", "📜", 2), ("blad", "Błąd", "🐞", 2), ("inne", "Inne", "✉️", 2)]
    rzedy = [{"type": 1, "components": [{"type": 2, "style": s, "custom_id": f"zgl:o:{k}", "label": n, "emoji": {"name": e}} for k, n, e, s in przyciski[:3]]},
             {"type": 1, "components": [{"type": 2, "style": s, "custom_id": f"zgl:o:{k}", "label": n, "emoji": {"name": e}} for k, n, e, s in przyciski[3:]]}]
    print("PANEL POMOCY")
    if WYKONAJ:
        wklej_teksty(ids["pomoc"], podstaw(czesci("pomoc.md"), ids), st.ja["id"], komponenty=rzedy)


def zbierz_ids(st):
    ids = {}
    for kw in PLAN:
        kat = st.kategoria(kw)
        if not kat:
            continue
        ids[kw["k"]] = kat["id"]
        for kn in kw["kanaly"]:
            k = st.kanal(kat["id"], kn)
            if k:
                ids[kn["k"]] = k["id"]
    return ids


def konfig(st):
    ids = zbierz_ids(st)
    ids_rol = {r["name"]: r["id"] for r in st.role}
    k = {"app_id": st.app["id"], "bot_id": st.ja["id"], "public_key": st.app.get("verify_key", ""), "guild": st.gid,
         "kat_zgloszenia": ids.get("kat_zgloszenia", ""), "kanal_archiwum": ids.get("archiwum", ""),
         "rola_dyzur": ids_rol.get(ROLA_DYZUR, ""), "role_ekipa": [ids_rol[n] for n in EKIPA if n in ids_rol],
         "role_fachow": {n: ids_rol[n] for n, _ in FACHY + RZEMIOSLA if n in ids_rol},
         "licznik_gracze": ids.get("licznik_gracze", ""), "licznik_adres": ids.get("licznik_adres", ""),
         "adres": "dismissed-biography.tun.ply.gg:26823", "status_url": "http://dismissed-biography.tun.ply.gg:26823/status"}
    plik = TU / "bot" / "index.ts"
    src = plik.read_text(encoding="utf-8")
    src = re.sub(r"/\*KONFIG\*/[\s\S]*?/\*KONFIG\*/", "/*KONFIG*/ " + json.dumps(k, ensure_ascii=False, indent=2) + " /*KONFIG*/", src)
    plik.write_text(src, encoding="utf-8")
    (TU / "bot" / "konfig.json").write_text(json.dumps(k, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(k, ensure_ascii=False, indent=2))


def kronika(st, plik, ping=None):
    ids = zbierz_ids(st)
    tekst = pathlib.Path(plik).read_text(encoding="utf-8").strip()
    linie = tekst.split("\n")
    tytul = linie[0][2:].strip() if linie[0].startswith("# ") else "Kronika zmian"
    opis = "\n".join(linie[1:]).strip()
    kawalki, biezacy = [], ""
    for akapit in opis.split("\n\n"):
        if len(biezacy) + len(akapit) + 2 > 3900:
            kawalki.append(biezacy); biezacy = akapit
        else:
            biezacy = (biezacy + "\n\n" + akapit) if biezacy else akapit
    if biezacy:
        kawalki.append(biezacy)
    for i, k in enumerate(kawalki):
        cialo = {"embeds": [{"title": tytul if i == 0 else None, "description": podstaw(k, ids), "color": ZLOTY}]}
        if i == 0 and ping == "everyone":
            cialo["content"] = "@everyone"
            cialo["allowed_mentions"] = {"parse": ["everyone"]}
        elif i == 0 and ping == "powiadomienia":
            rola = next((r["id"] for r in st.role if r["name"] == "🔔 Powiadomienia"), None)
            if rola:
                cialo["content"] = f"<@&{rola}>"
                cialo["allowed_mentions"] = {"roles": [rola]}
        else:
            cialo["allowed_mentions"] = {"parse": []}
        api("POST", f"/channels/{ids['zmiany']}/messages", cialo)
    print(f"wpis „{tytul}” – {len(kawalki)} wiadomości")


def main():
    global WYKONAJ
    if len(sys.argv) < 2:
        print(__doc__); return
    cmd = sys.argv[1]
    WYKONAJ = cmd in ("wykonaj", "pomoc", "kronika")
    st = Stan()
    if cmd == "stan":
        plik, dane = zrzut_stanu(st)
        wypisz(st, dane)
        print(f"\nKopia: {plik}")
    elif cmd in ("plan", "wykonaj"):
        plik, _ = zrzut_stanu(st)
        print(f"Kopia przed zmianami: {plik}")
        ids, ids_rol = uloz(st)
        if WYKONAJ:
            st = Stan()
            ids = zbierz_ids(st)
            ids_rol = {r["name"]: r["id"] for r in st.role}
        ekipa_w_kancelarii(st, ids, ids_rol)
        teksty(st, ids)
        for krok in (spolecznosc, czytanie_wiadomosci):
            try:
                krok(st, ids) if krok is spolecznosc else krok()
            except SystemExit as e:
                print(f"  NIE weszło: {e}")
        if WYKONAJ:
            powitanie_discorda(st, ids, ids_rol)
    elif cmd == "pomoc":
        panel_pomocy(st, zbierz_ids(st))
    elif cmd == "konfig":
        konfig(st)
    elif cmd == "kronika":
        kronika(st, sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
