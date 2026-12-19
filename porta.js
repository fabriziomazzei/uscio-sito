/* Uscio, la home che si muove.
   - La porta si socchiude all'arrivo, si apre di più avvicinando il mouse o scorrendo.
   - Dietro alla porta c'è un fondo a puntini: il mouse ci lascia un solco che si richiude, un tocco lo increspa.
     Più giù i puntini continuano (puntini.js) e diventano i giorni del mese (mese.js) e dell'anno (anno.js).
   - "Timbra l'uscita": la porta si spalanca, l'aria del fuori spazza via i puntini e la luce calda
     riempie la pagina. Per rientrare bisogna confermare.
   - Nella giornata lo schermo si ferma mentre passano le ore, poi riprende a scorrere; sul titolo al sole, vicino al telefono, le ombre girano come se si muovesse il sole. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const ingresso = $('.ingresso');
  const porta = $('.porta');
  const scena = $('.scena');
  const vano = $('.vano');
  const lama = $('.lama');
  const tasto = $('.timbra');
  const esito = $('.esito');
  const rientro = $('.rientro');
  const torna = $('.torna');
  const conferma = $('.conferma');
  const resta = $('.resta');
  const rientra = $('.rientra');
  const giornata = $('.giornata');
  const giorno = $('.giorno');
  const orari = $('.orari');
  const righe = orari ? $$('li', orari) : [];
  const lettura = $('.lettura');
  const alSole = $$('.al-sole');
  if (!ingresso || !porta || !scena || !vano || !lama) return;

  const ridotto = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const largo = matchMedia('(min-width: 960px)');
  const PROSPETTIVA = 900; // uguale a "perspective" in style.css
  const SOCCHIUSA = 22;    // gradi
  const APERTA = 84;
  const DAL_MOUSE = 24;
  const DALLO_SCROLL = 30;

  const stato = {
    angolo: ridotto.matches ? SOCCHIUSA : 0, meta: SOCCHIUSA,
    fuori: false, vicino: 0, scorso: 0,
  };
  let giro = 0;

  /* ---------- La porta ---------- */
  // Quanta parte del vano resta scoperta (0-1) quando l'anta ruota di "a" gradi
  function luceDalVano(a) {
    const w = scena.clientWidth;
    const r = a * Math.PI / 180;
    const bordo = w / 2 + (w * Math.cos(r) - w / 2) * PROSPETTIVA / (PROSPETTIVA + w * Math.sin(r));
    return Math.min(1, Math.max(0, 1 - bordo / w));
  }

  function misuraLama() {
    const spazio = ingresso.getBoundingClientRect().bottom - porta.getBoundingClientRect().bottom;
    lama.style.setProperty('--lama-max', `${Math.max(120, Math.round(spazio))}px`);
  }

  function disegnaPorta() {
    const g = luceDalVano(stato.angolo);
    scena.style.setProperty('--angolo', stato.angolo.toFixed(2));
    porta.style.setProperty('--luce', Math.min(1, 0.15 + g * 1.4).toFixed(3));
    // La lama di luce sul pavimento: il vano sta al centro di un riquadro largo 3 volte
    const sx = (2 - g) / 3 * 100;
    const dx = 200 / 3;
    const verso = largo.matches ? [4 + g * 12, 8 + g * 40] : [10 + g * 30, 2 + g * 8];
    lama.style.setProperty('--poligono', `polygon(${sx.toFixed(2)}% 0, ${dx.toFixed(2)}% 0, ${(dx + verso[1]).toFixed(2)}% 100%, ${(sx - verso[0]).toFixed(2)}% 100%)`);
  }

  /* ---------- Il ciclo di animazione della porta ---------- */
  function passo() {
    giro = 0;
    const d = stato.meta - stato.angolo;
    stato.angolo = ridotto.matches || Math.abs(d) < 0.05 ? stato.meta : stato.angolo + d * 0.085;
    disegnaPorta();
    if (stato.angolo !== stato.meta) giro = requestAnimationFrame(passo);
  }
  function anima() {
    stato.meta = stato.fuori ? APERTA : SOCCHIUSA + Math.max(stato.vicino * DAL_MOUSE, stato.scorso * DALLO_SCROLL);
    if (!giro) giro = requestAnimationFrame(passo);
  }

  /* ---------- Scorrendo: porta, giornata, sole ---------- */
  const ORE = righe.map((li) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(li.dataset.ora || '');
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  });
  const formatta = (min) => {
    const tot = Math.round(min);
    return `${Math.floor(tot / 60) % 24}:${String(tot % 60).padStart(2, '0')}`;
  };

  const meseSotto = document.querySelector('.mese');
  // La giornata si ferma sullo schermo mentre passano le ore, poi la pagina riprende a scorrere.
  // Solo se ci sta tutta in altezza e senza movimento ridotto; altrimenti le ore seguono lo scorrere normale.
  const cornice = giornata && $('.cornice', giornata);
  const titoloG = giornata && $('h2', giornata);
  let ferma = false;
  function fermaGiornata() {
    if (!giornata || !cornice || !giorno || !titoloG) return;
    const alto = giorno.getBoundingClientRect().bottom - titoloG.getBoundingClientRect().top;
    const puo = !ridotto.matches && alto + 48 <= innerHeight;
    if (puo !== ferma) { ferma = puo; giornata.classList.toggle('ferma', ferma); }
    if (ferma) giornata.style.setProperty('height', `${Math.round(cornice.offsetHeight * 2.4)}px`);
    else giornata.style.removeProperty('height');
  }
  let giornoPrima = '';
  function scorriGiornata() {
    if (!orari || !giornata) return;
    const r = orari.getBoundingClientRect();
    const inizio = 30;
    const fine = r.height - 34;
    let y;
    if (ferma) {
      // fermi sullo schermo: le ore passano con lo scorrere, con una pausa all'inizio e una alla fine
      const g = giornata.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -g.top / Math.max(1, g.height - innerHeight)));
      y = inizio + (fine - inizio) * Math.min(1, Math.max(0, (p - 0.1) / 0.75));
    } else {
      y = Math.min(fine, Math.max(inizio, innerHeight * 0.55 - r.top));
    }
    const avanzamento = (y - inizio) / (fine - inizio);
    const giornoOra = avanzamento.toFixed(4);
    if (giornoOra !== giornoPrima) {
      giornoPrima = giornoOra;
      giornata.style.setProperty('--giorno', giornoOra);
      if (meseSotto) meseSotto.style.setProperty('--caldo', giornoOra); // il mese, sotto, parte con la stessa luce
    }

    // Le righe passate si accendono; l'orologio segna l'ora tra una riga e l'altra
    const scarto = largo.matches ? 37 : 31;
    let minuti = ORE[0] ?? 0;
    let testo = null;
    righe.forEach((li, i) => {
      const tacca = li.offsetTop + scarto;
      const passata = y >= tacca - 1;
      li.classList.toggle('passata', passata);
      if (!passata) return;
      if (ORE[i] == null) { testo = li.dataset.ora; minuti = 9 * 60 + 24 * 60; return; }
      testo = null;
      minuti = ORE[i];
      const prossima = righe[i + 1];
      if (prossima && ORE[i + 1] != null) {
        const f = Math.min(1, Math.max(0, (y - tacca) / (prossima.offsetTop + scarto - tacca)));
        minuti = ORE[i] + (ORE[i + 1] - ORE[i]) * f;
      }
    });
    if (giorno) {
      giorno.style.setProperty('--min-g', (minuti * 6).toFixed(1));
      giorno.style.setProperty('--ore-g', (minuti / 2).toFixed(1));
    }
    if (lettura) lettura.textContent = testo || formatta(minuti);
  }

  function ombreAlSole() {
    alSole.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      // Il sole gira mentre scorri: l'ombra passa da destra a sinistra
      const p = (r.top + r.height / 2) / innerHeight;
      el.style.setProperty('--ox', (14 - p * 28).toFixed(1));
      el.style.setProperty('--oy', '9');
    });
  }

  let scrollInAttesa = false;
  function allaScroll() {
    scrollInAttesa = false;
    const h = ingresso.offsetHeight;
    stato.scorso = Math.min(1, Math.max(0, scrollY / (h * 0.7)));
    anima();
    scorriGiornata();
    ombreAlSole();
  }
  addEventListener('scroll', () => {
    if (!scrollInAttesa) { scrollInAttesa = true; requestAnimationFrame(allaScroll); }
  }, { passive: true });

  /* ---------- Il mouse: la porta si apre un po' quando ti avvicini ---------- */
  addEventListener('pointermove', (e) => {
    if (!mouse.matches || e.pointerType !== 'mouse') return;
    const r = scena.getBoundingClientRect();
    const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    stato.vicino = Math.min(1, Math.max(0, 1 - (d - r.width * 0.3) / 380));
    anima();
  }, { passive: true });

  /* ---------- Il fondo a puntini dell'ingresso ----------
     Dietro alla porta c'è una griglia di puntini. Il mouse ci passa in mezzo: i puntini si scostano, diventano
     verdi e tornano al loro posto, così dietro al cursore resta un solco che si richiude. Un tocco o un clic sul
     fondo fa un'increspatura; timbrando l'uscita, l'aria che entra dalla porta li spazza via. */
  const tela = document.createElement('canvas');
  tela.className = 'sfondo';
  tela.setAttribute('aria-hidden', 'true');
  ingresso.prepend(tela);
  const ctx = tela.getContext('2d');
  const PASSO = 24;     // distanza tra i puntini (px)
  const RAGGIO = 110;   // fin dove arriva la spinta del mouse (px)
  const MOLLA = 0.022;  // quanto tirano i puntini per tornare a posto
  const ATTRITO = 0.93;
  const SCIA = [0, 132, 63]; // il colore dei puntini spostati: il verde del marchio
  const BANDA = 28;     // spessore dell'onda di un'increspatura (px)
  const FOTOGRAMMA = 1000 / 60; // la fisica gira a 60 passi al secondo anche sugli schermi a 120 Hz
  // Sette tinte: dal grigio del fondo al verde, e più grandi man mano che il puntino si sposta
  const TINTE = Array.from({ length: 7 }, (_, b) => {
    const k = b / 6;
    const c = [23, 34, 28].map((v, j) => Math.round(v + (SCIA[j] - v) * k));
    const alfa = 0.18 + k * 0.67;
    // undici livelli di trasparenza per le file che sfumano ai bordi
    return { r: 1.15 + k * 1.25, stili: Array.from({ length: 11 }, (_, lv) => `rgb(${c.join(' ')} / ${(alfa * lv / 10).toFixed(3)})`) };
  });
  let W = 0, H = 0, colonne = 0, file = 0, ox = 0;
  let x0 = new Float32Array(0), y0 = x0, dx = x0, dy = x0, vx = x0, vy = x0;
  let fondoGiro = 0, tempo = 0, inMoto = 0, livelli = [];
  let traccia = []; // dove è passato il mouse dall'ultimo fotogramma (null = è uscito dalla zona)
  // Sotto l'ingresso i puntini continuano nella giornata: lì niente sfumatura (con il movimento ridotto sì)
  const continua = () => !!document.querySelector('.giornata') && !ridotto.matches;
  const onde = [];

  function costruisci() {
    const w = ingresso.clientWidth;
    const h = ingresso.clientHeight;
    if (w === W && h === H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    tela.width = Math.round(w * dpr);
    tela.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = Math.floor(w / PASSO) + 1;
    const f = Math.ceil(h / PASSO);
    const n = c * f;
    // Se cambia solo l'altezza (per esempio quando compare "Torna dentro") i puntini restano dove sono
    const prima = c === colonne ? [dx, dy, vx, vy] : null;
    x0 = new Float32Array(n); y0 = new Float32Array(n);
    dx = new Float32Array(n); dy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n);
    ox = (w - (c - 1) * PASSO) / 2;
    for (let i = 0; i < n; i++) {
      x0[i] = ox + (i % c) * PASSO;
      y0[i] = PASSO / 2 + Math.floor(i / c) * PASSO; // la griglia parte dall'alto: allungando la pagina non salta
    }
    if (prima) [dx, dy, vx, vy].forEach((a, j) => a.set(prima[j].subarray(0, Math.min(n, prima[j].length))));
    W = w; H = h; colonne = c; file = f;
    // Le file in alto sfumano, e in basso solo se la griglia non continua più giù
    // (qui e non con una maschera CSS, che a ogni fotogramma costa molto di più)
    const sfuma = !continua();
    livelli = Array.from({ length: f }, (_, j) => {
      const y = (PASSO / 2 + j * PASSO) / h;
      return Math.round(Math.max(0, Math.min(1, y / 0.1, sfuma ? (1 - y) / 0.26 : 1)) * 10);
    });
    disegna();
  }

  // Ridisegna tutto, oppure solo il riquadro [sinistra, alto, destra, basso] dove qualcosa si è mosso
  function disegna(rq = [0, 0, W, H]) {
    const [a, b, c, d] = rq;
    ctx.save();
    ctx.beginPath();
    ctx.rect(a, b, c - a, d - b);
    ctx.clip();
    ctx.clearRect(a, b, c - a, d - b);
    const gruppi = [];
    const c0 = Math.max(0, Math.floor((a - 3 - ox) / PASSO));
    const c1 = Math.min(colonne - 1, Math.ceil((c + 3 - ox) / PASSO));
    const f0 = Math.max(0, Math.floor((b - 3 - PASSO / 2) / PASSO));
    const f1 = Math.min(file - 1, Math.ceil((d + 3 - PASSO / 2) / PASSO));
    for (let f = f0; f <= f1; f++) {
      const lv = livelli[f];
      if (!lv) continue;
      for (let k = c0; k <= c1; k++) {
        const i = f * colonne + k;
        const s = Math.abs(dx[i]) + Math.abs(dy[i]);
        const t = s < 0.6 ? 0 : Math.min(6, Math.ceil(s / 1.5));
        const r = TINTE[t].r;
        const x = x0[i] + dx[i];
        const y = y0[i] + dy[i];
        const g = gruppi[t * 11 + lv] ??= new Path2D();
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    gruppi.forEach((p, j) => { if (p) { ctx.fillStyle = TINTE[Math.floor(j / 11)].stili[j % 11]; ctx.fill(p); } });
    ctx.restore();
  }

  // Il mouse spinge i puntini vicini: via da sé e un po' nella direzione in cui va
  function spingi(x, y, ux, uy, peso) {
    const c0 = Math.max(0, Math.floor((x - RAGGIO - ox) / PASSO));
    const c1 = Math.min(colonne - 1, Math.ceil((x + RAGGIO - ox) / PASSO));
    const f0 = Math.max(0, Math.floor((y - RAGGIO - PASSO / 2) / PASSO));
    const f1 = Math.min(file - 1, Math.ceil((y + RAGGIO - PASSO / 2) / PASSO));
    for (let f = f0; f <= f1; f++) {
      for (let c = c0; c <= c1; c++) {
        const i = f * colonne + c;
        const px = x0[i] + dx[i] - x;
        const py = y0[i] + dy[i] - y;
        const d = Math.hypot(px, py);
        if (d >= RAGGIO) continue;
        const k = (1 - d / RAGGIO) ** 2 * peso;
        const via = d > 0.5 ? 1 / d : 0;
        vx[i] += (px * via + ux * 0.7) * k;
        vy[i] += (py * via + uy * 0.7) * k;
      }
    }
  }

  // Il riquadro che contiene tutti i puntini in movimento: solo lì serve ridisegnare
  let area = null;
  function segna(x, y) {
    if (!area) { area = [x, y, x, y]; return; }
    if (x < area[0]) area[0] = x; else if (x > area[2]) area[2] = x;
    if (y < area[1]) area[1] = y; else if (y > area[3]) area[3] = y;
  }

  function passoFisica(t) {
    // Le increspature: un anello che si allarga e spinge in fuori i puntini che attraversa
    for (let o = onde.length - 1; o >= 0; o--) {
      const onda = onde[o];
      const r = (t - onda.t) * onda.velocita;
      if (r < 0) continue;
      if (r - BANDA > onda.fine) { onde.splice(o, 1); continue; }
      for (let i = 0; i < x0.length; i++) {
        const px = x0[i] - onda.x;
        const py = y0[i] - onda.y;
        const d = Math.hypot(px, py);
        const scarto = Math.abs(d - r);
        if (scarto >= BANDA || d >= onda.fine || d < 0.5) continue;
        const k = onda.forza * (1 - scarto / BANDA) * (1 - d / onda.fine) / d;
        vx[i] += px * k;
        vy[i] += py * k;
      }
    }
    // Le molle riportano ogni puntino al suo posto
    let moto = 0;
    for (let i = 0; i < dx.length; i++) {
      if (dx[i] === 0 && dy[i] === 0 && vx[i] === 0 && vy[i] === 0) continue;
      segna(x0[i], y0[i]);
      vx[i] = (vx[i] - dx[i] * MOLLA) * ATTRITO;
      vy[i] = (vy[i] - dy[i] * MOLLA) * ATTRITO;
      const q = vx[i] * vx[i] + vy[i] * vy[i];
      if (q > 25) { const m = 5 / Math.sqrt(q); vx[i] *= m; vy[i] *= m; } // mai più di 5 px per passo
      dx[i] += vx[i];
      dy[i] += vy[i];
      segna(x0[i] + dx[i], y0[i] + dy[i]);
      if (Math.abs(dx[i]) + Math.abs(dy[i]) < 0.03 && Math.abs(vx[i]) + Math.abs(vy[i]) < 0.03) {
        dx[i] = dy[i] = vx[i] = vy[i] = 0;
      } else moto++;
    }
    return moto;
  }

  function fotogramma(ora) {
    fondoGiro = 0;
    // La strada fatta dal mouse, a passi di 8 px: piano sposta poco, veloce apre il solco
    let lunghezza = 0, durata = 0;
    for (let j = 1; j < traccia.length; j++) {
      const a = traccia[j - 1], b = traccia[j];
      if (!a || !b) continue;
      lunghezza += Math.hypot(b.x - a.x, b.y - a.y);
      durata += b.t - a.t;
    }
    if (lunghezza > 0.5) {
      const r = tela.getBoundingClientRect();
      const veloce = Math.min(1, lunghezza / Math.max(8, durata) / 1.2) ** 0.7; // 1,2 px/ms = gesto deciso
      for (let j = 1; j < traccia.length; j++) {
        const a = traccia[j - 1], b = traccia[j];
        if (!a || !b) continue;
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        if (l < 0.5) continue;
        const n = Math.ceil(l / 8);
        for (let s = 1; s <= n; s++) {
          spingi(a.x + (b.x - a.x) * s / n - r.left, a.y + (b.y - a.y) * s / n - r.top,
            (b.x - a.x) / l, (b.y - a.y) / l, veloce * (l / n) * 0.045);
        }
      }
      inMoto = Math.max(inMoto, 1);
    }
    traccia = traccia.slice(-1);

    if (!tempo || ora - tempo > 100) tempo = ora - FOTOGRAMMA;
    let passi = 0;
    while (ora - tempo >= FOTOGRAMMA && passi < 4) { tempo += FOTOGRAMMA; inMoto = passoFisica(tempo); passi++; }
    if (area) { disegna([area[0] - 9, area[1] - 9, area[2] + 9, area[3] + 9]); area = null; }
    if (inMoto || onde.length) fondoGiro = requestAnimationFrame(fotogramma);
    else tempo = 0;
  }
  const sveglia = () => { if (!fondoGiro) fondoGiro = requestAnimationFrame(fotogramma); };
  const increspa = (x, y, forza, velocita, fine) => {
    const r = tela.getBoundingClientRect();
    onde.push({ x: x - r.left, y: y - r.top, t: performance.now(), forza, velocita, fine });
    sveglia();
  };

  new ResizeObserver(costruisci).observe(ingresso);
  costruisci();
  if (!ridotto.matches) {
    addEventListener('pointermove', (e) => {
      if (!mouse.matches || e.pointerType !== 'mouse' || stato.fuori) return;
      const r = tela.getBoundingClientRect();
      const lista = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      let vicino = false;
      for (const c of lista.length ? lista : [e]) {
        if (c.clientX > r.left - RAGGIO && c.clientX < r.right + RAGGIO && c.clientY > r.top - RAGGIO && c.clientY < r.bottom + RAGGIO) {
          traccia.push({ x: c.clientX, y: c.clientY, t: c.timeStamp });
          vicino = true;
        } else if (traccia.at(-1)) traccia.push(null);
      }
      if (traccia.length > 200) traccia = traccia.slice(-200);
      if (vicino) sveglia();
    }, { passive: true });
    // Un clic o un tocco sul fondo (non sui pulsanti) fa un'increspatura
    ingresso.addEventListener('click', (e) => {
      if (stato.fuori || e.target.closest('a, button')) return;
      increspa(e.clientX, e.clientY, 1.2, 0.5, 280);
    });
  }
  // Timbrando l'uscita, l'aria che entra dalla porta spazza i puntini (anche quelli dell'anno, se si vedono)
  const soffio = () => {
    if (ridotto.matches) return;
    const v = vano.getBoundingClientRect();
    const x = v.left + v.width * 0.6, y = v.top + v.height * 0.5;
    increspa(x, y, 2.2, 1.1, Math.max(W, H));
    document.dispatchEvent(new CustomEvent('uscio:soffio', { detail: { x, y } }));
  };

  addEventListener('resize', () => { misuraLama(); disegnaPorta(); fermaGiornata(); scorriGiornata(); ombreAlSole(); });

  /* ---------- Timbra l'uscita, e per rientrare si conferma ---------- */
  if (tasto && esito && rientro && torna && conferma && resta && rientra) {
    const timbra = (fuori) => {
      stato.fuori = fuori;
      root.dataset.stato = fuori ? 'fuori' : 'dentro';
      if (fuori) soffio();
      esito.textContent = fuori
        ? 'Uscita timbrata. Il resto della giornata è tuo.'
        : 'Entrata timbrata. Quando puoi uscire, te lo dice Uscio.';
      tasto.hidden = fuori;
      conferma.hidden = true;
      torna.hidden = false;
      (fuori ? torna : tasto).focus({ preventScroll: true });
      anima();
    };
    const chiudiConferma = () => {
      conferma.hidden = true;
      torna.hidden = false;
      torna.focus({ preventScroll: true });
    };

    tasto.hidden = false;
    rientro.hidden = false; // da qui in poi lo mostra il CSS, solo quando sei fuori
    tasto.addEventListener('click', () => timbra(true));
    torna.addEventListener('click', () => {
      torna.hidden = true;
      conferma.hidden = false;
      resta.focus({ preventScroll: true });
    });
    resta.addEventListener('click', chiudiConferma);
    rientra.addEventListener('click', () => timbra(false));
    conferma.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudiConferma(); });
  }

  misuraLama();
  new ResizeObserver(misuraLama).observe(ingresso);
  disegnaPorta();
  fermaGiornata();
  if (document.fonts) document.fonts.ready.then(() => { fermaGiornata(); scorriGiornata(); });
  ridotto.addEventListener('change', () => { fermaGiornata(); scorriGiornata(); });
  scorriGiornata();
  ombreAlSole();
  setTimeout(anima, ridotto.matches ? 0 : 350);
})();
