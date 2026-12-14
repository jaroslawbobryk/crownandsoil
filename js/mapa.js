// Mapa na żywo (konto.html, zakładka „Mapa”, 14.12 – Jarosław: „na drugim monitorze patrzyłem… pokazywało, gdzie jestem cały czas”).
// Położenie postaci konta z tabeli pozycje (Supabase). Serwer gry wysyła je co 3 s tylko wtedy, gdy ta karta jest otwarta –
// strona zgłasza oglądanie rpc mapa_ogladam co 20 s. Położenie widzi wyłącznie właściciel konta (RLS – ekipa też nie).
// Mapa: region Kuttenberg z gry (img/mapa/mapa_g0..8.jpg = 6144 × 5120 px, połowa regionu 12288 × 10240; mapa_male.jpg – podgląd
// 1536 × 1280), przelicznik świat → region jak w oknie mapy w grze (ui/mapa, transform kutnohorsko).
"use strict";
(() => {
  const TR = [1.5, -1.5, 6144, -1.5, -1.5, 10240];
  const W = 6144, H = 5120;
  const KAFLE = [];
  for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3; KAFLE.push({ src: "img/mapa/mapa_g" + i + ".jpg", x: c * 2048, y: r * 1707, w: 2048, h: r === 2 ? 1706 : 1707 }); }
  const CO = 3000, OGLADAM = 20000, SWIEZE = 12;
  const MAKS = 2;           // najbliżej: 1 piksel mapy = 2 piksele ekranu
  const ZNAK = { kutnohorsko: "Kuttenberg", trosecko: "Trosky" };

  const wM = (x, y) => [(TR[0] * x + TR[1] * y + TR[2]) / 2, (TR[3] * x + TR[4] * y + TR[5]) / 2];
  // kąt strzałki na ekranie (stopnie, zgodnie z zegarem od „w górę”): przód postaci w świecie = (−sin yaw, cos yaw)
  function katEkranu(yaw) {
    const r = (Number(yaw) || 0) * Math.PI / 180, fx = -Math.sin(r), fy = Math.cos(r);
    const vx = TR[0] * fx + TR[1] * fy, vy = TR[3] * fx + TR[4] * fy;
    return Math.atan2(vx, -vy) * 180 / Math.PI;
  }
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = String(txt); return e; };
  function przed(t) {
    const s = Math.max(0, Math.round(Date.now() / 1000 - t));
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
    window.removeEventListener("resize", S.rozmiar);
    S = null;
  }

  // opcje: { sb, konto, imiePostaci(id) → tekst }
  function otworz(cel, opcje) {
    zamknij();
    const s = S = { ...opcje, sk: 0.2, tx: 0, ty: 0, sledz: true, poz: null, kat: null, tPoz: 0, tOgl: 0, anim: 0, kafle: new Map(), brakTabeli: false };

    const ramka = el("div", "mapa-ramka");
    const okno = el("div", "mapa-okno");
    okno.tabIndex = 0;
    okno.setAttribute("role", "application");
    okno.setAttribute("aria-label", "Mapa Kuttenbergu z położeniem Twojej postaci. Przeciągnij, aby przesunąć; kółko myszy albo + i − przybliża.");
    const plotno = el("div", "mapa-plotno");
    const tlo = el("img", "mapa-tlo"); tlo.alt = ""; tlo.src = "img/mapa/mapa_male.jpg"; tlo.decoding = "async"; tlo.draggable = false;
    const kafle = el("div", "mapa-kafle");
    const ja = el("div", "mapa-ja"); ja.hidden = true;
    const strz = el("i", "mapa-strzalka"); strz.setAttribute("aria-hidden", "true");
    const podpis = el("span", "mapa-podpis");
    ja.append(strz, podpis);
    plotno.append(tlo, kafle, ja);
    okno.append(plotno);
    const przyc = el("div", "mapa-przyciski");
    const bPlus = el("button", "maly", "+"), bMinus = el("button", "maly", "−"), bJa = el("button", "maly", "Śledź postać"), bCala = el("button", "maly", "Cała mapa");
    bPlus.title = "Przybliż"; bMinus.title = "Oddal"; bJa.title = "Mapa idzie za postacią"; bCala.title = "Pokaż cały region";
    for (const b of [bPlus, bMinus, bJa, bCala]) { b.type = "button"; przyc.append(b); }
    bPlus.setAttribute("aria-label", "Przybliż"); bMinus.setAttribute("aria-label", "Oddal");
    bPlus.classList.add("kw"); bMinus.classList.add("kw");
    ramka.append(okno, przyc);
    const stan = el("p", "mapa-stan"); stan.setAttribute("role", "status");
    const uwaga = el("p", "uwagi", "Położenie widzisz tylko Ty – ekipa i inni gracze go nie widzą. Odświeża się co 3 sekundy, gdy ta zakładka jest otwarta (także na drugim monitorze).");
    cel.append(stan, ramka, uwaga);
    s.okno = okno; s.plotno = plotno; s.kafleEl = kafle; s.ja = ja; s.strz = strz; s.podpis = podpis; s.stan = stan; s.bJa = bJa;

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
      ja.style.setProperty("--odw", String(1 / s.sk));
      kafleWidoczne();
    };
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
    const doPostaci = (ms, liniowo) => {
      cancelAnimationFrame(s.anim);
      if (!s.poz) return;
      const [mx, my] = wM(s.poz.x, s.poz.y);
      const cx = okno.clientWidth / 2 - mx * s.sk, cy = okno.clientHeight / 2 - my * s.sk;
      if (!ms) { s.tx = cx; s.ty = cy; return rysuj(); }
      const ax = s.tx, ay = s.ty, t0 = performance.now();
      const krok = (t) => {
        const p = Math.min(1, (t - t0) / ms), e = liniowo ? p : 1 - Math.pow(1 - p, 3);
        s.tx = ax + (cx - ax) * e; s.ty = ay + (cy - ay) * e; rysuj();
        if (p < 1 && S === s) s.anim = requestAnimationFrame(krok);
      };
      s.anim = requestAnimationFrame(krok);
    };
    const sledz = (on) => { s.sledz = on; bJa.setAttribute("aria-pressed", on); if (on) doPostaci(700); else cancelAnimationFrame(s.anim); };
    const przybliz = (mn) => { zoom(mn, okno.clientWidth / 2, okno.clientHeight / 2); if (s.sledz) doPostaci(0); };
    bPlus.addEventListener("click", () => przybliz(1.5));
    bMinus.addEventListener("click", () => przybliz(1 / 1.5));
    bJa.addEventListener("click", () => sledz(!s.sledz));
    bCala.addEventListener("click", () => { sledz(false); s.sk = minSk(); rysuj(); });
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

    // położenie z bazy
    async function pobierz() {
      if (S !== s || document.hidden) return;
      const { data, error } = await s.sb.from("pozycje").select("postac, x, y, z, kat, poziom, t").eq("konto", s.konto).maybeSingle();
      if (S !== s) return;
      if (error) {
        s.brakTabeli = /pozycje|42P01|PGRST205/.test((error.code || "") + " " + (error.message || ""));
        return pokazStan(s.brakTabeli ? "Mapa na żywo zacznie działać po aktualizacji serwera strony." : "Nie mogę pobrać położenia – sprawdzam ponownie co 3 sekundy.", true);
      }
      if (!data) { ja.hidden = true; return pokazStan("Czekam na położenie z gry. Wejdź do gry – serwer zacznie je wysyłać najpóźniej po kilkunastu sekundach."); }
      const t = Date.parse(data.t) / 1000;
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
      const zywa = Date.now() / 1000 - t < SWIEZE;
      ja.classList.toggle("stara", !zywa);
      const imie = (s.imiePostaci && s.imiePostaci(data.postac)) || "Twoja postać";
      podpis.textContent = imie;
      const poza = data.poziom && data.poziom !== "kutnohorsko";
      if (poza) pokazStan(imie + " jest poza Kuttenbergiem (" + (ZNAK[data.poziom] || data.poziom) + ") – ta mapa obejmuje tylko region Kuttenbergu. Położenie " + przed(t) + ".");
      else if (zywa) pokazStan("Na żywo · " + imie + " · położenie " + przed(t) + ".", false, true);
      else pokazStan("Ostatnio widziana " + przed(t) + " – " + imie + " nie jest teraz w grze albo serwer nie wysyła położenia.");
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
