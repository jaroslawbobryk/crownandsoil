// Ścieżki fachów i mapa „Kto komu co sprzedaje” (część #sciezki na stronie głównej).
// Zestawy, towary i siła powiązań policzone z receptur i zasad serwera (stan 2 stycznia 2027).
// Zmiana ikon: img/sciezki/towary.webp jest arkuszem po 10 w rzędzie, kolejność jak w IKONY.
(() => {
const KORZEN = document.getElementById("sciezki");
if (!KORZEN) return;

const IKONY = "polana drewno wegiel ruda stal srebro zloto sarna jelen okucia szalwia waleriana dziurawiec gorzalka wino olej kiel perla deski piora jajko miod maka cebula kapusta len runo guziki sprzaczki tynkal rubin pstrag karp chmiel winogrona piwo groty swinska plotno barwnik borowik gwozdzie jeczmien pszenica miodpitny nagietek piolunowka jastrzab miecz topor kord podkowa basinet kirys luk strzaly kusza chleb bulka tunika kaftan suknia buty krzyz kielich naszyjnik pierscien siodlo siodlo2 siodlo3 list kolo stol skrzynia krzeslo slod pakunek".split(" ");
const IKON_W_RZEDZIE = 10, IKON_RZEDOW = 8;

// klucz: [nazwa, obrazek, nazwa wpisu w Księdze]
const OSOBY = {
  drwal: ["Drwal", "drogi/drwal.jpg", "Drwal"], gornik: ["Górnik", "drogi/gornik.jpg", "Górnik"], mysliwy: ["Myśliwy", "drogi/mysliwy.jpg", "Myśliwy"],
  zielarz: ["Zielarz", "drogi/zielarz.jpg", "Zielarz"], rybak: ["Rybak", "drogi/rybak.jpg", "Rybak"], rolnik: ["Rolnik", "drogi/rolnik.jpg", "Rolnik"],
  mlynarz: ["Młynarz", "drogi/mlynarz.jpg", "Młynarz"], hodowca: ["Hodowca", "drogi/hodowca.jpg", "Hodowca"], goniec: ["Goniec", "drogi/goniec.jpg", "Goniec"],
  woznica: ["Woźnica", "drogi/woznica.jpg", "Woźnica"], kupiec: ["Kupiec", "drogi/kupiec.jpg", "Kupiec"], karczmarz: ["Karczmarz", "drogi/karczmarz.jpg", "Karczmarz"],
  kowal: ["Kowal", "drogi/kowal.jpg", "Kowalstwo"], platnerz: ["Płatnerz", "drogi/platnerz.jpg", "Płatnerstwo"], zlotnik: ["Złotnik", "drogi/zlotnik.jpg", "Złotnictwo"],
  luczarz: ["Łuczarz", "drogi/luczarz.jpg", "Łuczarstwo"], stolarz: ["Stolarz", "drogi/stolarz-2.jpg", "Stolarstwo"], krawiec: ["Krawiec", "drogi/krawiec-2.jpg", "Krawiectwo"],
  piwowar: ["Piwowar", "drogi/piwowar-2.jpg", "Piwowarstwo"], alchemik: ["Alchemik", "drogi/alchemik-2.jpg", "Alchemia"],
  duchowny: ["Duchowny", "drogi/duchowny.jpg"], miasto: ["Miasto", "sciezki/miasto.jpg"], gracze: ["Inni gracze", "sciezki/gracze.jpg"]
};

// fachy: [kto, zdanie, [[ikona, nazwa]…]]; rzemioslo, pomocnicze, stan: [kto, zdanie]; surowiec: 0–5 kropek
const SCIEZKI = [
  {id: "apteka", nazwa: "Klasztorna apteka",
    fachy: [["rybak", "Łowisz na sprzedaż: do kuchni i na skup miasta. Czasem trafi się perła do najlepszych mikstur.", [["pstrag", "Ryby"], ["perla", "Perły"]]],
            ["zielarz", "Zbierasz zioła. Bez nich nie powstanie prawie żadna mikstura.", [["szalwia", "Szałwia"], ["waleriana", "Waleriana"], ["dziurawiec", "Dziurawiec"]]]],
    rzemioslo: ["alchemik", "Warzysz mikstury, maści i wonne olejki."],
    pomocnicze: ["piwowar", "Pędzisz gorzałkę i robisz wino. Idą do połowy mikstur."],
    stan: ["duchowny", "Uzdrawiasz rannych w kościele. Ten stan nie zajmuje miejsca na fach."],
    wyroby: [["nagietek", "Nagietek"], ["piolunowka", "Piołunówka"], ["jastrzab", "Nocny jastrząb"]],
    kupuja: "Każdy, kto walczy, poluje albo rusza w drogę.",
    dokup: [["drwal", "węgiel drzewny"], ["mlynarz", "olej"], ["rolnik", "zboże i winogrona"], ["mysliwy", "kły dzika"]],
    surowiec: 3, slowo: "Ponad połowa",
    inaczej: "Rolnik zamiast rybaka. Masz wtedy własne zboże i winogrona na gorzałkę i wino, więc dokupujesz mniej."},
  {id: "kuznia", nazwa: "Kuźnia",
    fachy: [["gornik", "Kopiesz rudę i węgiel. Z pieca wychodzą żelazo, stal i miedź.", [["ruda", "Ruda"], ["wegiel", "Węgiel"], ["stal", "Stal"]]],
            ["drwal", "Masz własne drewno na strzały i bełty oraz węgiel drzewny.", [["polana", "Polana"], ["drewno", "Drewno"]]]],
    rzemioslo: ["kowal", "Kujesz miecze, topory, podkowy i groty."],
    pomocnicze: ["luczarz", "Osadzasz własne groty. Strzały i bełty wychodzą prosto z kuźni."],
    wyroby: [["miecz", "Miecze"], ["topor", "Topory"], ["podkowa", "Podkowy"], ["strzaly", "Strzały"]],
    kupuja: "Wojownicy i straż. Po okucia przychodzą inni rzemieślnicy.",
    dokup: [["mysliwy", "skóry na rękojeści"], ["hodowca", "skóra świńska i pióra"]],
    surowiec: 4, slowo: "Większość",
    inaczej: "Myśliwy zamiast drwala. Masz wtedy własne skóry na rękojeści, a jako pomocnicze bierzesz płatnerstwo."},
  {id: "zbrojownia", nazwa: "Zbrojownia",
    fachy: [["gornik", "Kopiesz rudę i węgiel. Zbroja to stal, miedź i srebro.", [["ruda", "Ruda"], ["stal", "Stal"], ["srebro", "Srebro"]]],
            ["mysliwy", "Dajesz skóry. Są w prawie każdej zbroi.", [["sarna", "Sarnia skóra"], ["jelen", "Jelenia skóra"]]]],
    rzemioslo: ["platnerz", "Kujesz hełmy, kirysy, kolczugi i nagolenniki."],
    pomocnicze: ["kowal", "Do zbroi dokładasz broń i podkowy."],
    wyroby: [["basinet", "Hełmy"], ["kirys", "Kirysy"], ["sprzaczki", "Sprzączki"]],
    kupuja: "Wojownicy, straż i najemnicy. Krawiec bierze guziki i sprzączki.",
    dokup: [["hodowca", "skóra świńska"], ["krawiec", "płótno lniane"]],
    surowiec: 5, slowo: "Prawie wszystko",
    inaczej: "Krawiectwo jako pomocnicze zamiast kowalstwa. Szyjesz wtedy przeszywanice pod zbroję."},
  {id: "luki", nazwa: "Łuki i strzały",
    fachy: [["drwal", "Rąbiesz polana na łuki, kusze i strzały.", [["polana", "Polana"], ["drewno", "Drewno"]]],
            ["mysliwy", "Dajesz skóry, a własne łuki sprawdzasz na polowaniu.", [["sarna", "Sarnia skóra"], ["jelen", "Jelenia skóra"]]]],
    rzemioslo: ["luczarz", "Strugasz łuki, składasz kusze, robisz strzały i bełty."],
    pomocnicze: ["kowal", "Kujesz własne groty i okucia."],
    wyroby: [["luk", "Łuki"], ["kusza", "Kusze"], ["strzaly", "Strzały"]],
    kupuja: "Myśliwi, straż i strzelcy.",
    dokup: [["gornik", "stal, żelazo i węgiel"], ["hodowca", "białe pióra"], ["stolarz", "deski na kusze"]],
    surowiec: 2, slowo: "Mniej niż połowa",
    inaczej: "Górnik zamiast myśliwego. Masz wtedy własny metal, a dokupujesz skóry."},
  {id: "browar", nazwa: "Browar",
    fachy: [["rolnik", "Uprawiasz zboże, chmiel i winogrona, zbierasz owoce w sadzie.", [["jeczmien", "Jęczmień"], ["chmiel", "Chmiel"], ["winogrona", "Winogrona"]]],
            ["mlynarz", "Z reszty zboża mielesz mąkę na sprzedaż i tłoczysz olej.", [["maka", "Mąka"], ["olej", "Olej"]]]],
    rzemioslo: ["piwowar", "Warzysz piwo, sycisz miody, robisz wino i gorzałkę."],
    pomocnicze: ["alchemik", "Z własnej gorzałki i wina warzysz mikstury."],
    wyroby: [["piwo", "Piwo"], ["miodpitny", "Miody pitne"], ["wino", "Wino"], ["gorzalka", "Gorzałka"]],
    kupuja: "Karczmarze, goście przy stole i alchemicy.",
    dokup: [["hodowca", "miód"], ["zielarz", "mięta i szałwia"]],
    surowiec: 3, slowo: "Ponad połowa",
    inaczej: "Hodowca zamiast młynarza. Masz wtedy własny miód do miodów pitnych."},
  {id: "karczma", nazwa: "Własna karczma",
    fachy: [["kupiec", "Tylko kupiec może kupić karczmę. Handluje też na drogach i straganach.", [["pakunek", "Pakunki kupieckie"]]],
            ["karczmarz", "Gotujesz i pieczesz dla gości.", [["chleb", "Chleb"], ["bulka", "Bułki"]]]],
    rzemioslo: ["piwowar", "Warzysz piwo i sycisz miody do własnego szynku."],
    pomocnicze: ["alchemik", "Podróżnym sprzedajesz mikstury na drogę."],
    wyroby: [["piwo", "Piwo"], ["miodpitny", "Miody pitne"], ["chleb", "Strawa"]],
    kupuja: "Goście karczmy, podróżni i każdy po ciężkiej pracy.",
    dokup: [["rolnik", "zboże, chmiel, warzywa"], ["mlynarz", "mąka"], ["hodowca", "mięso, jaja, miód"], ["rybak", "ryby"], ["mysliwy", "dziczyzna"]],
    surowiec: 0, slowo: "Nic, zarabiasz na gościach",
    inaczej: "Rolnik zamiast kupca. Masz własne zboże i warzywa, ale karczmy na własność już nie kupisz."},
  {id: "krawiec", nazwa: "Dom krawca",
    fachy: [["mysliwy", "Dajesz skóry na buty, rękawice i pasy. Strzyżesz też owce.", [["sarna", "Sarnia skóra"], ["jelen", "Jelenia skóra"], ["runo", "Wełna"]]],
            ["rolnik", "Uprawiasz len na płótno i nici.", [["len", "Len"]]]],
    rzemioslo: ["krawiec", "Szyjesz ubrania, płaszcze, buty i siodła."],
    pomocnicze: ["platnerz", "Robisz własne sprzączki i okucia."],
    wyroby: [["tunika", "Tuniki"], ["suknia", "Suknie"], ["buty", "Buty"], ["kaftan", "Kaftany"]],
    kupuja: "Wszyscy. Ubranie zużywa się od pracy.",
    dokup: [["zielarz", "pokrzywa, zioła na barwniki"], ["gornik", "żelazo, miedź i węgiel"], ["hodowca", "pióra i wosk"], ["platnerz", "posrebrzane guziki"]],
    surowiec: 3, slowo: "Ponad połowa",
    inaczej: "Zielarz zamiast rolnika. Masz wtedy własne barwniki, a len dokupujesz."},
  {id: "zlotnik", nazwa: "Złoto i klejnoty",
    fachy: [["gornik", "Srebro, złoto i kamienie trafiają się rzadko, ale to z nich żyje złotnik.", [["srebro", "Srebro"], ["zloto", "Złoto"], ["rubin", "Rubiny"]]],
            ["kupiec", "Sprzedajesz klejnoty bez pośrednika, ze straganu albo z nosidła na plecach.", [["pakunek", "Pakunki kupieckie"]]]],
    rzemioslo: ["zlotnik", "Robisz pierścienie, naszyjniki, krzyże i kielichy."],
    pomocnicze: ["kowal", "Między klejnotami kujesz broń i podkowy."],
    wyroby: [["pierscien", "Pierścienie"], ["naszyjnik", "Naszyjniki"], ["kielich", "Kielichy"]],
    kupuja: "Szlachta, duchowni i zakochani.",
    dokup: [["rybak", "perły"], ["krawiec", "płótno lniane"], ["miasto", "szafiry u kramarza"]],
    surowiec: 4, slowo: "Większość",
    inaczej: "Rybak zamiast kupca. Masz wtedy własne perły, a klejnoty wystawiasz na straganie."},
  {id: "wozy", nazwa: "Wozy i meble",
    fachy: [["drwal", "Ścinasz drzewa na deski i belki.", [["drewno", "Drewno"], ["polana", "Polana"]]],
            ["woznica", "Wozisz towary między miastami. Wóz masz z własnego warsztatu.", [["kolo", "Przewóz"]]]],
    rzemioslo: ["stolarz", "Składasz wozy, meble, beczki i skrzynie."],
    pomocnicze: ["luczarz", "Z drewna strugasz też łuki i strzały."],
    wyroby: [["kolo", "Wozy"], ["stol", "Stoły"], ["skrzynia", "Skrzynie"], ["krzeslo", "Krzesła"]],
    kupuja: "Woźnice, właściciele domów i rolnicy po pługi.",
    dokup: [["kowal", "okucia i gwoździe"], ["krawiec", "barwniki i płótno"], ["hodowca", "jajka do farb"]],
    surowiec: 2, slowo: "Mniej niż połowa",
    inaczej: "Hodowca zamiast woźnicy. Masz wtedy własne jajka do farb i konie do wozów."},
  {id: "stajnia", nazwa: "Stajnia",
    fachy: [["hodowca", "Hodujesz konie na sprzedaż, owce i ptactwo.", [["runo", "Wełna"], ["swinska", "Skóra świńska"], ["piora", "Pióra"]]],
            ["goniec", "Wozisz listy konno, więc konie i siodła znasz najlepiej.", [["list", "Listy"]]]],
    rzemioslo: ["krawiec", "Szyjesz siodła, uzdy i kropierze."],
    pomocnicze: ["platnerz", "Kujesz końskie naczółki i robisz sprzączki."],
    wyroby: [["siodlo", "Siodła zdobione"], ["siodlo3", "Siodła proste"], ["buty", "Wysokie buty"]],
    kupuja: "Wszyscy jeźdźcy, a konie także woźnice i gońcy.",
    dokup: [["mysliwy", "skóry"], ["stolarz", "deski"], ["rolnik", "len"]],
    surowiec: 1, slowo: "Niewiele, zarabiasz na koniach",
    inaczej: "Myśliwy zamiast gońca. Masz wtedy własne skóry na siodła."}
];

const LEWO = "gornik drwal mysliwy hodowca rolnik mlynarz zielarz rybak goniec woznica kupiec".split(" ");
const PRAWO = "kowal platnerz zlotnik luczarz stolarz krawiec piwowar karczmarz alchemik miasto gracze".split(" ");
const ZDANIE = {
  gornik: "Od niego zaczyna się każda zbroja i prawie każda broń.",
  drwal: "Bez niego nie ma desek, łuków ani ognia pod kotłem.",
  mysliwy: "Jego skóry są w zbrojach, butach, siodłach i rękojeściach.",
  hodowca: "Jeden żywi kuchnię, ubiera miasto i sadza ludzi na konie.",
  rolnik: "Z jego pola żyją młyn, browar, kuchnia i krosna.",
  mlynarz: "Zboże zamienia w mąkę, olej i paszę.",
  zielarz: "Jego zioła są w prawie każdej miksturze i w barwnikach.",
  rybak: "Ryby idą do kuchni i na skup, a rzadka perła do alchemika i złotnika.",
  goniec: "Żyje z listów, nie z surowca. Potrzebuje dobrego konia.",
  woznica: "Przewozi kosze i worki do magazynów w miastach.",
  kupiec: "Kupuje u jednych, sprzedaje drugim. Tylko on może kupić karczmę.",
  kowal: "Jego okuć potrzebuje połowa warsztatów, a broni całe miasto.",
  platnerz: "Składa metal i skóry w hełmy, kirysy i kolczugi.",
  zlotnik: "Z kruszcu i kamieni robi pierścienie, naszyjniki i kielichy.",
  luczarz: "Łączy drewno, metal, skórę i pióra w łuki, kusze i strzały.",
  stolarz: "Wozy, meble, beczki i narzędzia dla całej wsi.",
  krawiec: "Kupuje u prawie każdego, za to ubrań potrzebują wszyscy.",
  piwowar: "Jego trunki stoją na stołach w karczmie i w pracowni alchemika.",
  karczmarz: "Jego kuchnia skupuje od całej okolicy.",
  alchemik: "Zioła, gorzałkę i olej zamienia w mikstury.",
  miasto: "Magazyn miasta skupuje surowce, gdy nie ma innego kupca.",
  gracze: "Do nich trafia wszystko, co powstało po drodze."
};
// od kogo, komu, co, jak często potrzebne (3 – prawie zawsze, 2 – często, 1 – czasem)
const HANDEL = [
  ["gornik", "platnerz", "stal, miedź, węgiel", 3], ["gornik", "kowal", "stal, żelazo, węgiel", 3], ["gornik", "zlotnik", "kruszec i kamienie", 3], ["gornik", "luczarz", "stal i żelazo", 3], ["gornik", "miasto", "ruda i węgiel", 2],
  ["drwal", "stolarz", "drewno na deski", 3], ["drwal", "luczarz", "polana", 3], ["drwal", "alchemik", "węgiel drzewny", 2], ["drwal", "karczmarz", "opał do kuchni", 1], ["drwal", "piwowar", "opał do kotła", 1], ["drwal", "rybak", "polana do wędzarni", 1], ["drwal", "miasto", "kosze drewna", 2],
  ["mysliwy", "platnerz", "skóry", 3], ["mysliwy", "krawiec", "skóry", 3], ["mysliwy", "luczarz", "skóry", 2], ["mysliwy", "kowal", "skóry na rękojeści", 2], ["mysliwy", "karczmarz", "dziczyzna", 1], ["mysliwy", "alchemik", "kły dzika", 1], ["mysliwy", "miasto", "skóry i mięso", 1],
  ["hodowca", "krawiec", "wełna, pióra, skóra", 3], ["hodowca", "karczmarz", "jaja, mięso, mleko", 2], ["hodowca", "luczarz", "pióra", 2], ["hodowca", "stolarz", "jajka do farb", 1], ["hodowca", "kowal", "skóra świńska", 1], ["hodowca", "platnerz", "skóra świńska", 1], ["hodowca", "piwowar", "miód", 2], ["hodowca", "goniec", "konie", 2], ["hodowca", "woznica", "konie", 2], ["hodowca", "miasto", "jaja, mleko, wełna", 1],
  ["rolnik", "piwowar", "zboże, chmiel, owoce", 3], ["rolnik", "krawiec", "len", 3], ["rolnik", "karczmarz", "warzywa i owoce", 3], ["rolnik", "mlynarz", "snopy zboża", 3], ["rolnik", "miasto", "plony", 2],
  ["mlynarz", "karczmarz", "mąka i olej", 2], ["mlynarz", "alchemik", "olej", 1], ["mlynarz", "hodowca", "pasza", 3], ["mlynarz", "miasto", "mąka i olej", 2],
  ["zielarz", "alchemik", "zioła", 3], ["zielarz", "krawiec", "zioła na barwniki", 2], ["zielarz", "karczmarz", "grzyby i zioła", 1], ["zielarz", "piwowar", "mięta i szałwia", 1], ["zielarz", "miasto", "zioła", 1],
  ["rybak", "karczmarz", "ryby i raki", 1], ["rybak", "alchemik", "perły", 1], ["rybak", "zlotnik", "perły", 1], ["rybak", "miasto", "kosze ryb", 2],
  ["goniec", "miasto", "listy", 3], ["woznica", "miasto", "przewóz towarów", 3], ["kupiec", "miasto", "pakunki kupieckie", 3],
  ["kowal", "platnerz", "okucia i stal", 3], ["kowal", "luczarz", "okucia i groty", 3], ["kowal", "stolarz", "okucia i gwoździe", 2], ["kowal", "krawiec", "okucia", 2], ["kowal", "gornik", "kilof", 1], ["kowal", "drwal", "siekiera", 1], ["kowal", "goniec", "podkowy", 1], ["kowal", "gracze", "broń", 3],
  ["platnerz", "krawiec", "guziki i sprzączki", 1], ["platnerz", "gracze", "zbroje", 3],
  ["zlotnik", "krawiec", "barwione złoto", 1], ["zlotnik", "gracze", "klejnoty", 3],
  ["luczarz", "mysliwy", "łuki i strzały", 2], ["luczarz", "gracze", "łuki i kusze", 3],
  ["stolarz", "luczarz", "deski na kusze", 1], ["stolarz", "woznica", "wozy", 2], ["stolarz", "rolnik", "pług", 1], ["stolarz", "mysliwy", "klatki, rama na skóry", 1], ["stolarz", "hodowca", "szczotka, maślnica", 1], ["stolarz", "kupiec", "nosidło", 1], ["stolarz", "krawiec", "deski na siodła", 1], ["stolarz", "gracze", "meble i wozy", 3],
  ["krawiec", "stolarz", "barwniki i płótno", 2], ["krawiec", "platnerz", "płótno lniane", 1], ["krawiec", "zlotnik", "płótno lniane", 1], ["krawiec", "goniec", "siodło i torba", 1], ["krawiec", "gracze", "ubrania i siodła", 3],
  ["piwowar", "alchemik", "gorzałka i wino", 2], ["piwowar", "karczmarz", "piwo i wino", 2], ["piwowar", "gracze", "trunki", 2],
  ["karczmarz", "gracze", "strawa i kufel", 3], ["alchemik", "gracze", "mikstury", 3]
];

const sieroty = t => String(t).replace(/(^|\s)([aiouwz]) /gi, "$1$2\u00a0");   // „i”, „z”, „w” nie zostają na końcu wiersza
const el = (znak, klasa, tekst) => { const e = document.createElement(znak); if (klasa) e.className = klasa; if (tekst != null) e.textContent = sieroty(tekst); return e; };
const obraz = k => { const i = el("img"); i.src = "img/" + OSOBY[k][1]; i.alt = ""; i.loading = "lazy"; i.decoding = "async"; return i; };
const twarz = (k, klasa) => { const s = el("span", "sc-twarz" + (klasa ? " " + klasa : "")); s.append(obraz(k)); return s; };
const ikona = k => {
  const n = IKONY.indexOf(k), s = el("span", "sc-ik"); s.setAttribute("aria-hidden", "true");
  s.style.backgroundPosition = (n % IKON_W_RZEDZIE) * 100 / (IKON_W_RZEDZIE - 1) + "% " + Math.floor(n / IKON_W_RZEDZIE) * 100 / (IKON_RZEDOW - 1) + "%";
  return s;
};
const spokojnie = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- ścieżki ----------
const lista = document.getElementById("sc-lista"), karta = document.getElementById("sc-karta");

// portret otwiera to samo okno z opisem, co karta fachu wyżej
function portret(k, duzy) {
  const wpis = OSOBY[k][2], karta = wpis && document.querySelector('.kf[data-wpis="' + wpis + '"]');
  const p = el(karta ? "button" : "span", "sc-portret" + (duzy ? " duzy" : ""));
  const r = el("span", "kf-obraz"); r.append(obraz(k)); p.append(r);
  if (karta) { p.type = "button"; p.setAttribute("aria-label", OSOBY[k][0] + ", przeczytaj, co robi"); p.addEventListener("click", () => karta.click()); }
  return p;
}
function towary(t, klasa) {
  const u = el("ul", "sc-towary" + (klasa ? " " + klasa : ""));
  t.forEach(([i, n]) => { const l = el("li"); l.append(ikona(i), el("span", "", n)); u.append(l); });
  return u;
}
function rola(rodzaj, [k, zdanie, t], klasa) {
  const d = el("div", "sc-rola " + klasa), o = el("div", "sc-opis");
  o.append(el("p", "sc-rodzaj", rodzaj), el("h4", "", OSOBY[k][0]), el("p", "", zdanie));
  if (t) o.append(towary(t));
  d.append(portret(k, klasa === "glowne"), o);
  return d;
}
function strzalka(klasa) {
  const s = el("div", "sc-strzalka " + klasa); s.setAttribute("aria-hidden", "true");
  s.innerHTML = klasa === "zbiega"
    ? '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 24C60 24 40 50 100 50"/><path d="M0 76C60 76 40 50 100 50"/></svg>'
    : '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 50H100"/></svg>';
  return s;
}
function pokazSciezke(nr, skup) {
  const s = SCIEZKI[nr];
  [...lista.children].forEach((b, i) => { b.setAttribute("aria-selected", i === nr); b.tabIndex = i === nr ? 0 : -1; if (skup && i === nr) b.focus(); });
  karta.setAttribute("aria-labelledby", "sc-t-" + s.id);

  const fachy = el("div", "sc-fachy");
  s.fachy.forEach((f, i) => fachy.append(rola((i ? "Drugi" : "Pierwszy") + " fach", f, "fach")));
  const srodek = el("div", "sc-srodek");
  srodek.append(rola("Rzemiosło główne", s.rzemioslo, "glowne"));
  const boki = el("div", "sc-boki"); boki.append(rola("Pomocnicze, do 50. poziomu", s.pomocnicze, "pom"));
  if (s.stan) boki.append(rola("Do tego stan", s.stan, "pom duch"));
  srodek.append(boki);
  const wynik = el("div", "sc-wynik");
  wynik.append(el("h4", "", "Twój towar"), towary(s.wyroby, "duze" + (s.wyroby.length === 3 ? " trzy" : "")), el("h4", "", "Kto kupuje"), el("p", "", s.kupuja));
  const rys = el("div", "sc-rys"); rys.append(fachy, strzalka("zbiega"), srodek, strzalka("prosto"), wynik);

  const dol = el("div", "sc-dol");
  const a = el("div", "sc-dokup"), ul = el("ul"); a.append(el("h4", "", "Dokupisz u innych"));
  s.dokup.forEach(([k, co]) => { const l = el("li"), t = el("span"); t.append(el("b", "", OSOBY[k][0]), sieroty(co)); l.append(twarz(k), t); ul.append(l); });
  a.append(ul);
  const b = el("div", "sc-surowiec"), kr = el("p", "sc-kropki");
  kr.setAttribute("role", "img"); kr.setAttribute("aria-label", s.surowiec + " na 5");
  for (let i = 0; i < 5; i++) kr.append(el("i", i < s.surowiec ? "pelna" : ""));
  b.append(el("h4", "", "Surowiec z własnej pracy"), kr, el("p", "", s.slowo));
  const c = el("div", "sc-inaczej"); c.append(el("h4", "", "Możesz też"), el("p", "", s.inaczej));
  dol.append(a, b, c);

  const tytul = el("h3", "", s.nazwa); tytul.id = "sc-tytul";
  karta.replaceChildren(tytul, rys, dol);
}
SCIEZKI.forEach((s, i) => {
  const b = el("button", "sc-wybor"); b.type = "button"; b.id = "sc-t-" + s.id;
  b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "sc-karta");
  const t = el("span", "sc-twarze");
  t.append(twarz(s.fachy[0][0]), twarz(s.fachy[1][0]), twarz(s.rzemioslo[0], "rzem")); if (s.stan) t.append(twarz(s.stan[0]));
  b.append(t, el("span", "sc-nazwa", s.nazwa), el("span", "sc-sklad", [s.fachy[0][0], s.fachy[1][0], s.rzemioslo[0]].map(k => OSOBY[k][0]).join(", ") + (s.stan ? ", " + OSOBY[s.stan[0]][0] : "")));
  b.addEventListener("click", () => {
    pokazSciezke(i);
    const r = karta.getBoundingClientRect();
    if (r.top > innerHeight * .55 || r.top < 0) karta.scrollIntoView({behavior: spokojnie.matches ? "auto" : "smooth", block: "start"});
  });
  b.addEventListener("keydown", e => {
    const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
    if (d) { e.preventDefault(); pokazSciezke((i + d + SCIEZKI.length) % SCIEZKI.length, true); }
  });
  lista.append(b);
});
pokazSciezke(0);

// ---------- kto komu co sprzedaje ----------
const mapa = document.getElementById("sm"), plansza = document.getElementById("sm-linie"), opis = document.getElementById("sm-opis");
const wezly = {}, NS = "http://www.w3.org/2000/svg";
[[LEWO, "sm-lewo"], [PRAWO, "sm-prawo"]].forEach(([kto, id]) => {
  const ul = document.getElementById(id);
  kto.forEach(k => {
    const l = el("li"), b = el("button", "sm-wezel"), t = el("span", "sm-tekst"), co = el("span", "sm-co");
    b.type = "button"; b.dataset.k = k; t.append(el("b", "", OSOBY[k][0]), co); b.append(t, twarz(k));
    b.addEventListener("click", () => wybierz(k));
    l.append(b); ul.append(l); wezly[k] = {b, co, lewo: id === "sm-lewo"};
  });
});
const linie = HANDEL.map(([od, komu, co, sila]) => {
  const p = document.createElementNS(NS, "path"); p.setAttribute("class", "sila" + sila); plansza.append(p);
  const wraca = HANDEL.some(h => h[0] === komu && h[1] === od);   // handel w obie strony: dwie linie obok siebie
  return {od, komu, co, p, dy: wraca ? (od < komu ? -3 : 3) : 0};
});
function rysujLinie() {
  const r = mapa.getBoundingClientRect(); if (!r.width) return;
  plansza.setAttribute("viewBox", "0 0 " + r.width + " " + r.height);
  const punkt = {};
  for (const k in wezly) {
    const t = wezly[k].b.lastChild.getBoundingClientRect();
    punkt[k] = [(wezly[k].lewo ? t.right + 3 : t.left - 3) - r.left, t.top + t.height / 2 - r.top];
  }
  const szer = punkt.kowal[0] - punkt.gornik[0];
  for (const l of linie) {
    const [x1, y1] = punkt[l.od].map((v, i) => v + (i ? l.dy : 0)), [x2, y2] = punkt[l.komu].map((v, i) => v + (i ? l.dy : 0));
    let a = x1 + (x2 - x1) * .5, b = a;
    if (wezly[l.od].lewo === wezly[l.komu].lewo) {   // ta sama strona: łuk do środka
      const wyg = Math.min(szer * .62, 26 + Math.abs(y2 - y1) * .42) * (wezly[l.od].lewo ? 1 : -1);
      a = x1 + wyg; b = x2 + wyg;
    }
    l.p.setAttribute("d", "M" + [x1, y1].map(Math.round) + "C" + [a, y1, b, y2, x2, y2].map(Math.round));
  }
}
function wybierz(k) {
  const zw = {};
  for (const l of linie) {
    const kup = l.komu === k, sprz = l.od === k;
    l.p.classList.toggle("kupuje", kup); l.p.classList.toggle("sprzedaje", sprz);
    if (kup) (zw[l.od] = zw[l.od] || []).push(["kupuje", l.co]);
    if (sprz) (zw[l.komu] = zw[l.komu] || []).push(["sprzedaje", l.co]);
    if (kup || sprz) plansza.append(l.p);   // wybrane na wierzchu
  }
  for (const w in wezly) {
    const {b, co} = wezly[w];
    b.setAttribute("aria-pressed", w === k);
    b.classList.toggle("obok", w !== k && !zw[w]);
    co.replaceChildren(...(zw[w] || []).map(([jak, t]) => el("span", jak, t)));
  }
  const t = el("p"); t.append(el("b", "", OSOBY[k][0]), sieroty(ZDANIE[k]));
  const czyt = el("p", "tylko-czytnik", ["kupuje", "sprzedaje"].map(jak => {
    const x = linie.filter(l => jak === "kupuje" ? l.komu === k : l.od === k).map(l => OSOBY[jak === "kupuje" ? l.od : l.komu][0] + " (" + l.co + ")");
    return x.length ? (jak === "kupuje" ? "Kupuje od: " : "Sprzedaje: ") + x.join(", ") + "." : "";
  }).join(" "));
  opis.replaceChildren(twarz(k), t, czyt);
}
wybierz("alchemik");
rysujLinie();
if ("ResizeObserver" in window) new ResizeObserver(rysujLinie).observe(mapa); else addEventListener("resize", rysujLinie);
})();
