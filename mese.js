/* Uscio, il mese in corso (la sezione dopo la giornata).
   - I puntini che arrivano dalla giornata si raccolgono nel calendario del mese di chi visita, all'inizio vuoto.
   - Scorrendo il mese si riempie a strati: feste e weekend, presenze, smart working, permessi, ferie, minuti in più.
     Ogni strato diventa una voce dell'elenco accanto, che si spunta quando lo strato è completo.
   - Alla fine il calendario prende il sigillo verde: ogni mese, tutto sotto controllo.
   - Mentre il palco se ne va, i giorni tornano puntini e la griglia continua nell'anno (anno.js).
   Il motore dei puntini è in puntini.js. Con il movimento ridotto gli strati arrivano interi, senza movimento. */
(() => {
  const U = window.UscioPuntini;
  const sezione = document.querySelector('.mese');
  const palco = sezione && sezione.querySelector('.palco');
  const scatola = sezione && sezione.querySelector('.calendario');
  if (!U || !palco || !scatola || !document.querySelector('.ingresso') || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return;
  const { limita, morbido, stile, mescola, ridotto, PASSO } = U;
  const voci = [...sezione.querySelectorAll('.spunte li')];
  const sigillo = sezione.querySelector('.sigillo');
  const titolo = sezione.querySelector('h2');
  sezione.classList.add('vivo');

  /* ---------- Il mese di chi visita ---------- */
  const oggi = new Date();
  const Y = oggi.getFullYear(), M = oggi.getMonth(), OGGI = oggi.getDate();
  const NG = new Date(Y, M + 1, 0).getDate();
  const sett = (dt) => (dt.getDay() + 6) % 7; // 0 = lunedì
  const PRIMO = sett(new Date(Y, M, 1));
  const SETTIMANE = Math.ceil((PRIMO + NG) / 7);
  const festa = (dt) => U.feste(dt.getFullYear()).has(`${dt.getMonth()}-${dt.getDate()}`);
  const libero = (dt) => sett(dt) >= 5 || festa(dt);
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const maiuscola = (s) => s[0].toUpperCase() + s.slice(1);
  const G = Array.from({ length: NG }, (_, i) => {
    const dt = new Date(Y, M, i + 1);
    return { d: i + 1, gs: sett(dt), festa: festa(dt), fine: sett(dt) >= 5 };
  });
  const lavoro = (g) => !g.festa && !g.fine;

  // L'esempio: i venerdì in smart working, due ore di permesso un martedì, i minuti in più di qualche sera
  // e il giorno di ferie che, vicino a feste e fine settimana, ti dà più giorni liberi di fila
  const SW = G.filter((g) => lavoro(g) && g.gs === 4).map((g) => g.d);
  const LIMITE_SW = 10;
  const PERMESSO = (G.find((g) => lavoro(g) && g.gs === 1 && g.d >= 8) || G.find((g) => lavoro(g) && g.gs === 1) || G.find((g) => lavoro(g) && g.gs !== 4)).d;
  const PERMESSI_PRIMA = 104, ORE_PERMESSO = 2;
  function attorno(d) { // i giorni liberi subito prima e subito dopo il giorno d
    let prima = 0, dopo = 0, conFesta = false;
    for (let t = new Date(Y, M, d - 1); libero(t); t.setDate(t.getDate() - 1)) { prima++; if (festa(t)) conFesta = true; }
    for (let t = new Date(Y, M, d + 1); libero(t); t.setDate(t.getDate() + 1)) { dopo++; if (festa(t)) conFesta = true; }
    return { n: prima + dopo + 1, prima, dopo, conFesta, senza: Math.max(prima, dopo) };
  }
  // Vince il ponte con più giorni liberi visibili nel mese (così si vede tutto sul calendario),
  // poi quello più lungo, poi quello con una festa; a parità, meglio non oggi
  const meglio = (b, a) => {
    if (!a) return true;
    if (b.visti !== a.visti) return b.visti > a.visti;
    if (b.n !== a.n) return b.n > a.n;
    if (b.conFesta !== a.conFesta) return b.conFesta;
    return a.d === OGGI && b.d !== OGGI;
  };
  let PONTE = null;
  G.forEach((g) => {
    if (!lavoro(g) || g.d === PERMESSO || SW.includes(g.d)) return;
    const b = { ...attorno(g.d), d: g.d };
    b.visti = Math.min(NG, g.d + b.dopo) - Math.max(1, g.d - b.prima) + 1;
    if (meglio(b, PONTE)) PONTE = b;
  });
  // i giorni del ponte che cadono in questo mese (per la fascia gialla)
  const NEL_PONTE = new Set();
  for (let d = PONTE.d - PONTE.prima; d <= PONTE.d + PONTE.dopo; d++) if (d >= 1 && d <= NG) NEL_PONTE.add(d);
  // le sere in cui esci più tardi: i minuti in più li segni tu e vanno nella banca ore
  const NORMALI = G.filter((g) => lavoro(g) && !SW.includes(g.d) && g.d !== PERMESSO && g.d !== PONTE.d).map((g) => g.d);
  const EXTRA = [25, 40, 15, 50, 30, 20];
  const SERE = NORMALI.filter((_, k) => k % 3 === 1).slice(0, EXTRA.length).map((d, k) => ({ d, min: EXTRA[k] }));
  const ore = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
  const BANCA = SERE.reduce((s, x) => s + x.min, 0);

  // Per il telefono più giù (tutto.js): lo stesso mese, già organizzato
  window.UscioMese = { Y, M, OGGI, G, SW, PERMESSO, PONTE, NEL_PONTE, SERE, banca: `+${ore(BANCA)}`, permessi: PERMESSI_PRIMA - ORE_PERMESSO, libero, festa };

  // Gli strati, nell'ordine in cui riempiono il mese: per ognuno i giorni che tocca, in ordine di data
  const FESTE_M = G.filter((g) => g.festa).map((g) => g.d);
  const PRES = G.filter((g) => lavoro(g) && !SW.includes(g.d) && g.d !== PONTE.d).map((g) => g.d); // il permesso è a ore: quel giorno sei presente
  const STRATI = [
    G.filter((g) => g.festa || g.fine).map((g) => g.d), // feste e weekend
    PRES,
    SW,
    [PERMESSO],
    [PONTE.d],
    SERE.map((x) => x.d),
  ];
  const posto = STRATI.map((lista) => { const m = new Map(); lista.forEach((d, k) => m.set(d, k)); return m; });

  // Le voci dell'elenco, con i numeri di questo mese
  const elenco = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}`);
  const TESTI = [
    FESTE_M.length ? `${FESTE_M.length > 1 ? 'Feste già segnate' : 'Festa già segnata'}: ${elenco(FESTE_M)} ${MESI[M]}` : 'Weekend segnati, niente feste questo mese',
    `${PRES.length} giorni di presenza`,
    `${SW.length} giorni di smart working su ${LIMITE_SW}`,
    `${ORE_PERMESSO} ore di permesso, saldo aggiornato`,
    `1 giorno di ferie, ${PONTE.n} liberi di fila`,
    `+${ore(BANCA)} nella banca ore`,
  ];
  voci.forEach((li, i) => { const v = li.querySelector('.voce'); if (v && TESTI[i]) v.textContent = TESTI[i]; });

  /* ---------- Dove va ogni giorno ---------- */
  let L = null;
  function misura() {
    const pr = palco.getBoundingClientRect(), br = scatola.getBoundingClientRect();
    return { x: br.left - pr.left, y: br.top - pr.top, w: br.width, h: br.height };
  }
  function impagina() {
    const b = misura();
    const righe = SETTIMANE + 2.05; // il titolo, i giorni della settimana e le settimane
    const s = Math.max(8, Math.min(64, (b.w - 12) / 7.5, (b.h - 12) / (righe + 0.5)));
    const larg = 7 * s, alt = righe * s;
    const x0 = b.x + (b.w - larg) / 2, y0 = b.y + (b.h - alt) / 2;
    const pos = new Float32Array(NG * 2);
    G.forEach((g, i) => {
      const c = PRIMO + i;
      pos[i * 2] = x0 + (c % 7 + 0.5) * s;
      pos[i * 2 + 1] = y0 + 2.05 * s + (Math.floor(c / 7) + 0.5) * s;
    });
    const pad = s * 0.42;
    L = { pos, s, x0, y0, larg, alt, lato: s * 0.84, carta: [x0 - pad, y0 - pad, x0 + larg + pad, y0 + alt + pad * 0.8] };
    // il sigillo verde sta sull'angolo in alto a destra del riquadro; se il titolo gli sta sopra e lo toccherebbe, scende quanto basta
    if (sigillo) {
      const d = Math.round(Math.max(40, Math.min(76, s * 1.2)));
      const sx = L.carta[2] - s * 0.12;
      let sy = L.carta[1] + s * 0.12;
      if (titolo) {
        const pr = palco.getBoundingClientRect(), rg = document.createRange();
        rg.selectNodeContents(titolo);
        for (const r of rg.getClientRects()) {
          const sinistra = r.left - pr.left, destra = r.right - pr.left, su = r.top - pr.top, giu = r.bottom - pr.top;
          if (destra > sx - d / 2 - 6 && sinistra < sx + d / 2 + 6 && giu > sy - d / 2 - 6 && su < sy + d / 2 + 6) sy = Math.max(sy, giu + 6 + d / 2);
        }
        sy = Math.min(sy, L.carta[1] + d / 2 + s * 0.06);
      }
      palco.style.setProperty('--sig-x', `${sx.toFixed(1)}px`);
      palco.style.setProperty('--sig-y', `${sy.toFixed(1)}px`);
      palco.style.setProperty('--sig-d', `${d}px`);
    }
    return { n: NG, bersagli: pos };
  }
  // La sezione si allunga di un multiplo del passo dei puntini: così quando il palco riparte la griglia è ancora al passo con l'anno
  function allunga() {
    const h = palco.offsetHeight;
    if (!h) return;
    sezione.style.setProperty('height', `${h + Math.round(4 * h / PASSO) * PASSO}px`);
  }

  /* ---------- Dove siamo nel mese ---------- */
  // fino ad A i puntini si raccolgono nel calendario vuoto, da A a F arrivano i sei strati uno dopo l'altro,
  // poi il sigillo; quando il palco riparte i giorni tornano puntini
  const A = 0.12, F = 0.9, N = STRATI.length, S = (F - A) / N, PIENO = 0.7; // a PIENO lo strato è completo e la voce si spunta
  function leggi() {
    const r = sezione.getBoundingClientRect();
    const alto = palco.offsetHeight, corsa = r.height - alto;
    const p = corsa > 0 ? limita(-r.top / corsa) : 0;
    const g = ridotto.matches ? 1 : limita(p / A);
    // il calendario si scioglie mentre il palco se ne va verso l'alto: niente schermate vuote prima dell'anno
    const m = ridotto.matches || !alto ? 0 : limita((-r.top - corsa) / (alto * 0.5));
    const strati = STRATI.map((_, i) => {
      const v = limita((p - A - i * S) / S);
      return ridotto.matches ? (v > 0 ? 1 : 0) : v;
    });
    return { g, m, strati, fine: p >= F + (1 - F) * 0.25 };
  }
  const visto = (k, n, v) => limita(v * n - k); // l'elemento k di n si accende quando lo strato arriva lì

  let statoPrima = '', raccoltoPrima = '';
  function aggiorna(st) {
    // il calcolo raffredda la luce calda della giornata, e quando il mese si scioglie il fondo resta chiaro come l'anno
    const raccolto = st.g.toFixed(3);
    if (raccolto !== raccoltoPrima) { raccoltoPrima = raccolto; palco.style.setProperty('--raccolto', raccolto); }
    const stato = st.strati.map((v) => (v >= PIENO ? 2 : v > 0.02 ? 1 : 0)).join('') + (st.fine ? 'c' : '') + (st.m > 0.02 ? 's' : '');
    if (stato === statoPrima) return;
    statoPrima = stato;
    voci.forEach((li, i) => {
      li.classList.toggle('su', st.strati[i] > 0.02);
      li.classList.toggle('fatto', st.strati[i] >= PIENO);
    });
    palco.classList.toggle('avviato', st.strati[0] > 0.02);
    palco.classList.toggle('chiuso', st.fine);
    palco.classList.toggle('sciolto', st.m > 0.02);
  }

  // Il posto di ogni giorno in questo momento: dal puntino della griglia al calendario, e alla fine di nuovo puntino
  const forma = new Float32Array(NG);
  function posti(st, P) {
    for (let i = 0; i < NG; i++) {
      const gi = st.g >= 1 ? 1 : limita((st.g - (i / (NG - 1)) * 0.4) / 0.6);       // i primi giorni arrivano prima
      const ui = st.m <= 0 ? 0 : limita((st.m - ((NG - 1 - i) / (NG - 1)) * 0.4) / 0.6); // e se ne vanno per ultimi
      const k = morbido(gi) * (1 - morbido(ui));
      forma[i] = k;
      P.hx[i] = P.sx[i] + (L.pos[i * 2] - P.sx[i]) * k;
      P.hy[i] = P.sy[i] + (L.pos[i * 2 + 1] - P.sy[i]) * k;
    }
  }

  /* ---------- Il disegno ---------- */
  const BIANCO = [255, 255, 255], INCH = [23, 34, 28], ATTESA = [118, 132, 125], VERDE = [0, 132, 63], VERDE_SCURO = [0, 107, 53];
  const FINE_N = [94, 107, 101]; // il numero dei weekend, #5E6B65 come nell'app (4,5:1 sul fondo grigio)
  const ROSSO = [200, 32, 43], AMBRA = [232, 150, 12];
  // I colori dei giorni, come nel calendario dell'app; le causali in tinte chiare con la sigla.
  // All'inizio il mese è vuoto: quadratini chiari e numeri tenui. Le presenze diventano quadratini bianchi con il bordo
  const VUOTO = [240, 243, 241], TENUE = [146, 158, 152], MARRONE = [122, 78, 0];
  const FONDO = { fine: [228, 233, 230], festa: [252, 233, 234], pres: BIANCO, sw: [221, 239, 215], p: [255, 235, 181], f: [255, 201, 77] };
  const FONT = 'Archivo, system-ui, sans-serif';

  function tondo(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  }

  // Il riquadro bianco con la sua ombra: l'ombra sfocata costa, quindi si disegna una volta per impaginazione
  // su una tela a parte e poi si copia, con la trasparenza del momento
  let cartaPronta = null;
  function carta(ctx) {
    const dpr = ctx.getTransform().a || 1;
    const [a, b, c, d] = L.carta, bordo = 44;
    const chiave = [a, b, c, d, dpr].map((v) => Math.round(v * 10)).join();
    if (cartaPronta && cartaPronta.chiave === chiave) return cartaPronta;
    const w = c - a + bordo * 2, h = d - b + bordo * 2;
    const tela = cartaPronta ? cartaPronta.tela : document.createElement('canvas');
    tela.width = Math.ceil(w * dpr);
    tela.height = Math.ceil(h * dpr);
    const t = tela.getContext('2d');
    t.setTransform(dpr, 0, 0, dpr, 0, 0);
    t.shadowColor = 'rgb(23 34 28 / .13)';
    t.shadowBlur = 28;
    t.shadowOffsetY = 12;
    t.fillStyle = '#fff';
    tondo(t, bordo, bordo, c - a, d - b, L.s * 0.38);
    t.fill();
    cartaPronta = { chiave, tela, x: a - bordo, y: b - bordo, w: tela.width / dpr, h: tela.height / dpr };
    return cartaPronta;
  }

  function disegna(ctx, st, P) {
    const s = L.s, lato = L.lato;
    const aTesti = limita((st.g - 0.55) / 0.45) * (1 - limita(st.m / 0.5));
    // Il riquadro bianco del calendario, come nell'app
    const aCarta = morbido(limita((st.g - 0.35) / 0.65)) * (1 - morbido(limita(st.m / 0.6)));
    if (aCarta > 0.01) {
      const C = carta(ctx);
      ctx.save();
      ctx.globalAlpha = aCarta;
      ctx.drawImage(C.tela, C.x, C.y, C.w, C.h);
      ctx.restore();
    }
    if (aTesti > 0.01) {
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = `760 ${Math.round(s * 0.42)}px ${FONT}`;
      ctx.fillStyle = stile(INCH, aTesti);
      ctx.fillText(`${maiuscola(MESI[M])} ${Y}`, L.x0 + s * 0.08, L.y0 + s * 0.5);
      ctx.textAlign = 'center';
      ctx.font = `650 ${Math.round(s * 0.27)}px ${FONT}`;
      'LMMGVSD'.split('').forEach((c, j) => {
        ctx.fillStyle = stile(j >= 5 ? ATTESA : [74, 87, 81], aTesti);
        ctx.fillText(c, L.x0 + (j + 0.5) * s, L.y0 + 1.5 * s);
      });
    }
    // quanto è avanti ogni strato: i giorni si accendono uno dopo l'altro fino a PIENO
    const v = st.strati.map((x) => limita(x / PIENO));
    // La fascia dei giorni liberi di fila (dietro ai giorni)
    const fascia = limita(v[4] * 2 - 0.6) * aTesti;
    if (fascia > 0.01) {
      const righe = new Map();
      NEL_PONTE.forEach((d) => {
        const i = d - 1, c = PRIMO + i, r = Math.floor(c / 7);
        const x = L.pos[i * 2], y = L.pos[i * 2 + 1];
        const w = righe.get(r);
        righe.set(r, w ? [Math.min(w[0], x), Math.max(w[1], x), y] : [x, x, y]);
      });
      ctx.fillStyle = stile([255, 201, 77], 0.5 * fascia);
      righe.forEach(([x1, x2, y]) => {
        const m = lato / 2 + s * 0.06;
        tondo(ctx, x1 - m, y - m, x2 - x1 + m * 2, m * 2, m * 0.5);
        ctx.fill();
      });
    }
    // I giorni
    const quanto = (strato, d) => { const k = posto[strato].get(d); return k === undefined ? -1 : visto(k, STRATI[strato].length, v[strato]); };
    for (let i = 0; i < NG; i++) {
      const g = G[i], d = i + 1, k = forma[i];
      const x = P.hx[i] + P.dx[i], y = P.hy[i] + P.dy[i];
      const T = P.tinta(i);
      // com'è il giorno a questo punto degli strati; "salto" fa gonfiare un attimo il quadratino che cambia
      let fondo = VUOTO, numero = TENUE, bordo = 0, salto = 0;
      let sigla = '', tSigla = 0, colSigla = INCH;
      const cambia = (t) => { salto = Math.max(salto, Math.sin(Math.PI * t)); return t; };
      let t = quanto(0, d);
      if (t >= 0) {
        cambia(t);
        fondo = mescola(VUOTO, g.festa ? FONDO.festa : FONDO.fine, t);
        numero = mescola(TENUE, g.festa ? ROSSO : FINE_N, t);
      } else if ((t = quanto(1, d)) >= 0) {
        cambia(t);
        fondo = mescola(VUOTO, FONDO.pres, t); numero = mescola(TENUE, INCH, t); bordo = t;
      }
      if ((t = quanto(2, d)) >= 0) {
        cambia(t);
        fondo = mescola(fondo, FONDO.sw, t); numero = mescola(numero, VERDE_SCURO, t); sigla = 'SW'; tSigla = t; colSigla = VERDE_SCURO;
      } else if ((t = quanto(3, d)) >= 0) {
        cambia(t);
        fondo = mescola(fondo, FONDO.p, t); numero = mescola(numero, MARRONE, t); bordo *= 1 - t; sigla = `P ${ORE_PERMESSO}h`; tSigla = t; colSigla = MARRONE;
      } else if ((t = quanto(4, d)) >= 0) {
        cambia(t);
        fondo = mescola(fondo, FONDO.f, t); numero = mescola(numero, INCH, t); sigla = 'F'; tSigla = t;
      }
      // dal puntino della griglia al quadratino del calendario
      const kq = Math.round(k * 16) / 16;
      const lt = (T.r * 2 + (lato - T.r * 2) * k) * (1 + 0.12 * salto * k);
      const rr = lt / 2 + (lt * 0.24 - lt / 2) * k;
      const col = mescola(T.c, fondo, kq), alfa = T.a + (1 - T.a) * kq;
      ctx.fillStyle = stile(col, alfa);
      tondo(ctx, x - lt / 2, y - lt / 2, lt, lt, rr);
      ctx.fill();
      const aN = limita((k - 0.6) / 0.4) * (st.m > 0 ? 1 - limita(st.m / 0.4) : 1);
      if (aN <= 0.01) continue;
      if (bordo > 0.01) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = stile(INCH, 0.16 * bordo * aN);
        ctx.stroke();
      }
      // oggi: un anello verde attorno al giorno, qualunque cosa ci sia dentro
      if (d === OGGI) {
        const m = Math.max(2, s * 0.05);
        ctx.lineWidth = m;
        ctx.strokeStyle = stile(VERDE, aN);
        tondo(ctx, x - lt / 2 - m * 1.2, y - lt / 2 - m * 1.2, lt + m * 2.4, lt + m * 2.4, rr + m);
        ctx.stroke();
      }
      // il numero (sale un po' quando arriva la sigla) e la sigla
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${d === OGGI ? 760 : 650} ${Math.round(s * 0.3)}px ${FONT}`;
      ctx.fillStyle = stile(numero, aN);
      ctx.fillText(String(d), x, y - lato * 0.14 * tSigla + s * 0.02);
      if (tSigla > 0.01) {
        ctx.font = `780 ${Math.round(s * 0.19)}px ${FONT}`;
        ctx.fillStyle = stile(colSigla, aN * tSigla);
        ctx.fillText(sigla, x, y + lato * 0.24);
      }
      // la sera in cui sei uscito più tardi: un puntino ambra nell'angolo
      const tb = quanto(5, d);
      if (tb > 0.01) {
        ctx.beginPath();
        ctx.arc(x + lato * 0.3, y - lato * 0.3, s * 0.065 * (0.6 + 0.4 * tb) * (1 + 0.5 * Math.sin(Math.PI * tb)), 0, Math.PI * 2);
        ctx.fillStyle = stile(AMBRA, aN * tb);
        ctx.fill();
      }
    }
  }

  const riquadro = (st, P) => {
    // dove stanno i giorni ora, più il riquadro del calendario con la sua ombra
    let a = L.carta[0] - 34, b = L.carta[1] - 34, c = L.carta[2] + 34, d = L.carta[3] + 46;
    for (let i = 0; i < NG; i++) {
      const x = P.hx[i] + P.dx[i], y = P.hy[i] + P.dy[i];
      if (x < a) a = x; if (x > c) c = x;
      if (y < b) b = y; if (y > d) d = y;
    }
    const m = L.lato;
    return [a - m, b - m, c + m, d + m];
  };

  allunga();
  new ResizeObserver(allunga).observe(palco);
  const campo = U.campo({
    sezione, ospite: palco, classe: 'mese-tela',
    impagina, chiave: () => Object.values(misura()).map(Math.round).join(),
    leggi, aggiorna, posti,
    griglia: (st) => Math.max(1 - limita(st.g / 0.35), morbido(limita((st.m - 0.35) / 0.65))),
    pesoElementi: (st) => (st.g >= 1 && st.m <= 0 ? 0.35 : 1),
    firma: (st) => [Math.round(st.g * 1500), Math.round(st.m * 1500), ...st.strati.map((x) => Math.round(x * 400))].join(),
    riquadro, margine: 40, disegna,
  });
  if (document.fonts) document.fonts.ready.then(() => campo.costruisci());
})();
