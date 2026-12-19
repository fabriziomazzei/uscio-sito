/* Uscio, i puntini che attraversano la pagina.
   La griglia di puntini dell'ingresso (porta.js) continua nelle sezioni sotto: stesse colonne e file al passo,
   così scorrendo la trama non si interrompe. Qui c'è il motore comune alle sezioni nuove:
   - un "campo" è una tela con la griglia: il mouse ci lascia un solco che si richiude, un clic la increspa;
   - un campo può avere degli "elementi" (i giorni del mese): ognuno parte da un puntino della griglia
     e va dove lo porta lo scroll; li disegna la sezione che li usa;
   - timbrando l'uscita la griglia svanisce come nell'ingresso, gli elementi restano. */
(() => {
  const PASSO = 24, RAGGIO = 110, MOLLA = 0.022, ATTRITO = 0.93, BANDA = 28, FOTOGRAMMA = 1000 / 60;
  const INCHIOSTRO = [23, 34, 28], VERDE = [0, 132, 63];
  // Come nell'ingresso: sette tinte dal grigio al verde, più grandi man mano che il puntino si sposta
  const TINTE = Array.from({ length: 7 }, (_, t) => {
    const k = t / 6;
    return { c: INCHIOSTRO.map((v, j) => Math.round(v + (VERDE[j] - v) * k)), a: 0.18 + k * 0.67, r: 1.15 + k * 1.25 };
  });
  const root = document.documentElement;
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const limita = (v) => Math.min(1, Math.max(0, v));
  const morbido = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const stile = (c, a) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${Math.round(a * 50) / 50})`;
  const mescola = (a, b, t) => [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * t));

  // Pasqua (algoritmo di Meeus, Jones e Butcher): [mese da 0, giorno]
  function pasqua(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return [Math.floor(n / 31) - 1, (n % 31) + 1];
  }
  // Le feste nazionali dell'anno, come chiavi "mese-giorno" (mesi da 0).
  // Dal 2026 il 4 ottobre (San Francesco) è di nuovo festa: legge 8 ottobre 2025 n. 151
  const festeFatte = new Map();
  function feste(y) {
    if (festeFatte.has(y)) return festeFatte.get(y);
    const s = new Set(['0-1', '0-6', '3-25', '4-1', '5-2', '7-15', '10-1', '11-8', '11-25', '11-26']);
    if (y >= 2026) s.add('9-4');
    const [pm, pd] = pasqua(y);
    const lun = new Date(y, pm, pd + 1);
    s.add(`${pm}-${pd}`);
    s.add(`${lun.getMonth()}-${lun.getDate()}`);
    festeFatte.set(y, s);
    return s;
  }

  // Lo stato "fuori" (uscita timbrata) è lo stesso per tutti i campi
  const campi = [];
  let fuoriDa = 1, fuoriA = 1, fuoriT = 0;
  new MutationObserver(() => {
    const a = root.dataset.stato === 'fuori' ? 0 : 1;
    if (a === fuoriA) return;
    const t = performance.now();
    fuoriDa = fuoriK(t); fuoriA = a; fuoriT = t;
    campi.forEach((c) => c.richiedi());
  }).observe(root, { attributes: true, attributeFilter: ['data-stato'] });
  function fuoriK(ora) {
    const [ritardo, durata] = ridotto.matches ? [0, 300] : [350, 900];
    const t = limita((ora - fuoriT - ritardo) / durata);
    return fuoriDa + (fuoriA - fuoriDa) * t;
  }
  const fuoriInCorso = (ora) => ora - fuoriT < (ridotto.matches ? 300 : 1250);

  /* Un campo di puntini.
     o.sezione  la sezione (da dove parte per la griglia, e per sapere se si vede)
     o.ospite   dove va la tela: la sezione stessa o il suo palco fermo
     o.classe   la classe della tela
     e, se ha degli elementi:
     o.impagina(W, H)        -> { n, bersagli: Float32Array(n*2) } dove vanno gli elementi nel palco
     o.chiave()              -> stringa che cambia quando cambia l'impaginazione (per esempio il riquadro del calendario)
     o.leggi()               -> lo stato del momento (dallo scroll)
     o.aggiorna(st)          -> aggiorna i testi
     o.posti(st, P)          -> scrive P.hx/P.hy dei primi n puntini (gli elementi)
     o.griglia(st)           -> quanto si vede la griglia, da 0 a 1 (prima del "fuori")
     o.pesoElementi(st)      -> quanto il mouse sposta gli elementi (1 = come la griglia)
     o.firma(st)             -> stringa che cambia quando cambia il disegno degli elementi
     o.riquadro(st, P)       -> [sinistra, alto, destra, basso] dove disegna gli elementi
     o.margine               -> quanto sporge un elemento dal suo centro (px)
     o.disegna(ctx, st, P)   -> disegna gli elementi */
  function campo(o) {
    const { sezione, ospite } = o;
    const ingresso = document.querySelector('.ingresso');
    const tela = document.createElement('canvas');
    tela.className = o.classe;
    tela.setAttribute('aria-hidden', 'true');
    ospite.prepend(tela);
    const ctx = tela.getContext('2d');
    const P = { n: 0, W: 0, H: 0, sx: null, sy: null, hx: null, hy: null, dx: null, dy: null, tinta: null };
    let vx = new Float32Array(0), vy = vx, preso = new Int16Array(0);
    let colonne = 0, file = 0, ox = 0, fase = 0, chiave = '';
    let giro = 0, tempo = 0, inMoto = 0, visibile = false, traccia = [];
    let firma = '', riqElementi = null, aPrima = -1, grigliaFerma = true, area = null;
    const onde = [];
    const margine = (o.margine || 0) + 9;

    function costruisci() {
      const w = ospite.clientWidth, h = ospite.clientHeight;
      const distanza = Math.round(sezione.getBoundingClientRect().top - ingresso.getBoundingClientRect().top);
      const nuova = [w, h, distanza].join() + '|' + (o.chiave ? o.chiave() : '');
      if (nuova === chiave || !w || !h) return;
      chiave = nuova;
      // Densità al massimo 2, e la tela mai oltre 4,5 milioni di pixel
      const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(4.5e6 / (w * h))));
      tela.width = Math.round(w * dpr);
      tela.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      P.W = w; P.H = h;
      // La griglia continua quella dell'ingresso: stesse colonne, e le file ripartono al passo
      colonne = Math.floor(w / PASSO) + 1;
      ox = (w - (colonne - 1) * PASSO) / 2;
      fase = (((PASSO / 2 - distanza) % PASSO) + PASSO) % PASSO;
      file = Math.ceil((h - fase) / PASSO) + 1;
      const L = o.impagina ? o.impagina(w, h) : null;
      const n = L ? L.n : 0, nG = colonne * file, tot = n + nG;
      P.n = n;
      P.sx = new Float32Array(tot); P.sy = new Float32Array(tot);
      for (let i = 0; i < nG; i++) { P.sx[n + i] = ox + (i % colonne) * PASSO; P.sy[n + i] = fase + Math.floor(i / colonne) * PASSO; }
      if (n) assegna(L, n, nG);
      P.hx = Float32Array.from(P.sx); P.hy = Float32Array.from(P.sy);
      P.dx = new Float32Array(tot); P.dy = new Float32Array(tot); vx = new Float32Array(tot); vy = new Float32Array(tot);
      firma = ''; riqElementi = null; aPrima = -1; area = null;
      richiedi();
    }

    // Ogni elemento parte dal puntino della griglia più vicino al suo posto, ingrandito a tutto il palco:
    // così all'inizio gli elementi sono sparsi ovunque e si raccolgono senza incrociarsi troppo
    function assegna(L, n, nG) {
      preso = new Int16Array(nG).fill(-1);
      const b = L.bersagli;
      let a = Infinity, c = -Infinity, s = Infinity, g = -Infinity;
      for (let k = 0; k < n; k++) { a = Math.min(a, b[k * 2]); c = Math.max(c, b[k * 2]); s = Math.min(s, b[k * 2 + 1]); g = Math.max(g, b[k * 2 + 1]); }
      const lw = Math.max(1, c - a), lh = Math.max(1, g - s);
      for (let k = 0; k < n; k++) {
        const qx = PASSO * 2 + (b[k * 2] - a) / lw * (P.W - PASSO * 4), qy = PASSO * 2 + (b[k * 2 + 1] - s) / lh * (P.H - PASSO * 4);
        const c0 = Math.round((qx - ox) / PASSO), f0 = Math.round((qy - fase) / PASSO);
        let scelto = -1;
        for (let anello = 0; scelto < 0 && anello < 40; anello++) {
          let meglio = Infinity;
          for (let f = f0 - anello; f <= f0 + anello; f++) {
            if (f < 0 || f >= file) continue;
            for (let cc = c0 - anello; cc <= c0 + anello; cc++) {
              if (cc < 0 || cc >= colonne || Math.max(Math.abs(f - f0), Math.abs(cc - c0)) !== anello) continue;
              const i = f * colonne + cc;
              if (preso[i] >= 0) continue;
              const d = (ox + cc * PASSO - qx) ** 2 + (fase + f * PASSO - qy) ** 2;
              if (d < meglio) { meglio = d; scelto = i; }
            }
          }
        }
        if (scelto >= 0) { preso[scelto] = k; P.sx[k] = P.sx[n + scelto]; P.sy[k] = P.sy[n + scelto]; }
        else { P.sx[k] = b[k * 2]; P.sy[k] = b[k * 2 + 1]; } // schermo minuscolo: l'elemento parte già dal suo posto
      }
    }

    // La tinta di un puntino spostato: più si sposta, più è verde e grande
    P.tinta = (j) => {
      const s = Math.abs(P.dx[j]) + Math.abs(P.dy[j]);
      return TINTE[s < 0.6 ? 0 : Math.min(6, Math.ceil(s / 1.5))];
    };

    /* ---------- Il disegno ---------- */
    function disegna(rq, st, aG) {
      const [a, b, c, d] = rq;
      ctx.save();
      ctx.beginPath();
      ctx.rect(a, b, c - a, d - b);
      ctx.clip();
      ctx.clearRect(a, b, c - a, d - b);
      if (aG > 0.01) {
        const lv = Math.round(aG * 20) / 20, n = P.n, gruppi = new Map();
        const c0 = Math.max(0, Math.floor((a - 12 - ox) / PASSO)), c1 = Math.min(colonne - 1, Math.ceil((c + 12 - ox) / PASSO));
        const f0 = Math.max(0, Math.floor((b - 12 - fase) / PASSO)), f1 = Math.min(file - 1, Math.ceil((d + 12 - fase) / PASSO));
        for (let f = f0; f <= f1; f++) for (let k = c0; k <= c1; k++) {
          const i = f * colonne + k;
          if (preso.length && preso[i] >= 0) continue;
          const j = n + i, T = P.tinta(j), s = stile(T.c, T.a * lv);
          let p = gruppi.get(s);
          if (!p) gruppi.set(s, (p = new Path2D()));
          const x = P.hx[j] + P.dx[j], y = P.hy[j] + P.dy[j];
          p.moveTo(x + T.r, y);
          p.arc(x, y, T.r, 0, Math.PI * 2);
        }
        gruppi.forEach((p, s) => { ctx.fillStyle = s; ctx.fill(p); });
      }
      if (P.n && o.disegna) o.disegna(ctx, st, P);
      ctx.restore();
    }
    const unisci = (x, y) => (x && y ? [Math.min(x[0], y[0]), Math.min(x[1], y[1]), Math.max(x[2], y[2]), Math.max(x[3], y[3])] : x || y);
    function segna(x, y) {
      if (!area) { area = [x, y, x, y]; return; }
      if (x < area[0]) area[0] = x; else if (x > area[2]) area[2] = x;
      if (y < area[1]) area[1] = y; else if (y > area[3]) area[3] = y;
    }

    /* ---------- Il mouse, i tocchi e la fisica (come nell'ingresso) ---------- */
    function spingiUno(j, x, y, ux, uy, peso) {
      const px = P.hx[j] + P.dx[j] - x, py = P.hy[j] + P.dy[j] - y;
      const d = Math.hypot(px, py);
      if (d >= RAGGIO) return;
      const k = (1 - d / RAGGIO) ** 2 * peso, via = d > 0.5 ? 1 / d : 0;
      vx[j] += (px * via + ux * 0.7) * k;
      vy[j] += (py * via + uy * 0.7) * k;
    }
    function spingi(x, y, ux, uy, peso, conGriglia, pesoElementi) {
      for (let k = 0; k < P.n; k++) spingiUno(k, x, y, ux, uy, peso * pesoElementi);
      if (!conGriglia) return;
      const c0 = Math.max(0, Math.floor((x - RAGGIO - ox) / PASSO)), c1 = Math.min(colonne - 1, Math.ceil((x + RAGGIO - ox) / PASSO));
      const f0 = Math.max(0, Math.floor((y - RAGGIO - fase) / PASSO)), f1 = Math.min(file - 1, Math.ceil((y + RAGGIO - fase) / PASSO));
      for (let f = f0; f <= f1; f++) for (let c = c0; c <= c1; c++) {
        const i = f * colonne + c;
        if (!preso.length || preso[i] < 0) spingiUno(P.n + i, x, y, ux, uy, peso);
      }
    }
    function passoFisica(t, conGriglia) {
      const fine = conGriglia ? P.sx.length : P.n;
      for (let q = onde.length - 1; q >= 0; q--) {
        const onda = onde[q];
        const r = (t - onda.t) * onda.velocita;
        if (r < 0) continue;
        if (r - BANDA > onda.fine) { onde.splice(q, 1); continue; }
        for (let j = 0; j < fine; j++) {
          if (j >= P.n && preso.length && preso[j - P.n] >= 0) continue;
          const px = P.hx[j] - onda.x, py = P.hy[j] - onda.y;
          const d = Math.hypot(px, py), scarto = Math.abs(d - r);
          if (scarto >= BANDA || d >= onda.fine || d < 0.5) continue;
          const k = onda.forza * (1 - scarto / BANDA) * (1 - d / onda.fine) / d;
          vx[j] += px * k;
          vy[j] += py * k;
        }
      }
      let moto = 0;
      const { dx, dy, hx, hy } = P;
      for (let j = 0; j < fine; j++) {
        if (dx[j] === 0 && dy[j] === 0 && vx[j] === 0 && vy[j] === 0) continue;
        segna(hx[j] + dx[j], hy[j] + dy[j]);
        vx[j] = (vx[j] - dx[j] * MOLLA) * ATTRITO;
        vy[j] = (vy[j] - dy[j] * MOLLA) * ATTRITO;
        const q = vx[j] * vx[j] + vy[j] * vy[j];
        if (q > 25) { const s = 5 / Math.sqrt(q); vx[j] *= s; vy[j] *= s; } // mai più di 5 px per passo
        dx[j] += vx[j];
        dy[j] += vy[j];
        segna(hx[j] + dx[j], hy[j] + dy[j]);
        if (Math.abs(dx[j]) + Math.abs(dy[j]) < 0.03 && Math.abs(vx[j]) + Math.abs(vy[j]) < 0.03) dx[j] = dy[j] = vx[j] = vy[j] = 0;
        else moto++;
      }
      return moto;
    }

    /* ---------- Il ciclo ---------- */
    function fotogramma(ora) {
      giro = 0;
      if (!P.W || !visibile) { tempo = 0; return; }
      const st = o.leggi ? o.leggi() : {};
      if (o.aggiorna) o.aggiorna(st);
      if (P.n && o.posti) o.posti(st, P);
      const aG = ridotto.matches ? 0 : (o.griglia ? o.griglia(st) : 1) * fuoriK(ora);
      const conGriglia = aG > 0.01;
      if (!conGriglia && !grigliaFerma) { // la griglia non si vede: i suoi puntini tornano fermi al loro posto
        P.dx.fill(0, P.n); P.dy.fill(0, P.n); vx.fill(0, P.n); vy.fill(0, P.n);
        grigliaFerma = true;
      }

      // La strada fatta dal mouse, a passi di 8 px: piano sposta poco, veloce apre il solco
      let lunga = 0, durata = 0;
      for (let j = 1; j < traccia.length; j++) {
        const a = traccia[j - 1], b = traccia[j];
        if (!a || !b) continue;
        lunga += Math.hypot(b.x - a.x, b.y - a.y);
        durata += b.t - a.t;
      }
      if (lunga > 0.5) {
        const r = tela.getBoundingClientRect();
        const veloce = Math.min(1, lunga / Math.max(8, durata) / 1.2) ** 0.7;
        const pe = o.pesoElementi ? o.pesoElementi(st) : 1;
        for (let j = 1; j < traccia.length; j++) {
          const a = traccia[j - 1], b = traccia[j];
          if (!a || !b) continue;
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          if (l < 0.5) continue;
          const n = Math.ceil(l / 8);
          for (let s = 1; s <= n; s++) {
            spingi(a.x + (b.x - a.x) * s / n - r.left, a.y + (b.y - a.y) * s / n - r.top,
              (b.x - a.x) / l, (b.y - a.y) / l, veloce * (l / n) * 0.045, conGriglia, pe);
          }
        }
        if (conGriglia) grigliaFerma = false;
        inMoto = Math.max(inMoto, 1);
      }
      traccia = traccia.slice(-1);

      if (!tempo || ora - tempo > 100) tempo = ora - FOTOGRAMMA;
      let passi = 0;
      while (ora - tempo >= FOTOGRAMMA && passi < 4) { tempo += FOTOGRAMMA; inMoto = passoFisica(tempo, conGriglia); passi++; }
      if (onde.length && conGriglia) grigliaFerma = false;

      // Si ridisegna solo dove serve: dove si sono mossi i puntini, dove cambiano gli elementi, tutto se cambia la griglia
      let rq = area ? [area[0] - margine, area[1] - margine, area[2] + margine, area[3] + margine] : null;
      area = null;
      const lv = Math.round(aG * 20);
      const f = o.firma ? o.firma(st) : '';
      if (lv !== aPrima) { rq = [0, 0, P.W, P.H]; aPrima = lv; firma = f; riqElementi = P.n && o.riquadro ? o.riquadro(st, P) : null; }
      else if (f !== firma) {
        firma = f;
        const nuovo = P.n && o.riquadro ? o.riquadro(st, P) : [0, 0, P.W, P.H];
        rq = unisci(rq, unisci(riqElementi, nuovo));
        riqElementi = nuovo;
      }
      if (rq) disegna(rq, st, aG);
      if (inMoto || onde.length || fuoriInCorso(ora)) giro = requestAnimationFrame(fotogramma);
      else tempo = 0;
    }
    function richiedi() { if (!giro && visibile) giro = requestAnimationFrame(fotogramma); }

    const increspa = (x, y, forza, velocita, fine) => {
      const r = tela.getBoundingClientRect();
      onde.push({ x: x - r.left, y: y - r.top, t: performance.now(), forza, velocita, fine });
      richiedi();
    };

    new IntersectionObserver(([e]) => { visibile = e.isIntersecting; if (visibile) richiedi(); }, { rootMargin: '120px 0px' }).observe(sezione);
    const ro = new ResizeObserver(costruisci);
    ro.observe(ospite);
    ro.observe(ingresso);
    const main = sezione.closest('main');
    if (main) ro.observe(main); // se cambia l'altezza di una sezione sopra, la griglia va rimessa al passo
    addEventListener('scroll', richiedi, { passive: true });
    if (document.fonts) document.fonts.ready.then(() => { chiave = ''; costruisci(); });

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
      ospite.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        increspa(e.clientX, e.clientY, 1.2, 0.5, 280);
      });
      // L'aria che entra dalla porta quando timbri l'uscita arriva anche qui
      document.addEventListener('uscio:soffio', (e) => {
        if (!visibile) return;
        const r = tela.getBoundingClientRect();
        increspa(e.detail.x, e.detail.y, 2.2, 1.1, Math.hypot(P.W, P.H) + Math.abs(e.detail.y - r.top));
      });
    }

    const c = { richiedi, costruisci: () => { chiave = ''; costruisci(); } };
    campi.push(c);
    costruisci();
    return c;
  }

  window.UscioPuntini = { campo, PASSO, TINTE, INCHIOSTRO, VERDE, limita, morbido, stile, mescola, feste, ridotto };

  // Le tele lontane dallo schermo (più di un'altezza sopra o sotto) si spengono: anche ferma, ogni tela grande
  // pesa su ogni fotogramma dello scroll. Si riaccendono prima di arrivare, con il disegno che avevano.
  addEventListener('DOMContentLoaded', () => {
    if (!('IntersectionObserver' in window)) return;
    const tele = new Map();
    document.querySelectorAll('.sfondo, .fondo-tela, .mese-tela, .anno-tela, .tutto-tela, .porte-tela').forEach((t) => {
      const s = t.closest('section');
      if (!s) return;
      if (!tele.has(s)) tele.set(s, []);
      tele.get(s).push(t);
    });
    const io = new IntersectionObserver((voci) => voci.forEach((v) => {
      tele.get(v.target).forEach((t) => t.style.setProperty('display', v.isIntersecting ? '' : 'none'));
    }), { rootMargin: '100% 0px' });
    tele.forEach((_, s) => io.observe(s));
  });

  // La giornata: solo il fondo, che continua quello dell'ingresso (con il movimento ridotto non c'è, come nell'anno)
  const giornata = document.querySelector('.giornata');
  if (giornata && document.querySelector('.ingresso') && 'ResizeObserver' in window && 'IntersectionObserver' in window && !ridotto.matches) {
    campo({ sezione: giornata, ospite: giornata, classe: 'fondo-tela' });
  }
})();
