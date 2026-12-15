// Mapa na żywo (konto.html, zakładka „Mapa”, 14.12 – Jarosław: „na drugim monitorze patrzyłem… pokazywało, gdzie jestem cały czas”).
// Położenie postaci konta z tabeli pozycje (Supabase). Serwer gry wysyła je co 3 s tylko wtedy, gdy ta karta jest otwarta –
// strona zgłasza oglądanie rpc mapa_ogladam co 20 s. Wiersz widzi wyłącznie właściciel konta (RLS – ekipa też nie).
// 14.12 22:26 (Jarosław: „nazwy miast… legendę tej mapy… osoby z naszej frakcji, żebyśmy widzieli”): podpisy miejscowości z gry,
// legenda po lewej (Ty, ród, miejscowości, lista ludzi z rodu w grze) i znaczniki członków rodu – serwer gry dokłada je do wiersza
// oglądającego (kolumna rod, blok SLM: tylko ten sam ród, obaj w grze), pełny ekran na drugi monitor.
// Mapa: region Kuttenberg z gry (img/mapa/mapa2_g0..8.jpg = 6144 × 5120 px, połowa regionu 12288 × 10240; mapa2_male.jpg – podgląd
// 1536 × 1280), przelicznik świat → region jak w oknie mapy w grze (ui/mapa, transform kutnohorsko).
// 15.12: kafle bez chmur gry wokół regionu (chmury zastąpione pergaminem, właściciel: „nie podobają mi się te chmury dookoła mapy”).
"use strict";
(() => {
  const TR = [1.5, -1.5, 6144, -1.5, -1.5, 10240];
  const W = 6144, H = 5120;
  const KAFLE = [];
  for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3; KAFLE.push({ src: "img/mapa/mapa2_g" + i + ".jpg", x: c * 2048, y: r * 1707, w: 2048, h: r === 2 ? 1706 : 1707 }); }
  const CO = 3000, OGLADAM = 20000, SWIEZE = 12;
  const MAKS = 2;           // najbliżej: 1 piksel mapy = 2 piksele ekranu
  const ZNAK = { kutnohorsko: "Kuttenberg", kuttenberg: "Kuttenberg", trosecko: "Trosky", trosky: "Trosky" };
  const KUTT = /^(kutnohorsko|kuttenberg)$/i;   // GetLevelName na serwerze daje „Kuttenberg” (14.12 – sprawdzone na żywej bazie)
  // podpisy miejscowości z gry (ui_map_label.xml, polska lokalizacja – jak okno mapy w grze: ui/mapa/mapa.js, REG.kutnohorsko.l):
  // [nazwa, x, y w pikselach regionu 12288 × 10240 (tu połowa), klucz]; przy tłoku zostają ważniejsze – kolejność WAGA z gry
  const MIEJSCA = [["Opatowice", 4234, 2666, "opatovice"], ["Suchdol", 2433, 4092, "suchdol"], ["Horzany", 6194, 2249, "horany"],
    ["Stara Kutna", 8742, 3359, "staraKutna"], ["Kuttenberg", 10010, 4498, "kutnaHora"], ["Ratbórz", 2761, 1826, "ratbor"],
    ["Wysoka", 3175, 5673, "vysoka"], ["Maleszów", 6403, 8718, "malesov"], ["Grunt", 7738, 1853, "grunta"], ["Bylany", 7289, 5895, "bylany"],
    ["Czarcia Nora", 6141, 1291, "certovka"], ["Przytoki", 6922, 3827, "pritoky"], ["Miskowice", 5614, 4722, "miskovice"],
    ["Obóz Zygmunta", 4466, 3220, "zikmunduvTabor"], ["Bohunowice", 3991, 1899, "bohounovice"]];
  const WAGA = ["kutnaHora", "suchdol", "miskovice", "troskovice", "tachov", "hradTrosky", "tvrzNebakov", "zelejov", "semin", "bylany",
    "malesov", "grunta", "pritoky", "staraKutna", "horany", "vysoka", "ratbor", "bohounovice", "opatovice", "apolena", "certovka",
    "zikmunduvTabor", "cikanskyTabor"];
  const KIER = ["na płn.", "na płn.-wsch.", "na wsch.", "na płd.-wsch.", "na płd.", "na płd.-zach.", "na zach.", "na płn.-zach."];
  const KOLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
  const USTAW = "cs-mapa";   // localStorage: { leg: otwarta, rod, miasta }

  const wM = (x, y) => [(TR[0] * x + TR[1] * y + TR[2]) / 2, (TR[3] * x + TR[4] * y + TR[5]) / 2];
  // kąt strzałki na ekranie (stopnie, zgodnie z zegarem od „w górę”): przód postaci w świecie = (−sin yaw, cos yaw)
  function katEkranu(yaw) {
    const r = (Number(yaw) || 0) * Math.PI / 180, fx = -Math.sin(r), fy = Math.cos(r);
    const vx = TR[0] * fx + TR[1] * fy, vy = TR[3] * fx + TR[4] * fy;
    return Math.atan2(vx, -vy) * 180 / Math.PI;
  }
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = String(txt); return e; };
  const odl = (m) => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + " m" : (m / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 1 }) + " km";
  function kierunek(a, b) {   // a, b – położenie w świecie; kierunek na mapie (góra = północ)
    const [ax, ay] = wM(a.x, a.y), [bx, by] = wM(b.x, b.y);
    const k = (Math.atan2(bx - ax, -(by - ay)) * 180 / Math.PI + 360 + 22.5) % 360;
    return KIER[Math.floor(k / 45)];
  }
  const czytaj = () => { try { return JSON.parse(localStorage.getItem(USTAW) || "{}") || {}; } catch { return {}; } };
  const zapisz = (u) => { try { localStorage.setItem(USTAW, JSON.stringify(u)); } catch {} };
  function przed(t, teraz) {
    const s = Math.max(0, Math.round((teraz || Date.now() / 1000) - t));
    if (s < 60) return s <= 3 ? "przed chwilą" : s + " s temu";
    const m = Math.round(s / 60);
    if (m < 60) return m + " min temu";
    const d = new Date(t * 1000);
    return d.toLocaleString("pl-PL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  }

  let S = null;   // stan otwartej mapy

  function zamknij() {
    if (!S) return;
    clearInterval(S.tPoz); clearInterval(S.tOgl); cancelAnimationFrame(S.anim);
    document.removeEventListener("visibilitychange", S.widocznosc);
    document.removeEventListener("fullscreenchange", S.pelny);
    if (document.fullscreenElement && S.ramka && S.ramka.contains(document.fullscreenElement)) document.exitFullscreen().catch(() => {});
    window.removeEventListener("resize", S.rozmiar);
    S = null;
  }

  // opcje: { sb, konto, imiePostaci(id) → tekst, rodPostaci(id) → { n, kolor } z karty postaci (gdy serwer jeszcze nic nie przysłał) }
  function otworz(cel, opcje) {
    zamknij();
    const u = czytaj();
    const s = S = { ...opcje, sk: 0.2, tx: 0, ty: 0, sledz: true, poz: null, kat: null, tPoz: 0, tOgl: 0, anim: 0, kafle: new Map(), brakTabeli: false,
      bezRodu: false, ludzie: new Map(), rod: null, lista: [], miejsca: [], ukladSk: 0, ukladW: 0,
      u: { leg: u.leg !== false, rod: u.rod !== false, miasta: u.miasta !== false } };

    const ramka = el("div", "mapa-ramka");
    const okno = el("div", "mapa-okno");
    okno.tabIndex = 0;
    okno.setAttribute("role", "application");
    okno.setAttribute("aria-label", "Mapa Kuttenbergu z położeniem Twojej postaci. Przeciągnij, aby przesunąć; kółko myszy albo + i − przybliża.");
    const plotno = el("div", "mapa-plotno");
    const tlo = el("img", "mapa-tlo"); tlo.alt = ""; tlo.src = "img/mapa/mapa2_male.jpg"; tlo.decoding = "async"; tlo.draggable = false;
    const kafle = el("div", "mapa-kafle");
    const miejsca = el("div", "mapa-miejsca"); miejsca.hidden = !s.u.miasta; miejsca.setAttribute("aria-hidden", "true");
    for (const [n, x, y, k] of MIEJSCA.slice().sort((a, b) => { const ia = WAGA.indexOf(a[3]), ib = WAGA.indexOf(b[3]); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); })) {
      const e = el("span", "mapa-miejsce" + (k === "kutnaHora" ? " miasto" : ""), n);
      e.style.left = x / 2 + "px"; e.style.top = y / 2 + "px";
      miejsca.append(e);
      s.miejsca.push({ e, mx: x / 2, my: y / 2, w: 0, h: 0 });
    }
    const ludzie = el("div", "mapa-ludzie"); ludzie.hidden = !s.u.rod;
    const ja = el("div", "mapa-ja"); ja.hidden = true;
    const strz = el("i", "mapa-strzalka"); strz.setAttribute("aria-hidden", "true");
    const podpis = el("span", "mapa-podpis");
    ja.append(strz, podpis);
    plotno.append(tlo, kafle, miejsca, ludzie, ja);
    okno.append(plotno);
    const przyc = el("div", "mapa-przyciski");
    const bPlus = el("button", "maly", "+"), bMinus = el("button", "maly", "−"), bJa = el("button", "maly", "Śledź postać"), bCala = el("button", "maly", "Cała mapa"),
      bPelny = el("button", "maly", "Pełny ekran");
    bPlus.title = "Przybliż"; bMinus.title = "Oddal"; bJa.title = "Mapa idzie za postacią"; bCala.title = "Pokaż cały region"; bPelny.title = "Mapa na cały ekran – np. na drugim monitorze (Esc wraca)";
    for (const b of [bPlus, bMinus, bJa, bCala, bPelny]) { b.type = "button"; przyc.append(b); }
    bPlus.setAttribute("aria-label", "Przybliż"); bMinus.setAttribute("aria-label", "Oddal");
    bPlus.classList.add("kw"); bMinus.classList.add("kw");
    bPelny.hidden = !(document.fullscreenEnabled && ramka.requestFullscreen);
    // legenda (po lewej, na mapie; na telefonie pod mapą)
    const leg = el("section", "mapa-legenda"); leg.setAttribute("aria-label", "Legenda mapy");
    const bLeg = el("button", "mapa-leg-glowa", "Legenda"); bLeg.type = "button";
    const legT = el("div", "mapa-leg-tresc"); legT.id = "mapa-leg-tresc"; bLeg.setAttribute("aria-controls", legT.id);
    const znaki = el("ul", "mapa-leg-znaki");
    const zJa = el("li"); const zJaN = el("span", "lz-opis", "Twoja postać"); zJa.append(el("i", "lz lz-ja"), el("span", null, "Ty"), zJaN);
    const przel = (k, znak, tekst) => {
      const li = el("li"), lab = el("label"), cb = el("input"), opis = el("span", "lz-opis");
      cb.type = "checkbox"; cb.checked = s.u[k]; cb.dataset.k = k;
      cb.addEventListener("change", () => { s.u[k] = cb.checked; zapisz(s.u); if (k === "miasta") { miejsca.hidden = !cb.checked; s.ukladSk = 0; rysuj(); } else ludzie.hidden = !cb.checked; });
      lab.append(cb, znak, el("span", null, tekst)); li.append(lab, opis); return [li, opis, lab];
    };
    const zRodZnak = el("i", "lz lz-rod");
    const [zRod, zRodOpis, zRodLab] = przel("rod", zRodZnak, "Ludzie z rodu");
    const [zMia] = przel("miasta", el("i", "lz lz-miasto", "Aa"), "Miejscowości");
    znaki.append(zJa, zRod, zMia);
    const listaT = el("h4", null, "W grze z rodu");
    const lista = el("ol", "mapa-leg-lista");
    const legUw = el("p", "mapa-leg-uwaga");
    legT.append(znaki, listaT, lista, legUw);
    leg.append(bLeg, legT);
    const legStan = (otw) => { s.u.leg = otw; leg.classList.toggle("zwinieta", !otw); bLeg.setAttribute("aria-expanded", String(otw)); legT.hidden = !otw; };
    legStan(s.u.leg);
    bLeg.addEventListener("click", () => { legStan(!s.u.leg); zapisz(s.u); if (s.sledz) doPostaci(400); });
    ramka.append(okno, przyc, leg);
    const stan = el("p", "mapa-stan"); stan.setAttribute("role", "status");
    const uwaga = el("p", "uwagi", "Twoje położenie widzisz Ty i ludzie z Twojego rodu, gdy jesteście w grze – obcy i ekipa go nie widzą. Odświeża się co 3 sekundy, gdy ta zakładka jest otwarta (także na drugim monitorze).");
    cel.append(stan, ramka, uwaga);
    s.ramka = ramka; s.okno = okno; s.plotno = plotno; s.kafleEl = kafle; s.ja = ja; s.strz = strz; s.podpis = podpis; s.stan = stan; s.bJa = bJa;
    // ile miejsca zasłania legenda (śledzenie stawia postać na środku wolnej części mapy)
    const lewo = () => (s.u.leg && getComputedStyle(leg).position === "absolute") ? Math.min(leg.offsetLeft + leg.offsetWidth, okno.clientWidth * 0.45) : 0;

    const minSk = () => Math.min(okno.clientWidth / W, okno.clientHeight / H);
    const ogranicz = () => {
      s.sk = Math.max(minSk() * 0.9, Math.min(MAKS, s.sk));
      const ow = okno.clientWidth, oh = okno.clientHeight, mw = W * s.sk, mh = H * s.sk;
      s.tx = mw <= ow ? (ow - mw) / 2 : Math.min(0, Math.max(ow - mw, s.tx));
      s.ty = mh <= oh ? (oh - mh) / 2 : Math.min(0, Math.max(oh - mh, s.ty));
    };
    const rysuj = () => {
      ogranicz();
      plotno.style.transform = `translate(${s.tx}px,${s.ty}px) scale(${s.sk})`;
      plotno.style.setProperty("--odw", String(1 / s.sk));
      kafleWidoczne();
      ukladMiejsc();
    };
    // podpisy miejscowości: stała wielkość na ekranie; przy tłoku zostają ważniejsze (liczone tylko po zmianie przybliżenia)
    function ukladMiejsc() {
      if (miejsca.hidden || (s.ukladSk === s.sk && s.ukladW === okno.clientWidth)) return;
      s.ukladSk = s.sk; s.ukladW = okno.clientWidth;
      const zaj = [];
      for (const m of s.miejsca) {
        if (!m.w) { m.w = m.e.offsetWidth; m.h = m.e.offsetHeight; }
        const x = m.mx * s.sk, y = m.my * s.sk, b = [x - m.w / 2 - 8, y - m.h / 2 - 4, x + m.w / 2 + 8, y + m.h / 2 + 4];
        const tlok = zaj.some((z) => b[0] < z[2] && b[2] > z[0] && b[1] < z[3] && b[3] > z[1]);
        m.e.classList.toggle("ukryte", tlok);
        if (!tlok && m.w) zaj.push(b);
      }
    }
    s.rysuj = rysuj;
    // kafle pełnej mapy – dopiero przy przybliżeniu (podgląd ma 1/4 rozdzielczości) i tylko te w oknie
    function kafleWidoczne() {
      if (s.sk < 0.3) return;
      const x0 = -s.tx / s.sk, y0 = -s.ty / s.sk, x1 = x0 + okno.clientWidth / s.sk, y1 = y0 + okno.clientHeight / s.sk;
      for (const k of KAFLE) {
        if (s.kafle.has(k.src) || k.x > x1 || k.x + k.w < x0 || k.y > y1 || k.y + k.h < y0) continue;
        const im = el("img"); im.alt = ""; im.decoding = "async"; im.draggable = false;
        Object.assign(im.style, { left: k.x + "px", top: k.y + "px", width: k.w + "px", height: k.h + "px" });
        im.addEventListener("load", () => im.classList.add("jest"), { once: true });
        im.src = k.src;
        kafle.append(im);
        s.kafle.set(k.src, im);
      }
    }
    const zoom = (mn, cx, cy) => {
      const sk0 = s.sk;
      s.sk = Math.max(minSk() * 0.9, Math.min(MAKS, s.sk * mn));
      const f = s.sk / sk0;
      s.tx = cx - (cx - s.tx) * f; s.ty = cy - (cy - s.ty) * f;
      rysuj();
    };
    // ms: 0 – od razu; ruch postaci – liniowo przez czas jednego kroku (strzałka idzie tak samo, zostaje na środku)
    const doPostaci = (ms, liniowo, gdzie) => {
      cancelAnimationFrame(s.anim);
      const p = gdzie || s.poz;
      if (!p) return;
      const [mx, my] = wM(p.x, p.y), l = lewo();
      const cx = l + (okno.clientWidth - l) / 2 - mx * s.sk, cy = okno.clientHeight / 2 - my * s.sk;
      if (!ms) { s.tx = cx; s.ty = cy; return rysuj(); }
      const ax = s.tx, ay = s.ty, t0 = performance.now();
      const krok = (t) => {
        const p = Math.min(1, (t - t0) / ms), e = liniowo ? p : 1 - Math.pow(1 - p, 3);
        s.tx = ax + (cx - ax) * e; s.ty = ay + (cy - ay) * e; rysuj();
        if (p < 1 && S === s) s.anim = requestAnimationFrame(krok);
      };
      s.anim = requestAnimationFrame(krok);
    };
    const sledz = (on) => {
      s.sledz = on; bJa.setAttribute("aria-pressed", on);
      if (!on) return cancelAnimationFrame(s.anim);
      if (s.poz && s.sk < 0.5 && s.sk <= minSk() * 1.05) { s.sk = 0.5; doPostaci(0); }   // z całej mapy – bliżej, inaczej nie ma czego śledzić
      else doPostaci(700);
    };
    const przybliz = (mn) => { zoom(mn, okno.clientWidth / 2, okno.clientHeight / 2); if (s.sledz) doPostaci(0); };
    bPlus.addEventListener("click", () => przybliz(1.5));
    bMinus.addEventListener("click", () => przybliz(1 / 1.5));
    bJa.addEventListener("click", () => sledz(!s.sledz));
    bCala.addEventListener("click", () => { sledz(false); s.sk = minSk(); rysuj(); });
    bPelny.addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else ramka.requestFullscreen().catch(() => {});
    });
    s.pelny = () => {
      const tak = document.fullscreenElement === ramka;
      ramka.classList.toggle("pelny", tak);
      bPelny.textContent = tak ? "Zamknij pełny ekran" : "Pełny ekran";
      s.ukladSk = 0;
      requestAnimationFrame(() => { if (S === s) s.rozmiar(); });
    };
    document.addEventListener("fullscreenchange", s.pelny);
    okno.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = okno.getBoundingClientRect();
      zoom(Math.pow(1.0015, -e.deltaY), e.clientX - r.left, e.clientY - r.top);
      if (s.sledz) doPostaci(0);
    }, { passive: false });
    okno.addEventListener("dblclick", (e) => { const r = okno.getBoundingClientRect(); zoom(2, e.clientX - r.left, e.clientY - r.top); });
    okno.addEventListener("keydown", (e) => {
      const d = 80, k = { ArrowLeft: [d, 0], ArrowRight: [-d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[e.key];
      if (k) { e.preventDefault(); sledz(false); s.tx += k[0]; s.ty += k[1]; rysuj(); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); przybliz(1.5); }
      else if (e.key === "-") { e.preventDefault(); przybliz(1 / 1.5); }
    });
    // przeciąganie (mysz i palec), dwa palce – przybliżanie
    const wsk = new Map();
    let pinch = null;
    okno.addEventListener("pointerdown", (e) => {
      okno.setPointerCapture(e.pointerId);
      wsk.set(e.pointerId, { x: e.clientX, y: e.clientY });
      okno.classList.add("ciagnie");
      if (wsk.size === 2) { const [a, b] = [...wsk.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; }
    });
    okno.addEventListener("pointermove", (e) => {
      const p = wsk.get(e.pointerId); if (!p) return;
      if (wsk.size === 1) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        if (Math.abs(dx) + Math.abs(dy) > 2 && s.sledz) sledz(false);
        s.tx += dx; s.ty += dy; rysuj();
      }
      p.x = e.clientX; p.y = e.clientY;
      if (wsk.size === 2 && pinch) {
        const [a, b] = [...wsk.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = okno.getBoundingClientRect();
        if (pinch.d > 0) zoom(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        pinch.d = d;
      }
    });
    const pusc = (e) => { wsk.delete(e.pointerId); if (wsk.size < 2) pinch = null; if (!wsk.size) okno.classList.remove("ciagnie"); };
    okno.addEventListener("pointerup", pusc);
    okno.addEventListener("pointercancel", pusc);

    // ludzie z rodu: znaczniki na mapie i lista w legendzie (tylko gdy Twoje położenie jest świeże – serwer liczy ich, gdy jesteś w grze)
    function rysujLudzi(rod, zywa) {
      const maRod = !!(zywa && rod && !rod.bez);
      const l = maRod && Array.isArray(rod.l) ? rod.l.filter((x) => x && Number.isFinite(Number(x.x)) && Number.isFinite(Number(x.y))) : [];
      const sa = new Set();
      for (const x of l) {
        const id = String(x.postac);
        sa.add(id);
        let o = s.ludzie.get(id);
        if (!o) {
          const e = el("div", "mapa-osoba bez-ruchu"), st = el("i", "mapa-osoba-strz"), im = el("span", "mapa-osoba-imie");
          st.setAttribute("aria-hidden", "true");
          e.append(st, im); ludzie.append(e);
          o = { e, st, im, kat: null };
          s.ludzie.set(id, o);
        }
        const [mx, my] = wM(Number(x.x), Number(x.y));
        o.e.style.left = mx + "px"; o.e.style.top = my + "px";
        o.e.style.setProperty("--kolor", KOLOR.test(x.kolor || "") ? x.kolor : "#2a5c8a");
        const k = katEkranu(x.kat);
        if (o.kat === null) o.kat = k; else o.kat += ((k - o.kat) % 360 + 540) % 360 - 180;
        o.st.style.transform = `rotate(${o.kat}deg)`;
        o.im.textContent = x.imie || "?";
        o.e.title = (x.imie || "?") + (x.ranga ? " – " + x.ranga : "") + (x.rod ? " (" + x.rod + ")" : "");
        if (o.e.classList.contains("bez-ruchu")) { void o.e.offsetWidth; o.e.classList.remove("bez-ruchu"); }
      }
      for (const [id, o] of s.ludzie) if (!sa.has(id)) { o.e.remove(); s.ludzie.delete(id); }
      // legenda
      const kartaRod = s.poz && s.rodPostaci ? s.rodPostaci(s.poz.postac) : null;
      const r = maRod ? rod : (zywa && rod && rod.bez) ? null : kartaRod;
      zRodZnak.style.setProperty("--kolor", r && KOLOR.test(r.kolor || "") ? r.kolor : "#2a5c8a");
      zRodLab.lastChild.textContent = r && r.n ? (/^r[óo]d\b/i.test(r.n) ? r.n : "Ród „" + r.n + "”") : "Ludzie z rodu";
      zRodOpis.textContent = maRod ? (l.length ? l.length + " w grze" : "nikt inny w grze") : "";
      lista.replaceChildren();
      listaT.hidden = lista.hidden = !(zywa && l.length);
      const my = s.poz;
      for (const x of l.slice().sort((a, b) => Math.hypot(a.x - my.x, a.y - my.y) - Math.hypot(b.x - my.x, b.y - my.y))) {
        const li = el("li"), b = el("button"), d = Math.hypot(x.x - my.x, x.y - my.y);
        b.type = "button"; b.style.setProperty("--kolor", KOLOR.test(x.kolor || "") ? x.kolor : "#2a5c8a");
        b.title = "Pokaż na mapie";
        b.append(el("i", "lz lz-osoba"), el("b", null, x.imie || "?"), el("small", null, [x.ranga, x.rod].filter(Boolean).join(" · ") || "członek rodu"),
          el("span", "lz-odl", d < 15 ? "obok Ciebie" : odl(d) + " " + kierunek(my, x)));
        b.addEventListener("click", () => { sledz(false); if (s.sk < 0.5) s.sk = 0.5; doPostaci(600, false, { x: Number(x.x), y: Number(x.y) }); });
        li.append(b); lista.append(li);
      }
      legUw.textContent = maRod ? (l.length ? "Kliknij osobę – mapa pokaże, gdzie jest." : "Gdy ktoś z rodu wejdzie do gry, pojawi się tu i na mapie.")
        : zywa && !rod ? "Serwer gry nie wysyła teraz ludzi z rodu – pojawią się tu, gdy zacznie."
        : zywa ? "Nie należysz do rodu. Gdy wstąpisz do rodu w grze (Z → Ród), zobaczysz tu jego ludzi, którzy są w grze – a oni Ciebie."
        : (r && r.n ? "Ludzi z rodu widać, gdy jesteś w grze." : "Ludzi ze swojego rodu widzisz, gdy jesteś w grze.");
    }

    // położenie z bazy
    const POLA = "postac, x, y, z, kat, poziom, t";
    async function pobierz() {
      if (S !== s || document.hidden) return;
      let { data, error } = await s.sb.from("pozycje").select(s.bezRodu ? POLA : POLA + ", rod").eq("konto", s.konto).maybeSingle();
      if (error && !s.bezRodu && /42703|rod/.test((error.code || "") + " " + (error.message || ""))) {
        s.bezRodu = true;   // baza strony bez kolumny rod (przed aktualizacją) – samo położenie jak dotąd
        ({ data, error } = await s.sb.from("pozycje").select(POLA).eq("konto", s.konto).maybeSingle());
      }
      if (S !== s) return;
      if (error) {
        s.brakTabeli = /pozycje|42P01|PGRST205/.test((error.code || "") + " " + (error.message || ""));
        return pokazStan(s.brakTabeli ? "Mapa na żywo zacznie działać po aktualizacji serwera strony." : "Nie mogę pobrać położenia – sprawdzam ponownie co 3 sekundy.", true);
      }
      if (!data) { ja.hidden = true; rysujLudzi(null, false); return pokazStan("Czekam na położenie z gry. Wejdź do gry – serwer zacznie je wysyłać najpóźniej po kilkunastu sekundach."); }
      const t = Date.parse(data.t) / 1000, kl = Date.now() / 1000;
      // zegar komputera gracza bywa przestawiony (14.12: u właściciela 11 min do tyłu) – czas serwera liczę z kolejnych zapisów
      // położenia (zapis co 3 s: t ≤ czas serwera), a „na żywo” = zapis świeży i zmienił się w ostatnich SWIEZE sekundach
      if (s.tOst === undefined || t !== s.tOst) {
        if (s.tOst !== undefined) s.off = Math.max(s.off === undefined ? -Infinity : s.off, t - kl);
        s.tOst = t; s.tZm = kl;
      }
      const teraz = kl + (s.off || 0);
      const nowe = !s.poz || s.poz.x !== data.x || s.poz.y !== data.y || s.poz.kat !== data.kat;
      const pierwsze = !s.poz;
      s.poz = { x: data.x, y: data.y, z: data.z, kat: data.kat, t, postac: data.postac, poziom: data.poziom };
      const [mx, my] = wM(data.x, data.y);
      ja.hidden = false;
      if (pierwsze) ja.classList.add("bez-ruchu");
      ja.style.left = mx + "px"; ja.style.top = my + "px";
      // obrót najkrótszą drogą (bez obrotu o prawie 360° przy przejściu przez północ)
      const k = katEkranu(data.kat);
      if (s.kat === null) s.kat = k; else { let d = ((k - s.kat) % 360 + 540) % 360 - 180; s.kat += d; }
      strz.style.transform = `rotate(${s.kat}deg)`;
      if (pierwsze) { void ja.offsetWidth; ja.classList.remove("bez-ruchu"); }
      const zywa = teraz - t < SWIEZE && kl - s.tZm < SWIEZE;
      ja.classList.toggle("stara", !zywa);
      const imie = (s.imiePostaci && s.imiePostaci(data.postac)) || "Twoja postać";
      podpis.textContent = imie;
      zJaN.textContent = imie;
      rysujLudzi(data.rod, zywa);
      const poza = data.poziom && !KUTT.test(data.poziom);
      if (poza) pokazStan(imie + " jest poza Kuttenbergiem (" + (ZNAK[String(data.poziom).toLowerCase()] || data.poziom) + ") – ta mapa obejmuje tylko region Kuttenbergu. Położenie " + przed(t, teraz) + ".");
      else if (zywa) pokazStan("Na żywo · " + imie + " · położenie " + przed(t, teraz) + ".", false, true);
      else pokazStan("Ostatnio widziana " + przed(t, teraz) + " – " + imie + " nie jest teraz w grze albo serwer nie wysyła położenia.");
      if (pierwsze && s.sledz) s.sk = Math.max(s.sk, 0.5);   // pierwsze położenie – bliżej, żeby było widać okolicę
      if (s.sledz && (nowe || pierwsze)) doPostaci(pierwsze ? 0 : CO - 100, true);
    }
    function pokazStan(t, blad, zywe) { stan.textContent = t; stan.classList.toggle("blad", !!blad); stan.classList.toggle("zywe", !!zywe); }
    async function ogladam() {
      if (S !== s || document.hidden || s.brakTabeli) return;
      const { error } = await s.sb.rpc("mapa_ogladam");
      if (error && S === s && /mapa_ogladam|PGRST202/.test((error.code || "") + " " + (error.message || ""))) s.brakTabeli = true;
    }
    s.widocznosc = () => { if (!document.hidden) { ogladam(); pobierz(); } };
    s.rozmiar = () => { if (s.sledz) doPostaci(0); else rysuj(); };
    rysujLudzi(null, false);
    document.addEventListener("visibilitychange", s.widocznosc);
    window.addEventListener("resize", s.rozmiar);

    // start: cały region, potem postać
    s.sk = minSk(); rysuj();
    bJa.setAttribute("aria-pressed", "true");
    pokazStan("Wczytuję położenie…");
    ogladam(); pobierz();
    s.tPoz = setInterval(pobierz, CO);
    s.tOgl = setInterval(ogladam, OGLADAM);
  }

  window.MapaNaZywo = { otworz, zamknij, wM, katEkranu };
})();
