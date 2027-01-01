# Discord „Crown & Soil | KCD2 Roleplay”

Wszystko, co bot **Kronikarz** robi na Discordzie serwera.

| Plik | Co to |
|---|---|
| `uloz.py` | Układa Discorda: role (fachy, rzemiosła, 🛎️ Dyżur), kategorie, kanały, teksty, poradnik, pytania powitalne. `stan` → `plan` → `wykonaj`. Nie rusza cudzych wiadomości. |
| `tresci/` | Teksty kanałów (Markdown). `<#kanal:klucz>` zamienia się na odnośnik do kanału, a `<<ADRES>>` na adres serwera z nazwy kanału głosowego „📌 Adres: …”. Adresu nie wpisuj w repo (jest publiczne), zmień nazwę kanału. |
| `tresci/poradnik/` | 8 wątków forum „poradnik” (rozdziały jak na stronie). |
| `bot/index.ts` | Funkcja Supabase (Edge Function) – zgłoszenia (przycisk → okienko → prywatny kanał → ping Dyżuru → zamknięcie z zapisem do archiwum), wybór fachu, licznik graczy (`/liczniki` co 10 min z pg_cron). |
| `proby/` | `node --experimental-strip-types discord/proby/bot_proba.mjs` (bot), `python3 -I discord/proby/uloz_proba.py` (układanie na udawanym Discordzie). |

## Dostęp

Token Kronikarza **nigdy** w plikach ani w czacie:
- chmura Claude – sekret sieci środowiska (discord.com, nagłówek `Authorization`, przedrostek `Bot`);
- Supabase – sekret funkcji `DISCORD_TOKEN` (wpisuje właściciel), do tego `CRON_KLUCZ`;
- własny komputer – zmienna `DISCORD_TOKEN`.

## Wdrożenie bota (Supabase)

1. Funkcja `kronikarz` z `bot/index.ts`, **bez** sprawdzania JWT (Discord go nie wysyła).
2. Sekrety: `DISCORD_TOKEN`, `CRON_KLUCZ` (nieobowiązkowy), `STATUS_URL` – strona `/status` serwera gry dla licznika graczy. Adres serwera wpisuj tylko tam, nie w repo (jest publiczne). Bez `STATUS_URL` licznik nie zmienia nazwy kanału.
3. Discord Developer Portal → Kronikarz → *Interactions Endpoint URL* = adres funkcji (albo `PATCH /applications/@me`).
4. `python3 -I discord/uloz.py konfig` – numery kanałów i ról do `KONFIG`, ponowne wdrożenie.
5. pg_cron co 10 min: `POST …/kronikarz/liczniki` z nagłówkiem `x-klucz`.
6. `python3 -I discord/uloz.py pomoc` – panel z przyciskami na kanale 🆘・pomoc.

## Schowane kanały (1.01.2027)

Kategoria „🗃️ SCHOWANE” trzyma puste kanały, które widzą tylko osoby z rolą 👑 Właściciel. Żeby kanał wrócił: przeciągnij go do dawnej kategorii
(podana przy kanale w `PLAN` w `uloz.py`) i w ustawieniach kanału kliknij „Synchronizuj uprawnienia”, a potem przenieś jego wiersz w `PLAN`.
Prawa wojny są drugą wiadomością na zasadach RP, a najczęstsze pytania pierwszym wątkiem na forum poradnik.

## Gra → Discord

Serwer gry wysyła przez webhooki (blok DSC w `gamemodes/rp/rp.lua` repo BobileX/KCD2):
- nowe rody → forum 🏰・rody (`discord_webhook.txt`),
- `/zgloszenie` i prośby z tablicy → 📥・zgłoszenia-z-gry (`discord_zgloszenia.txt`).
Adresy webhooków są tylko w tych plikach w folderze serwera – nigdy w repo ani w czacie.
