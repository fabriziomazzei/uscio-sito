/* Uscio, la fine della pagina.
   - Nei dati: la porta dell'ufficio si apre, tu esci al sole e i puntini (i tuoi dati) restano dentro.
   - Nella strada: arrivando in fondo, le porte di tutti i posti di lavoro si aprono una dopo l'altra.
   Senza JavaScript i disegni sono fermi; con il movimento ridotto sono già nella posizione finale. */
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

  const strada = document.querySelector('.strada');
  if (strada) {
    if (ridotto.matches) strada.classList.add('aperte');
    else quandoSiVede(strada, 0.6, () => strada.classList.add('aperte'));
  }
})();
