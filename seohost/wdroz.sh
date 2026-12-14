#!/bin/sh
# Crown & Soil – wgrywanie strony z GitHuba na hosting Seohost (DirectAdmin).
#
# Leży na hostingu w ~/strona_wdroz/wdroz.sh (NIE w public_html), uruchamia go cron co 5 minut:
#   */5 * * * *   /bin/sh /home/<użytkownik>/strona_wdroz/wdroz.sh >/dev/null 2>&1
#
# Co robi:
#   1. sprawdza najnowszy commit gałęzi main w github.com/jaroslawbobryk/crownandsoil (bez API i bez haseł –
#      repozytorium jest publiczne);
#   2. tylko gdy commit jest nowy: pobiera paczkę tego commita, wyrzuca z niej to, co nie jest stroną
#      (discord/, seohost/, .github/, pliki .md/.php/.py/.sh), kopiuje resztę do public_html;
#   3. z public_html usuwa tylko te pliki, które sam wgrał poprzednio, a których w nowej wersji już nie ma –
#      nie rusza .well-known (certyfikat SSL) ani niczego, co ktoś dołożył na hostingu ręcznie.
# Dziennik: ~/strona_wdroz/dziennik.log. Wymuszenie wgrania bez nowego commita: sh wdroz.sh --wymus
set -eu

REPO="jaroslawbobryk/crownandsoil"
GALAZ="main"
CEL="${CEL:-$HOME/domains/crownandsoil.pl/public_html}"
ROB="${ROB:-$HOME/strona_wdroz}"
DZIENNIK="$ROB/dziennik.log"

mkdir -p "$ROB"
if [ -f "$DZIENNIK" ] && [ "$(wc -l < "$DZIENNIK")" -gt 1000 ]; then
  tail -n 300 "$DZIENNIK" > "$DZIENNIK.t" && mv "$DZIENNIK.t" "$DZIENNIK"
fi
exec 2>>"$DZIENNIK"
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$DZIENNIK"; }

# jedna praca naraz (mkdir jest atomowe); blokada starsza niż 30 min zostaje po zerwanym przebiegu
BLOK="$ROB/blokada"
if ! mkdir "$BLOK" 2>/dev/null; then
  if [ -n "$(find "$BLOK" -maxdepth 0 -mmin +30 2>/dev/null)" ]; then
    rmdir "$BLOK" && mkdir "$BLOK"
  else
    exit 0
  fi
fi
trap 'rm -rf "$BLOK" "$ROB/nowa" "$ROB/paczka.tgz"' EXIT

# 1. najnowszy commit gałęzi
SHA=""
if command -v git >/dev/null 2>&1; then
  SHA=$(git ls-remote "https://github.com/$REPO.git" "refs/heads/$GALAZ" | cut -f1) || SHA=""
fi
if [ -z "$SHA" ]; then
  SHA=$(curl -fsS --max-time 30 "https://github.com/$REPO.git/info/refs?service=git-upload-pack" \
        | tr -d '\000' \
        | sed -n "s#^[0-9a-f]\{4\}\([0-9a-f]\{40\}\) refs/heads/$GALAZ\$#\1#p" | head -n 1) || SHA=""
fi
case "$SHA" in
  "" | *[!0-9a-f]*) log "BŁĄD: nie udało się odczytać commita gałęzi $GALAZ"; exit 1 ;;
esac
[ "${#SHA}" -eq 40 ] || { log "BŁĄD: dziwny commit '$SHA'"; exit 1; }

if [ "$SHA" = "$(cat "$ROB/ostatni" 2>/dev/null || true)" ] && [ "${1:-}" != "--wymus" ]; then
  exit 0
fi
log "pobieram $SHA"

# 2. paczka commita
rm -rf "$ROB/nowa"
mkdir "$ROB/nowa"
curl -fsSL --max-time 300 "https://codeload.github.com/$REPO/tar.gz/$SHA" -o "$ROB/paczka.tgz"
tar -xzf "$ROB/paczka.tgz" -C "$ROB/nowa"
SRC=$(find "$ROB/nowa" -mindepth 1 -maxdepth 1 -type d | head -n 1)
[ -n "$SRC" ] && [ -f "$SRC/index.html" ] || { log "BŁĄD: w paczce $SHA nie ma index.html – nic nie wgrywam"; exit 1; }

( cd "$SRC" && rm -rf discord seohost .github .nojekyll .gitignore .gitattributes )
find "$SRC" -type f \( -name '*.md' -o -name '*.php' -o -name '*.phtml' -o -name '*.py' -o -name '*.sh' \
     -o -name '*.mjs' -o -name '*.ts' \) -exec rm -f {} +

( cd "$SRC" && find . -type f | sed 's#^\./##' | LC_ALL=C sort ) > "$ROB/lista.nowa"

# 3. kopiowanie i sprzątanie plików, które zniknęły z repozytorium
mkdir -p "$CEL"
cp -R "$SRC/." "$CEL/"
if [ -f "$ROB/lista" ]; then
  LC_ALL=C comm -23 "$ROB/lista" "$ROB/lista.nowa" | while IFS= read -r f; do
    case "$f" in "" | /* | *..*) continue ;; esac
    rm -f "$CEL/$f" && log "usunięty $f"
  done
fi
mv "$ROB/lista.nowa" "$ROB/lista"
echo "$SHA" > "$ROB/ostatni"
log "wgrane $SHA ($(wc -l < "$ROB/lista" | tr -d ' ') plików) do $CEL"
