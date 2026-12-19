/* Uscio, l'anno che passa (la sezione dopo il mese).
   - Il fondo a puntini continua qui dal mese, file e colonne allineate.
   - Scorrendo, i puntini si raccolgono nei giorni del 2027, da gennaio a dicembre.
   - Poi l'anno passa: i giorni alle spalle diventano verdi, le feste sono rosse, le ferie prese gialle
     e il conto delle ferie scende. Ogni stagione entra da sinistra con il suo colore, i testi salgono dal basso.
   - Alla fine i giorni avanzati passano al 2028 e il calendario si risistema sul nuovo anno.
   - Il mouse e i tocchi spostano i puntini come nell'ingresso. Con il movimento ridotto il calendario
     è già pronto e niente si sposta: cambiano solo colori e testi. */
(() => {
  const root = document.documentElement;
  const anno = document.querySelector('.anno');
  const palco = anno && anno.querySelector('.palco');
  const scatola = anno && anno.querySelector('.calendario');
  const ingresso = document.querySelector('.ingresso');
  if (!palco || !scatola || !ingresso || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return;
  const capitoli = [...anno.querySelectorAll('.capitolo')];
  const veli = [...anno.querySelectorAll('.velo span')];
  const conto = anno.querySelector('.conto');
  const contoN = anno.querySelector('.conto-n');
  const contoNota = anno.querySelector('.conto-nota');
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  anno.classList.add('vivo');
  // La sezione si allunga di un multiplo del passo dei puntini (24 px): quando il palco riparte, la griglia è al passo con la sezione dopo
  const allunga = () => {
    const h = palco.offsetHeight;
    if (h) anno.style.setProperty('height', `${h + Math.round(4.2 * h / 24) * 24}px`);
  };
  allunga();
  new ResizeObserver(allunga).observe(palco);

  /* ---------- Il calendario ---------- */
  const ANNO = 2027;
  const GIORNO = 86400000;
  const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  const indice = (y, m, d) => (Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / GIORNO;
  const lunghezza = (y) => indice(y, 12, 1);
  const lunedi = (y, m, d) => (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7; // 0 = lunedì, 6 = domenica

  // Pasqua (algoritmo di Meeus, Jones e Butcher)
  function pasqua(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return indice(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  // Le feste nazionali. Dal 2026 il 4 ottobre (San Francesco) è di nuovo festa: legge 8 ottobre 2025 n. 151
  function feste(y) {
    const s = new Set([[0, 1], [0, 6], [3, 25], [4, 1], [5, 2], [7, 15], [9, 4], [10, 1], [11, 8], [11, 25], [11, 26]]
      .map(([m, d]) => indice(y, m, d)));
    const p = pasqua(y);
    s.add(p);
    s.add(p + 1);
    return s;
  }
  function giorni(y) {
    const f = feste(y);
    return Array.from({ length: lunghezza(y) }, (_, k) => {
      const t = new Date(Date.UTC(y, 0, 1) + k * GIORNO);
      return { mese: t.getUTCMonth(), giorno: t.getUTCDate(), festa: f.has(k), riposo: lunedi(y, t.getUTCMonth(), t.getUTCDate()) >= 5 };
    });
  }
  const G27 = giorni(ANNO), G28 = giorni(ANNO + 1);
  const N27 = G27.length;   // 365
  const N = G28.length;     // 366: un puntino per ogni giorno del 2028, l'ultimo nel 2027 non si vede

  // L'esempio: 20 giorni di ferie l'anno più 4 avanzati dal 2026. Due giorni dopo il 2 giugno,
  // due settimane ad agosto e quattro giorni tra Natale e Capodanno: alla fine ne avanzano 8.
  const FERIE = new Set([[5, 3], [5, 4], ...[9, 10, 11, 12, 13, 16, 17, 18, 19, 20].map((d) => [7, d]), ...[27, 28, 29, 30].map((d) => [11, d])]
    .map(([m, d]) => indice(ANNO, m, d)));
  const DA_PRIMA = 4, NUOVE = 20, ALL_INIZIO = NUOVE + DA_PRIMA, AVANZO = ALL_INIZIO - FERIE.size;
  const feriePrima = new Uint16Array(N27 + 1); // ferie prese fino al giorno k escluso
  for (let k = 0; k < N27; k++) feriePrima[k + 1] = feriePrima[k] + (FERIE.has(k) ? 1 : 0);

  // Dove va ogni giorno: i mesi in 3 colonne (spazio alto, su computer) o 4 (spazio largo, su telefono),
  // le settimane da lunedì. Misure in "s", la distanza tra due giorni: un mese è largo 6s e alto 6,5s con l'etichetta.
  function impagina(y, b) {
    const cm = b.w > b.h * 1.05 ? 4 : 3, rm = 12 / cm;
    const s = Math.min(18, b.w / (cm * 7.8 - 1), b.h / (rm * 7.8 - 0.9));
    const larg = (cm * 7.8 - 1.8) * s, alt = (rm * 7.8 - 1.3) * s;
    const x0 = b.x + (b.w - larg) / 2, y0 = b.y + (b.h - alt) / 2;
    const primo = Array.from({ length: 12 }, (_, m) => lunedi(y, m, 1));
    const G = y === ANNO ? G27 : G28;
    const pos = new Float32Array(G.length * 2);
    G.forEach(({ mese, giorno }, k) => {
      const cella = primo[mese] + giorno - 1;
      pos[k * 2] = x0 + (mese % cm) * 7.8 * s + (cella % 7) * s;
      pos[k * 2 + 1] = y0 + Math.floor(mese / cm) * 7.8 * s + 1.5 * s + Math.floor(cella / 7) * s;
    });
    const etichette = MESI.map((_, m) => [x0 + (m % cm) * 7.8 * s, y0 + Math.floor(m / cm) * 7.8 * s + 0.45 * s]);
    return { pos, s, x0, y0, larg, alt, etichette };
  }

  /* ---------- I puntini ---------- */
  const PASSO = 24, RAGGIO = 110, MOLLA = 0.022, ATTRITO = 0.93, BANDA = 28, FOTOGRAMMA = 1000 / 60;
  const INCHIOSTRO = [23, 34, 28], VERDE = [0, 132, 63], ROSSO = [200, 32, 43], AMBRA = [214, 127, 0];
  // Come nell'ingresso: sette tinte dal grigio al verde, più grandi man mano che il puntino si sposta
  const TINTE = Array.from({ length: 7 }, (_, t) => {
    const k = t / 6;
    return { c: INCHIOSTRO.map((v, j) => Math.round(v + (VERDE[j] - v) * k)), a: 0.18 + k * 0.67, r: 1.15 + k * 1.25 };
  });
  const tinta = (j) => {
    const s = Math.abs(dx[j]) + Math.abs(dy[j]);
    return s < 0.6 ? 0 : Math.min(6, Math.ceil(s / 1.5));
  };
  // L'aspetto di un giorno nel calendario: [colore, trasparenza, raggio in unità di R]
  const FUTURO = [INCHIOSTRO, 0.34, 1], FUTURO_RIPOSO = [INCHIOSTRO, 0.15, 0.78], FESTA = [ROSSO, 0.95, 1.32];
  const PASSATO = [VERDE, 0.88, 1], PASSATO_RIPOSO = [VERDE, 0.3, 0.78], PRESO = [AMBRA, 1, 1.5];
  const aspetto = (G, k, passato, ferie) => {
    const g = G[k];
    if (g.festa) return FESTA;
    if (!passato) return g.riposo ? FUTURO_RIPOSO : FUTURO;
    if (ferie && FERIE.has(k)) return PRESO;
    return g.riposo ? PASSATO_RIPOSO : PASSATO;
  };

  const tela = document.createElement('canvas');
  tela.className = 'anno-tela';
  tela.setAttribute('aria-hidden', 'true');
  palco.prepend(tela);
  const ctx = tela.getContext('2d');

  // Indici: 0..N-1 sono i giorni, N..N+griglia-1 i puntini della griglia (quelli presi da un giorno non si disegnano)
  let W = 0, H = 0, colonne = 0, file = 0, ox = 0, fase = 0, R = 2, chiave = '';
  let sx = new Float32Array(0), sy = sx, hx = sx, hy = sx, dx = sx, dy = sx, vx = sx, vy = sx;
  let delGiorno = new Int16Array(0);
  let L27 = null, L28 = null;
  let area = null, firma = ''; // il riquadro dell'ultimo disegno e lo stato disegnato (per non rifare lavoro inutile)

  function costruisci() {
    // quanto è lontano l'anno dall'inizio dell'ingresso: la griglia riparte al passo (sopra ci sono la giornata e il mese)
    const w = palco.clientWidth, h = palco.clientHeight, alto = Math.round(anno.getBoundingClientRect().top - ingresso.getBoundingClientRect().top);
    const pr = palco.getBoundingClientRect(), br = scatola.getBoundingClientRect();
    const b = { x: br.left - pr.left, y: br.top - pr.top, w: br.width, h: br.height };
    const nuova = [w, h, alto, b.x, b.y, b.w, b.h].map(Math.round).join();
    if (nuova === chiave || !w || !h || !b.w || !b.h) return;
    chiave = nuova;
    // Densità al massimo 2, e il canvas mai oltre 4,5 milioni di pixel: il palco è grande quanto lo schermo
    const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(4.5e6 / (w * h))));
    tela.width = Math.round(w * dpr);
    tela.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = w; H = h;
    // La griglia continua quella dell'ingresso: stesse colonne, e le file al passo
    colonne = Math.floor(w / PASSO) + 1;
    ox = (w - (colonne - 1) * PASSO) / 2;
    fase = (((PASSO / 2 - alto) % PASSO) + PASSO) % PASSO;
    file = Math.ceil((h - fase) / PASSO) + 1;
    const nG = colonne * file, n = N + nG;
    sx = new Float32Array(n); sy = new Float32Array(n);
    for (let i = 0; i < nG; i++) { sx[N + i] = ox + (i % colonne) * PASSO; sy[N + i] = fase + Math.floor(i / colonne) * PASSO; }
    hx = Float32Array.from(sx); hy = Float32Array.from(sy);
    dx = new Float32Array(n); dy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n);
    L27 = impagina(ANNO, b);
    L28 = impagina(ANNO + 1, b);
    R = L27.s * 0.17;
    assegna(nG);
    area = null; firma = '';
    richiedi();
  }

  // Ogni giorno parte dal puntino della griglia più vicino al suo posto nel calendario ingrandito a tutto il palco:
  // così all'inizio i giorni sono sparsi ovunque e si raccolgono senza incrociarsi troppo.
  function assegna(nG) {
    delGiorno = new Int16Array(nG).fill(-1);
    for (let k = 0; k < N; k++) {
      const L = k < N27 ? L27 : L28;
      const u = (L.pos[k * 2] - L.x0) / L.larg, v = (L.pos[k * 2 + 1] - L.y0) / L.alt;
      const qx = PASSO + u * (W - 2 * PASSO), qy = PASSO + v * (H - 2 * PASSO);
      const c0 = Math.round((qx - ox) / PASSO), f0 = Math.round((qy - fase) / PASSO);
      let scelto = -1;
      for (let anello = 0; scelto < 0 && anello < 40; anello++) {
        let meglio = Infinity;
        for (let f = f0 - anello; f <= f0 + anello; f++) {
          if (f < 0 || f >= file) continue;
          for (let c = c0 - anello; c <= c0 + anello; c++) {
            if (c < 0 || c >= colonne || Math.max(Math.abs(f - f0), Math.abs(c - c0)) !== anello) continue;
            const i = f * colonne + c;
            if (delGiorno[i] >= 0) continue;
            const d = (ox + c * PASSO - qx) ** 2 + (fase + f * PASSO - qy) ** 2;
            if (d < meglio) { meglio = d; scelto = i; }
          }
        }
      }
      if (scelto >= 0) {
        delGiorno[scelto] = k;
        sx[k] = sx[N + scelto]; sy[k] = sy[N + scelto];
      } else { // schermo minuscolo: il giorno compare direttamente al suo posto
        sx[k] = L.pos[k * 2]; sy[k] = L.pos[k * 2 + 1];
      }
    }
  }

  /* ---------- Dove siamo nell'anno ---------- */
  const A = 0.12, B = 0.88; // fino ad A i puntini si raccolgono, da A a B passa l'anno, dopo B arriva il 2028
  const limita = (v) => Math.min(1, Math.max(0, v));
  const morbido = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function leggi() {
    const r = anno.getBoundingClientRect();
    const corsa = r.height - palco.offsetHeight;
    const p = corsa > 0 ? limita(-r.top / corsa) : 0;
    const g = ridotto.matches ? 1 : limita(p / A);
    const cur = p < A ? -1 : Math.min(N27, Math.floor((p - A) / (B - A) * N27)); // il giorno che stai vivendo
    const m = limita((p - B) / (1 - B));
    const oggi = Math.min(N27 - 1, Math.max(0, cur));
    const cap = p < A ? 0 : p >= B ? 5 : 1 + Math.floor(G27[oggi].mese / 3);
    const nuovo = ridotto.matches ? m > 0.5 : m >= 0.5;
    let ferie = ALL_INIZIO - feriePrima[cur < 0 ? 0 : Math.min(N27, cur + 1)];
    let nota = 'In un anno di esempio.';
    if (cap === 1) nota = `Di cui ${DA_PRIMA} avanzati dal ${ANNO - 1}.`;
    if (cap === 5) {
      ferie = nuovo ? AVANZO + NUOVE : AVANZO;
      if (nuovo) nota = `Di cui ${AVANZO} avanzati dal ${ANNO}.`;
    }
    return { g, cur, m: ridotto.matches ? (nuovo ? 1 : 0) : m, cap, ferie, nota, mese: cur < 0 || cur >= N27 ? -1 : G27[oggi].mese };
  }

  let capPrima = -1, feriePrima2 = -1;
  function aggiornaTesti(st) {
    if (st.cap !== capPrima) {
      capPrima = st.cap;
      palco.dataset.capitolo = st.cap;
      capitoli.forEach((el, i) => { el.classList.toggle('attivo', i === st.cap); el.classList.toggle('passato', i < st.cap); });
      veli.forEach((el, i) => { el.classList.toggle('su', st.cap > i && st.cap < 5); el.classList.toggle('dopo', st.cap === 5); });
    }
    if (st.ferie !== feriePrima2) {
      const cambia = feriePrima2 >= 0;
      feriePrima2 = st.ferie;
      contoN.textContent = st.ferie;
      if (cambia && conto) { conto.classList.remove('cambia'); void conto.offsetWidth; conto.classList.add('cambia'); }
    }
    if (contoNota.textContent !== st.nota) contoNota.textContent = st.nota;
  }

  // Il posto di ogni puntino in questo momento
  function posti(st) {
    const e = morbido(st.m);
    for (let k = 0; k < N; k++) {
      const a = k < N27 ? L27.pos : L28.pos;
      const gi = st.g >= 1 ? 1 : limita((st.g - (G28[k].mese / 11) * 0.4) / 0.6); // gennaio parte per primo
      const t = morbido(gi);
      let x = sx[k] + (a[k * 2] - sx[k]) * t, y = sy[k] + (a[k * 2 + 1] - sy[k]) * t;
      if (e > 0) { x += (L28.pos[k * 2] - x) * e; y += (L28.pos[k * 2 + 1] - y) * e; }
      hx[k] = x; hy[k] = y;
    }
  }

  /* ---------- Il mouse, i tocchi e la fisica (come nell'ingresso) ---------- */
  let giro = 0, tempo = 0, inMoto = 0, visibile = false, traccia = [];
  const onde = [];
  // Quando timbri l'uscita la griglia sparisce come nell'ingresso (i giorni restano)
  let fuoriDa = 1, fuoriA = 1, fuoriT = 0, fuoriK = 1;
  const aspettaFuori = () => (ridotto.matches ? [0, 300] : [350, 900]);

  function spingiUno(j, x, y, ux, uy, peso) {
    const px = hx[j] + dx[j] - x, py = hy[j] + dy[j] - y;
    const d = Math.hypot(px, py);
    if (d >= RAGGIO) return;
    const k = (1 - d / RAGGIO) ** 2 * peso, via = d > 0.5 ? 1 / d : 0;
    vx[j] += (px * via + ux * 0.7) * k;
    vy[j] += (py * via + uy * 0.7) * k;
  }
  function spingi(x, y, ux, uy, peso, conGriglia, pesoGiorni) {
    for (let k = 0; k < N; k++) spingiUno(k, x, y, ux, uy, peso * pesoGiorni);
    if (!conGriglia) return;
    const c0 = Math.max(0, Math.floor((x - RAGGIO - ox) / PASSO)), c1 = Math.min(colonne - 1, Math.ceil((x + RAGGIO - ox) / PASSO));
    const f0 = Math.max(0, Math.floor((y - RAGGIO - fase) / PASSO)), f1 = Math.min(file - 1, Math.ceil((y + RAGGIO - fase) / PASSO));
    for (let f = f0; f <= f1; f++) for (let c = c0; c <= c1; c++) {
      const i = f * colonne + c;
      if (delGiorno[i] < 0) spingiUno(N + i, x, y, ux, uy, peso);
    }
  }
  function passoFisica(t, conGriglia) {
    const fine = conGriglia ? sx.length : N;
    for (let o = onde.length - 1; o >= 0; o--) {
      const onda = onde[o];
      const r = (t - onda.t) * onda.velocita;
      if (r < 0) continue;
      if (r - BANDA > onda.fine) { onde.splice(o, 1); continue; }
      for (let j = 0; j < fine; j++) {
        if (j >= N && delGiorno[j - N] >= 0) continue;
        const px = hx[j] - onda.x, py = hy[j] - onda.y;
        const d = Math.hypot(px, py), scarto = Math.abs(d - r);
        if (scarto >= BANDA || d >= onda.fine || d < 0.5) continue;
        const k = onda.forza * (1 - scarto / BANDA) * (1 - d / onda.fine) / d;
        vx[j] += px * k;
        vy[j] += py * k;
      }
    }
    let moto = 0;
    for (let j = 0; j < fine; j++) {
      if (dx[j] === 0 && dy[j] === 0 && vx[j] === 0 && vy[j] === 0) continue;
      vx[j] = (vx[j] - dx[j] * MOLLA) * ATTRITO;
      vy[j] = (vy[j] - dy[j] * MOLLA) * ATTRITO;
      const q = vx[j] * vx[j] + vy[j] * vy[j];
      if (q > 25) { const s = 5 / Math.sqrt(q); vx[j] *= s; vy[j] *= s; }
      dx[j] += vx[j];
      dy[j] += vy[j];
      if (Math.abs(dx[j]) + Math.abs(dy[j]) < 0.03 && Math.abs(vx[j]) + Math.abs(vy[j]) < 0.03) dx[j] = dy[j] = vx[j] = vy[j] = 0;
      else moto++;
    }
    return moto;
  }

  /* ---------- Il disegno ---------- */
  const mescola = (a, b, t) => [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * t));
  const stile = (c, a) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${Math.round(a * 50) / 50})`;

  function disegna(st, aGriglia) {
    // Si cancella solo dove c'era o ci sarà qualcosa: finita la griglia, i giorni stanno in poco spazio
    let nuova = [0, 0, W, H];
    if (aGriglia <= 0.01) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (let k = 0; k < N; k++) {
        const x = hx[k] + dx[k], y = hy[k] + dy[k];
        if (x < a) a = x; if (x > c) c = x;
        if (y < b) b = y; if (y > d) d = y;
      }
      const m = R * 2.6 + 4;
      nuova = [a - m, b - m - L27.s * 1.6, c + m, d + m];
    }
    const z = area ? [Math.min(area[0], nuova[0]), Math.min(area[1], nuova[1]), Math.max(area[2], nuova[2]), Math.max(area[3], nuova[3])] : [0, 0, W, H];
    ctx.clearRect(z[0], z[1], z[2] - z[0], z[3] - z[1]);
    area = nuova;
    const gruppi = new Map();
    const punto = (s, x, y, r) => {
      let p = gruppi.get(s);
      if (!p) gruppi.set(s, (p = new Path2D()));
      p.moveTo(x + r, y);
      p.arc(x, y, r, 0, Math.PI * 2);
    };
    // La griglia che resta (svanisce mentre i giorni si raccolgono)
    if (aGriglia > 0.01) {
      const lv = Math.round(aGriglia * 20) / 20;
      for (let i = 0; i < delGiorno.length; i++) {
        if (delGiorno[i] >= 0) continue;
        const j = N + i, T = TINTE[tinta(j)];
        punto(stile(T.c, T.a * lv), hx[j] + dx[j], hy[j] + dy[j], T.r);
      }
    }
    // I giorni
    const e = morbido(st.m), eq = Math.round(e * 12) / 12;
    for (let k = 0; k < N; k++) {
      let c, a, r;
      if (k >= N27) { // il 31 dicembre 2028: c'è solo nel nuovo anno (all'inizio sembra un puntino della griglia)
        if (st.g < 1) { const T = TINTE[tinta(k)]; c = T.c; a = T.a * (1 - limita(st.g / 0.35)) * fuoriK; r = T.r; }
        else { const f = aspetto(G28, k, false, false); c = f[0]; a = f[1] * eq; r = f[2] * R; }
      } else if (st.g < 1) { // si raccolgono: dal puntino della griglia al giorno
        const gi = limita((st.g - (G27[k].mese / 11) * 0.4) / 0.6), t = morbido(gi), tq = Math.round(t * 12) / 12;
        const T = TINTE[tinta(k)], f = aspetto(G27, k, false, false);
        c = mescola(T.c, f[0], tq); a = T.a + (f[1] - T.a) * tq; r = T.r + (f[2] * R - T.r) * t;
      } else {
        const f = aspetto(G27, k, k <= st.cur, true);
        c = f[0]; a = f[1]; r = f[2] * R;
        if (e > 0) { // il 2027 lascia il posto al 2028
          const n = aspetto(G28, k, false, false);
          c = mescola(c, n[0], eq); a += (n[1] - a) * eq; r += (n[2] * R - r) * e;
        }
      }
      if (a > 0.01) punto(stile(c, a), hx[k] + dx[k], hy[k] + dy[k], r);
    }
    gruppi.forEach((p, s) => { ctx.fillStyle = s; ctx.fill(p); });

    // Il giorno che stai vivendo
    if (st.g >= 1 && st.cur >= 0 && st.cur < N27 && st.m === 0) {
      const k = st.cur;
      ctx.beginPath();
      ctx.arc(hx[k] + dx[k], hy[k] + dy[k], R * 2.3, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgb(23 34 28 / .8)';
      ctx.stroke();
    }
    // I nomi dei mesi
    const aE = limita((st.g - 0.55) / 0.45);
    if (aE > 0.01) {
      const px = Math.max(10, Math.round(L27.s * 0.66));
      ctx.textBaseline = 'middle';
      L27.etichette.forEach(([x, y], m) => {
        const ora = m === st.mese;
        ctx.font = `${ora ? 760 : 600} ${px}px Archivo, system-ui, sans-serif`;
        ctx.fillStyle = ora ? `rgb(23 34 28 / ${aE})` : `rgb(74 87 81 / ${(aE * 0.85).toFixed(3)})`;
        ctx.fillText(MESI[m], x - R, y);
      });
    }
  }

  /* ---------- Il ciclo ---------- */
  function fotogramma(ora) {
    giro = 0;
    if (!W || !visibile) { tempo = 0; return; }
    const st = leggi();
    aggiornaTesti(st);
    posti(st);
    // la griglia si vede finché i giorni non si sono raccolti, e se non sei uscito
    const [ritardo, durata] = aspettaFuori();
    const tf = limita((ora - fuoriT - ritardo) / durata);
    fuoriK = fuoriDa + (fuoriA - fuoriDa) * tf;
    const aGriglia = ridotto.matches ? 0 : (1 - limita(st.g / 0.35)) * fuoriK;
    const conGriglia = aGriglia > 0.01;
    if (!conGriglia && sx.length > N && dx[N] !== undefined) {
      // la griglia non si vede: i suoi puntini tornano fermi al loro posto
      dx.fill(0, N); dy.fill(0, N); vx.fill(0, N); vy.fill(0, N);
    }

    // La strada fatta dal mouse, a passi di 8 px: piano sposta poco, veloce apre il solco
    let lunghezzaT = 0, durataT = 0;
    for (let j = 1; j < traccia.length; j++) {
      const a = traccia[j - 1], b = traccia[j];
      if (!a || !b) continue;
      lunghezzaT += Math.hypot(b.x - a.x, b.y - a.y);
      durataT += b.t - a.t;
    }
    if (lunghezzaT > 0.5) {
      const r = tela.getBoundingClientRect();
      const veloce = Math.min(1, lunghezzaT / Math.max(8, durataT) / 1.2) ** 0.7;
      const pesoGiorni = st.g >= 1 ? 0.6 : 1; // il calendario si scompone un po' meno della griglia
      for (let j = 1; j < traccia.length; j++) {
        const a = traccia[j - 1], b = traccia[j];
        if (!a || !b) continue;
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        if (l < 0.5) continue;
        const n = Math.ceil(l / 8);
        for (let s = 1; s <= n; s++) {
          spingi(a.x + (b.x - a.x) * s / n - r.left, a.y + (b.y - a.y) * s / n - r.top,
            (b.x - a.x) / l, (b.y - a.y) / l, veloce * (l / n) * 0.045, conGriglia, pesoGiorni);
        }
      }
      inMoto = Math.max(inMoto, 1);
    }
    traccia = traccia.slice(-1);

    if (!tempo || ora - tempo > 100) tempo = ora - FOTOGRAMMA;
    let passi = 0, mosso = lunghezzaT > 0.5 || onde.length > 0;
    while (ora - tempo >= FOTOGRAMMA && passi < 4) { tempo += FOTOGRAMMA; inMoto = passoFisica(tempo, conGriglia); if (inMoto) mosso = true; passi++; }
    // Si ridisegna solo se qualcosa è cambiato: scorrendo nell'anno, il calendario cambia un giorno ogni tanto
    const ora2 = [Math.round(st.g * 2000), st.cur, Math.round(st.m * 2000), Math.round(aGriglia * 200), st.mese].join();
    if (mosso || ora2 !== firma) { disegna(st, aGriglia); firma = ora2; }
    if (inMoto || onde.length || tf < 1) giro = requestAnimationFrame(fotogramma);
    else tempo = 0;
  }
  function richiedi() { if (!giro) giro = requestAnimationFrame(fotogramma); }

  const increspa = (x, y, forza, velocita, fine) => {
    const r = tela.getBoundingClientRect();
    onde.push({ x: x - r.left, y: y - r.top, t: performance.now(), forza, velocita, fine });
    richiedi();
  };

  new IntersectionObserver(([e]) => { visibile = e.isIntersecting; if (visibile) richiedi(); }, { rootMargin: '120px 0px' }).observe(anno);
  const ro = new ResizeObserver(() => costruisci());
  ro.observe(palco);
  ro.observe(ingresso);
  if (anno.closest('main')) ro.observe(anno.closest('main')); // se cambia l'altezza di una sezione sopra
  addEventListener('scroll', () => { if (visibile) richiedi(); }, { passive: true });
  new MutationObserver(() => {
    const a = root.dataset.stato === 'fuori' ? 0 : 1;
    if (a === fuoriA) return;
    fuoriDa = fuoriK; fuoriA = a; fuoriT = performance.now();
    richiedi();
  }).observe(root, { attributes: true, attributeFilter: ['data-stato'] });
  if (document.fonts) document.fonts.ready.then(richiedi);

  if (!ridotto.matches) {
    addEventListener('pointermove', (e) => {
      if (!visibile || !mouse.matches || e.pointerType !== 'mouse') return;
      const r = tela.getBoundingClientRect();
      const lista = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      let dentro = false;
      for (const c of lista.length ? lista : [e]) {
        if (c.clientX > r.left - RAGGIO && c.clientX < r.right + RAGGIO && c.clientY > r.top - RAGGIO && c.clientY < r.bottom + RAGGIO) {
          traccia.push({ x: c.clientX, y: c.clientY, t: c.timeStamp });
          dentro = true;
        } else if (traccia.at(-1)) traccia.push(null);
      }
      if (traccia.length > 200) traccia = traccia.slice(-200);
      if (dentro) richiedi();
    }, { passive: true });
    // Un clic o un tocco (non su un link o un pulsante) fa un'increspatura
    palco.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      increspa(e.clientX, e.clientY, 1.2, 0.5, 280);
    });
    // L'aria che entra dalla porta quando timbri l'uscita arriva anche qui
    document.addEventListener('uscio:soffio', (e) => {
      if (!visibile) return;
      const r = tela.getBoundingClientRect();
      increspa(e.detail.x, e.detail.y, 2.2, 1.1, Math.hypot(W, H) + Math.abs(e.detail.y - r.top));
    });
  }

  costruisci();
})();
