/* Uscio, la fine della pagina.
   - Nei dati: la porta dell'ufficio si apre, tu esci al sole e i puntini (i tuoi dati) restano dentro.
   - Nel finale: un campo di porticine, le porte di tutti i posti di lavoro, si apre a onda mentre scorri
     e la frase cambia posto (un ufficio, una fabbrica, un ospedale...). Alla fine, in mezzo alle porte aperte, il testo.
   Senza JavaScript i disegni sono fermi; con il movimento ridotto sono già nella posizione finale
   e il finale resta il testo con una fila di porte aperte. */
(() => {
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)');
  const quandoSiVede = (el, soglia, fai) => {
    if (!('IntersectionObserver' in window)) { fai(); return; }
    new IntersectionObserver((voci, oss) => {
      if (!voci.some((v) => v.isIntersecting)) return;
      oss.disconnect();
      fai();
    }, { threshold: soglia }).observe(el);
  };

  const scena = document.querySelector('.scena-dati');
  const anta = scena && scena.querySelector('.dati-anta');
  const maniglia = scena && scena.querySelector('.dati-maniglia');
  if (scena && anta && maniglia) {
    // La porta è incernierata a sinistra del vano e si apre verso di te: il lato libero si avvicina e sembra più alto
    const porta = (gradi) => {
      const a = gradi * Math.PI / 180, x = 112 + 110 * Math.cos(a), sp = 12 * Math.sin(a);
      anta.setAttribute('d', `M112 128L${x.toFixed(1)} ${(128 - sp).toFixed(1)}V${(338 + sp).toFixed(1)}L112 338Z`);
      maniglia.setAttribute('cx', (112 + 99 * Math.cos(a)).toFixed(1));
    };
    const APERTA = 112;
    if (ridotto.matches) {
      porta(APERTA);
      scena.classList.add('vista');
    } else {
      porta(0);
      scena.classList.add('attesa');
      quandoSiVede(scena, 0.45, () => {
        scena.classList.remove('attesa');
        scena.classList.add('vista');
        const t0 = performance.now();
        const passo = (ora) => {
          const t = Math.min(1, (ora - t0) / 1000);
          porta(APERTA * (1 - (1 - t) ** 3));
          if (t < 1) requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
      });
    }
  }

  /* ---------- Il finale: le porte di tutti i posti di lavoro ---------- */
  const chi = document.querySelector('.chiusura');
  const palco = chi && chi.querySelector('.chi-palco');
  const giro = palco && palco.querySelector('.chi-giro');
  const testo = palco && palco.querySelector('.chi-testo');
  if (!palco || !giro || !testo || ridotto.matches || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
  chi.classList.add('vivo');
  const posti = [...giro.querySelectorAll('.chi-posti span')];
  const tela = document.createElement('canvas');
  tela.className = 'porte-tela';
  tela.setAttribute('aria-hidden', 'true');
  palco.prepend(tela);
  const ctx = tela.getContext('2d');
  const limita = (v) => Math.min(1, Math.max(0, v));
  const morbido = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const mescola = (a, b, t) => [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * t));
  const caso = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
  const GRIGIO = [217, 225, 220], SCURO = [11, 59, 34], LAMA = [255, 201, 77];
  // Le tappe sullo scroll a palco fermo (p da 0 a 1): i posti si danno il cambio fino a FINE, poi arriva il testo
  const DA = 0.03, OGNI = 0.125, FINE = 0.8, APRE = 0.1;

  let Q = null;
  function prepara() {
    const W = palco.clientWidth, H = palco.clientHeight;
    if (!W || !H) return;
    const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(4.5e6 / (W * H))));
    tela.width = Math.round(W * dpr);
    tela.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // le porte su file sfalsate, come i mattoni: più porte che motivo
    const P = W >= 960 ? 60 : 44, col = Math.floor(W / P) + 2, righe = Math.floor(H / P) + 1;
    const ox = (W - (col - 1) * P) / 2, oy = (H - (righe - 1) * P) / 2, n = col * righe;
    // dove stanno i due testi: lì le porte lasciano una radura bianca
    const pr = palco.getBoundingClientRect(), m = 26;
    const scatola = (el) => { const r = el.getBoundingClientRect(); return [r.left - pr.left - m, r.top - pr.top - m, r.right - pr.left + m, r.bottom - pr.top + m]; };
    Q = { W, H, n, w: P * 0.33, h: P * 0.59, x: new Float32Array(n), y: new Float32Array(n), t: new Float32Array(n), giro: scatola(giro), testo: scatola(testo) };
    const lontano = Math.hypot(W / 2, H / 2);
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / col), x = ox + (i % col) * P - (r % 2 ? P / 2 : 0), y = oy + r * P;
      Q.x[i] = x; Q.y[i] = y;
      // l'onda parte dal centro e va verso i bordi, con un po' di disordine: le porte non si aprono tutte insieme
      Q.t[i] = DA + (FINE - DA - APRE) * (0.78 * Math.hypot(x - W / 2, y - H / 2) / lontano + 0.22 * caso(i));
    }
    firmaPrima = '';
  }

  let firmaPrima = '', statoPrima = '';
  function disegna(p) {
    const firma = (Math.round(p * 1200)).toString();
    if (firma === firmaPrima) return;
    firmaPrima = firma;
    const { W, H, n } = Q;
    ctx.clearRect(0, 0, W, H);
    // la radura (un rettangolo dagli angoli tondi) passa dalla frase al testo finale;
    // vicino al bordo le porte rimpiccioliscono invece di sbiadire
    const f = morbido(limita((p - FINE) / 0.06));
    const R = Q.giro.map((v, j) => v + (Q.testo[j] - v) * f);
    const cx = (R[0] + R[2]) / 2, cy = (R[1] + R[3]) / 2, rx = (R[2] - R[0]) / 2, ry = (R[3] - R[1]) / 2;
    // entrando le porte sono ancora i puntini della pagina, e crescono nei primi passi
    const cresce = 0.2 + 0.8 * morbido(limita(p / 0.06));
    for (let i = 0; i < n; i++) {
      const x = Q.x[i], y = Q.y[i];
      const ex = Math.abs(x - cx) / rx, ey = Math.abs(y - cy) / ry;
      const k = morbido(limita((Math.sqrt(Math.sqrt(ex ** 4 + ey ** 4)) - 1) / 0.32));
      if (k <= 0.3) continue;
      const o = morbido(limita((p - Q.t[i]) / APRE));
      const w = Q.w * k * cresce, h = Q.h * k * cresce;
      const x0 = x - w / 2, y0 = y - h / 2, r = w * 0.14;
      // il vano acceso, con gli angoli in alto arrotondati come nel logo: si vede man mano che l'anta si apre
      if (o > 0.01) {
        ctx.fillStyle = `rgb(${LAMA[0]} ${LAMA[1]} ${LAMA[2]} / ${o.toFixed(2)})`;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x0, y0, w, h, [r, r, 0, 0]) : ctx.rect(x0, y0, w, h);
        ctx.fill();
      }
      // l'anta, incernierata a sinistra come nel logo: si apre verso fuori, il lato libero si allontana e sembra più corto
      const xl = x0 + w * (1 - 0.375 * o), sp = h * 0.086 * o;
      const c = mescola(GRIGIO, SCURO, o);
      ctx.fillStyle = `rgb(${c[0]} ${c[1]} ${c[2]} / 1)`;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - h * 0.012);
      ctx.lineTo(xl, y0 + sp);
      ctx.lineTo(xl, y0 + h - sp);
      ctx.lineTo(x0, y0 + h);
      ctx.closePath();
      ctx.fill();
      // la maniglia, quando la porta è aperta
      if (o > 0.5) {
        ctx.fillStyle = `rgb(${LAMA[0]} ${LAMA[1]} ${LAMA[2]} / ${((o - 0.5) * 2).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x0 + w * 0.475, y0 + h * 0.52, Math.max(1, w * 0.088), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function aggiorna() {
    giroRaf = 0;
    if (!Q) prepara();
    if (!Q) return;
    const r = chi.getBoundingClientRect();
    const corsa = r.height - palco.offsetHeight;
    const p = corsa > 0 ? limita(-r.top / corsa) : 0;
    const k = Math.min(posti.length - 1, Math.max(0, Math.floor((p - DA) / OGNI)));
    const finito = p >= FINE;
    const stato = `${k}|${finito}`;
    if (stato !== statoPrima) {
      statoPrima = stato;
      posti.forEach((el, i) => { el.classList.toggle('ora', i === k); el.classList.toggle('via', i < k); });
      palco.classList.toggle('finito', finito);
    }
    disegna(p);
  }
  let giroRaf = 0, vicino = false;
  const richiedi = () => { if (!giroRaf && vicino) giroRaf = requestAnimationFrame(aggiorna); };
  new IntersectionObserver(([v]) => { vicino = v.isIntersecting; richiedi(); }, { rootMargin: '200px 0px' }).observe(chi);
  addEventListener('scroll', richiedi, { passive: true });
  new ResizeObserver(() => { Q = null; richiedi(); }).observe(palco);
  if (document.fonts) document.fonts.ready.then(() => { Q = null; richiedi(); });
})();
