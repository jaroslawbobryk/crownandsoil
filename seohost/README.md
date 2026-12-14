# Strona na hostingu Seohost (crownandsoil.pl)

Strona to te same pliki co w tym repozytorium (gałąź `main`). Hosting sam je pobiera – nie trzeba nic wgrywać ręcznie
i nigdzie nie ma zapisanych haseł (repozytorium jest publiczne).

## Jak to działa

- Na hostingu (DirectAdmin) leży `~/strona_wdroz/wdroz.sh` – kopia pliku [`wdroz.sh`](wdroz.sh), poza `public_html`.
- Zadanie cron w DirectAdmin co 5 minut: `/bin/sh /home/<użytkownik>/strona_wdroz/wdroz.sh >/dev/null 2>&1`.
- Skrypt sprawdza najnowszy commit `main`; gdy jest nowy – pobiera go i kopiuje stronę do
  `~/domains/crownandsoil.pl/public_html`. Na stronę nie trafiają: `discord/`, `seohost/`, `.github/`, `.nojekyll`,
  pliki `.md`, `.php`, `.py`, `.sh`, `.mjs`, `.ts`.
- Z `public_html` usuwa tylko pliki, które sam wgrał wcześniej, a których już nie ma w repozytorium
  (`.well-known` – certyfikat SSL – i rzeczy dołożone ręcznie zostają).
- Dziennik: `~/strona_wdroz/dziennik.log` (pobrane commity, usunięte pliki, błędy).
- Wgranie od nowa bez nowego commita: `sh ~/strona_wdroz/wdroz.sh --wymus` (np. jednorazowe zadanie cron).

Czyli zmiana strony = commit (PR) na `main`; najpóźniej po 5 minutach jest na crownandsoil.pl.

## Zmiana skryptu

`wdroz.sh` na hostingu nie aktualizuje się sam (żeby commit w repozytorium nie mógł uruchamiać poleceń na hostingu).
Po zmianie tego pliku w repozytorium trzeba podmienić kopię na hostingu (Menedżer plików DirectAdmin).

## `.htaccess`

Plik `.htaccess` w głównym folderze repozytorium działa tylko na hostingu: https i adres bez `www`, stare adresy
`/crownandsoil/…` z GitHub Pages → nowe, pamięć podręczna (strony, skrypty i style – zawsze sprawdzane, obrazki – tydzień).

## Stary adres

Gdy crownandsoil.pl działa, `jaroslawbobryk.github.io/crownandsoil` dostaje linię w `<head>` stron (`index.html`,
`konto.html`), która przenosi na `https://crownandsoil.pl` z zachowaniem ścieżki i `#…` (stare zakładki i linki
z maili dalej działają). GitHub Pages zostaje włączone tylko po to.
