/* Uscio, tutto in un'app (la sezione dopo l'anno).
   - Il fondo a puntini arriva dall'anno. Scorrendo il fondo si scalda nel giallo del fuori e i puntini diventano ambra.
   - Poi il giallo si stringe fino a diventare lo schermo di un telefono e i puntini ci scorrono dentro come in un vortice.
     Lì dentro si accende l'app:
     l'orario di oggi, il prossimo giorno libero, i saldi e il calendario del mese che hai appena visto (da mese.js).
   - Accanto al telefono arrivano poi le frasi chiave, una alla volta: ognuna accende nell'app la parte di cui parla.
   L'app qui è disegnata con l'HTML: è un segnaposto finché non ci sarà una schermata vera.
   Con il movimento ridotto, o senza JavaScript, il telefono è già lì con l'app accesa. */
(() => {
  const sezione = document.querySelector('.tutto');
  const palco = sezione && sezione.querySelector('.tutto-palco');
  const luce = palco && palco.querySelector('.luce');
  const telefono = palco && palco.querySelector('.telefono');
  const schermo = telefono && telefono.querySelector('.schermo');
  if (!palco || !luce || !telefono || !schermo) return;
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)');
  const limita = (v) => Math.min(1, Math.max(0, v));
  const morbido = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  /* ---------- L'app: l'anno di oggi e il mese di chi visita ---------- */
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const maiuscola = (s) => s[0].toUpperCase() + s.slice(1);
  const scrivi = (k, t) => schermo.querySelectorAll(`[data-app="${k}"]`).forEach((el) => { el.textContent = t; });
  const oggi = new Date();
  scrivi('anno', String(oggi.getFullYear()));
  const U = window.UscioMese;
  if (U) {
    scrivi('banca', U.banca);
    scrivi('sw', `${U.SW.length} su 10`);
    const sw = schermo.querySelector('.app-sw');
    if (sw) sw.style.setProperty('--sw', `${U.SW.length * 10}%`);
    scrivi('permessi', `${U.permessi} h`);
    scrivi('mese', `${maiuscola(MESI[U.M])} ${U.Y}`);
    // Il prossimo giorno libero, contando anche il giorno di ferie del mese
    const ferie = (t) => t.getFullYear() === U.Y && t.getMonth() === U.M && t.getDate() === U.PONTE.d;
    const libero = (t) => U.libero(t) || ferie(t);
    const t = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
    if (libero(t)) { while (libero(t)) t.setDate(t.getDate() + 1); } else t.setDate(t.getDate() + 1);
    let giri = 0;
    while (!libero(t) && giri++ < 60) t.setDate(t.getDate() + 1);
    let fila = 0;
    for (const f = new Date(t); libero(f) && fila < 60; f.setDate(f.getDate() + 1)) fila++;
    const tra = Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(oggi.getFullYear(), oggi.getMonth(), oggi.getDate())) / 864e5);
    const data = `${GIORNI[t.getDay()]} ${t.getDate()} ${MESI[t.getMonth()]}`;
    const tipo = ferie(t) ? 'Ferie' : U.festa(t) ? 'Festa' : '';
    scrivi('tra', tra === 1 ? 'Domani' : `Tra ${tra} giorni`);
    scrivi('quando', tipo ? `${tipo}, ${data}` : maiuscola(data));
    scrivi('fila', fila === 1 ? '1 giorno libero' : `${fila} giorni liberi di fila`);
    // Il calendario del mese, con gli stessi colori della sezione del mese
    const scatola = schermo.querySelector('.app-mese');
    if (scatola) {
      const cella = (testo, classe) => {
        const i = document.createElement('i');
        if (classe) i.className = classe;
        i.textContent = testo;
        return i;
      };
      const primo = (new Date(U.Y, U.M, 1).getDay() + 6) % 7;
      for (let k = 0; k < primo; k++) scatola.append(cella('', 'vuoto'));
      U.G.forEach((g) => {
        let c = g.festa ? 'festa' : g.fine ? 'fine' : '';
        if (U.SW.includes(g.d)) c = 'sw';
        else if (g.d === U.PERMESSO) c = 'p';
        else if (g.d === U.PONTE.d) c = 'f';
        if (g.d === U.OGGI) c = 'oggi';
        scatola.append(cella(String(g.d), c));
      });
    }
  }

  /* ---------- La luce che entra e si stringe nel telefono ---------- */
  if (ridotto.matches || !('IntersectionObserver' in window)) return;
  sezione.classList.add('vivo');
  let R = null, giro = 0, vicino = false;
  // Dove sta lo schermo del telefono dentro il palco (il palco è fermo, il telefono non si sposta)
  function misura() {
    const p = palco.getBoundingClientRect(), s = schermo.getBoundingClientRect();
    R = {
      t: s.top - p.top, r: p.right - s.right, b: p.bottom - s.bottom, l: s.left - p.left, w: p.width, h: p.height,
      raggio: parseFloat(getComputedStyle(schermo).borderTopLeftRadius) || 0,
    };
  }
  /* ---------- I puntini: arrivano dall'anno, si scaldano e scorrono nel telefono ---------- */
  const ingresso = document.querySelector('.ingresso');
  const PASSO = 24, GRIGIO = [23, 34, 28], AMBRA = [232, 150, 12];
  const tela = document.createElement('canvas');
  tela.className = 'tutto-tela';
  tela.setAttribute('aria-hidden', 'true');
  palco.prepend(tela);
  const ctx = tela.getContext('2d');
  let D = null, firmaPrima = '';
  // La griglia continua quella dell'anno (stesse colonne, file al passo). Ogni puntino ha il suo posto
  // dentro lo schermo (lo stesso, rimpicciolito) e parte tanto più tardi quanto più è lontano dal telefono
  function griglia() {
    const W = palco.clientWidth, H = palco.clientHeight;
    if (!W || !H || !ingresso) return;
    const distanza = Math.round(sezione.getBoundingClientRect().top - ingresso.getBoundingClientRect().top);
    const chiave = [W, H, distanza, R.t, R.r, R.b, R.l].map(Math.round).join();
    if (D && D.chiave === chiave) return;
    const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(4.5e6 / (W * H))));
    tela.width = Math.round(W * dpr);
    tela.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colonne = Math.floor(W / PASSO) + 1, ox = (W - (colonne - 1) * PASSO) / 2;
    const fase = (((PASSO / 2 - distanza) % PASSO) + PASSO) % PASSO;
    const n = colonne * (Math.ceil((H - fase) / PASSO) + 1);
    const sw = W - R.l - R.r, sh = H - R.t - R.b, cx = R.l + sw / 2, cy = R.t + sh / 2;
    D = { chiave, W, H, n, x: new Float32Array(n), y: new Float32Array(n), tx: new Float32Array(n), ty: new Float32Array(n), d: new Float32Array(n) };
    let lontano = 1;
    for (let i = 0; i < n; i++) {
      const x = ox + (i % colonne) * PASSO, y = fase + Math.floor(i / colonne) * PASSO;
      D.x[i] = x; D.y[i] = y;
      D.tx[i] = R.l + (x / W) * sw; D.ty[i] = R.t + (y / H) * sh;
      D.d[i] = Math.hypot(x - cx, y - cy);
      lontano = Math.max(lontano, D.d[i]);
    }
    for (let i = 0; i < n; i++) D.d[i] /= lontano;
    firmaPrima = '';
  }
  // w: quanto si è scaldato il fondo; q: quanto sono andati avanti verso il telefono
  function puntini(w, q) {
    griglia();
    if (!D) return;
    const firma = `${w.toFixed(3)}|${q.toFixed(4)}`;
    if (firma === firmaPrima) return;
    firmaPrima = firma;
    ctx.clearRect(0, 0, D.W, D.H);
    if (q >= 1) return; // sono tutti dentro lo schermo
    const c = GRIGIO.map((v, j) => Math.round(v + (AMBRA[j] - v) * w));
    const fermi = new Path2D(), inViaggio = new Path2D(), r0 = 1.15 + 0.45 * w;
    for (let i = 0; i < D.n; i++) {
      const t = morbido(limita((q - 0.5 * D.d[i]) / 0.5));
      if (t >= 1) continue; // arrivato: ora sta sotto lo schermo
      let x = D.x[i], y = D.y[i], r = r0, via = fermi;
      if (t > 0) {
        // la strada curva tutta nello stesso verso: un vortice che finisce nel telefono
        const vx = D.tx[i] - x, vy = D.ty[i] - y, arco = Math.sin(Math.PI * t), curva = arco * 0.22;
        x += vx * t - vy * curva;
        y += vy * t + vx * curva;
        r *= 1 + 1.1 * arco - 0.5 * t;
        via = inViaggio;
      }
      via.moveTo(x + r, y);
      via.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = `rgb(${c[0]} ${c[1]} ${c[2]} / ${(0.18 + 0.42 * w).toFixed(2)})`;
    ctx.fill(fermi);
    ctx.fillStyle = `rgb(${AMBRA[0]} ${AMBRA[1]} ${AMBRA[2]} / .85)`;
    ctx.fill(inViaggio);
  }

  // Le tappe, sullo scroll a palco fermo (p da 0 a 1): il fondo si scalda, poi la luce e i puntini
  // scorrono nello schermo del telefono, poi compaiono il telefono, l'app e il testo (fino a P0);
  // dopo arrivano le frasi, una ogni PASSO_F, e verso la fine l'app torna tutta accesa
  const tratto = (p, da, a) => limita((p - da) / (a - da));
  const app = schermo.querySelector('.app');
  const frasi = [...palco.querySelectorAll('.frasi li')];
  const P0 = 0.55, FRASI_DA = 0.58, PASSO_F = 0.065, TUTTA = 0.97;
  let statoFrasi = '';
  function leFrasi(p) {
    const k = p < FRASI_DA ? -1 : Math.min(frasi.length - 1, Math.floor((p - FRASI_DA) / PASSO_F));
    const mira = k >= 0 && p < TUTTA ? frasi[k].dataset.parte : '';
    const stato = `${k}|${mira}`;
    if (stato === statoFrasi) return;
    statoFrasi = stato;
    frasi.forEach((li, i) => { li.classList.toggle('su', i <= k); li.classList.toggle('ora', i === k); });
    palco.classList.toggle('frasi-su', k >= 0);
    if (app) {
      app.classList.toggle('mira', !!mira);
      app.querySelectorAll('[data-parte]').forEach((el) => el.classList.toggle('acceso', el.dataset.parte === mira));
    }
  }
  function aggiorna() {
    giro = 0;
    if (!R) misura();
    const r = sezione.getBoundingClientRect();
    const corsa = r.height - palco.offsetHeight;
    const pt = corsa > 0 ? limita(-r.top / corsa) : 0;
    leFrasi(pt);
    const p = limita(pt / P0);
    const w = morbido(tratto(p, 0, 0.18)), q = tratto(p, 0.2, 0.66), c = morbido(q);
    const su = R.t * c, dx = R.r * c, giu = R.b * c, sx = R.l * c;
    // gli angoli si arrotondano presto, in proporzione: la luce prende subito la forma di uno schermo
    const raggio = (R.raggio / Math.max(1, R.w - R.l - R.r)) * Math.min(R.w - sx - dx, R.h - su - giu) * Math.min(1, c * 3);
    luce.style.setProperty('opacity', w.toFixed(3));
    luce.style.setProperty('clip-path', `inset(${su.toFixed(1)}px ${dx.toFixed(1)}px ${giu.toFixed(1)}px ${sx.toFixed(1)}px round ${raggio.toFixed(1)}px)`);
    palco.classList.toggle('pieno', w >= 0.999);
    palco.style.setProperty('--f', tratto(p, 0.66, 0.76).toFixed(3));  // attorno alla luce compare il telefono
    palco.style.setProperty('--u', tratto(p, 0.74, 0.86).toFixed(3));  // e dentro si accende l'app
    palco.style.setProperty('--testo-su', tratto(p, 0.8, 0.94).toFixed(3));
    puntini(w, q);
  }
  const richiedi = () => { if (!giro && vicino) giro = requestAnimationFrame(aggiorna); };
  new IntersectionObserver(([v]) => { vicino = v.isIntersecting; richiedi(); }, { rootMargin: '200px 0px' }).observe(sezione);
  addEventListener('scroll', richiedi, { passive: true });
  new ResizeObserver(() => { R = null; richiedi(); }).observe(palco);
  if (document.fonts) document.fonts.ready.then(() => { R = null; richiedi(); });
  aggiorna();
})();
