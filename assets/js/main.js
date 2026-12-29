/* ══════════════════════════════════════════════════════
   NOBUKHOSI SIBANDA — PORTFOLIO JAVASCRIPT
   ══════════════════════════════════════════════════════ */

'use strict';

/* ── 1. Navbar scroll behaviour ────────────────────── */
(function initNavbar() {
  const navbar   = document.getElementById('navbar');
  const links    = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('section[id]');

  const onScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 40);
    let current = '';
    sections.forEach(sec => {
      if (window.scrollY >= sec.offsetTop - 120) current = sec.id;
    });
    links.forEach(l => {
      l.classList.toggle('active', l.getAttribute('href') === '#' + current);
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();


/* ── 2. Mobile nav toggle ───────────────────────────── */
(function initMobileNav() {
  const toggle   = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  navLinks.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => navLinks.classList.remove('open'));
  });
  toggle.addEventListener('click', () => navLinks.classList.toggle('open'));
})();


/* ── 3. Reveal on scroll ────────────────────────────── */
(function initReveal() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const parent = entry.target.closest('.proj-grid,.certs-grid,.doc-certs-grid,.skills-grid');
      const delay  = parent
        ? Array.from(parent.children).indexOf(entry.target) * 60
        : 0;
      setTimeout(() => entry.target.classList.add('visible'), delay);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
})();


/* ── 4. Back-to-top ────────────────────────────────── */
(function initBackToTop() {
  const btn = document.getElementById('backToTop');
  window.addEventListener('scroll', () => {
    btn.classList.toggle('visible', window.scrollY > 400);
  }, { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
})();


/* ── 5. Certificate expand / collapse ──────────────── */
function toggleCert(trigger) {
  const card    = trigger.closest('.doc-cert-card');
  const isOpen  = card.classList.contains('open');

  // Close all others first
  document.querySelectorAll('.doc-cert-card.open').forEach(c => {
    if (c !== card) c.classList.remove('open');
  });

  card.classList.toggle('open', !isOpen);
  const span = trigger.querySelector('span');
  span.innerHTML = card.classList.contains('open')
    ? '<i class="fas fa-eye-slash"></i>&nbsp; Hide Certificate'
    : '<i class="fas fa-eye"></i>&nbsp; View Certificate';
}


/* ── 6. Opening animation: 3D volatility surface ────── */
(function initVolSurfaceCanvas() {
  const canvas = document.getElementById('canvasQA');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, animId;
  let theta = 0.6;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const NX = 22, NY = 16;

  // Black-Scholes vol surface: parabolic smile + term structure
  function impliedVol(moneyness, maturity) {
    const atm   = 0.18;
    const smile = 0.14 * moneyness * moneyness;
    const skew  = -0.06 * moneyness;
    const term  = 0.05 * Math.exp(-1.8 * maturity);
    return Math.max(0.08, atm + smile + skew + term);
  }

  // Build 3D grid
  // x = moneyness (−1 → +1), z = maturity (0 → 1), y = vol (up)
  const grid = [];
  for (let i = 0; i < NX; i++) {
    grid.push([]);
    for (let j = 0; j < NY; j++) {
      const mx  = (i / (NX - 1)) * 2 - 1;       // −1 to +1
      const mat = j / (NY - 1);                   // 0 to 1
      const vol = impliedVol(mx, mat + 0.05);
      grid[i].push({
        x: mx  * 0.95,
        y: vol * 2.8 - 0.52,
        z: mat * 1.5 - 0.75,
        vol: vol,
      });
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);   // stay sharp on high-resolution screens
    W = canvas.offsetWidth;
    H = canvas.offsetHeight;
    canvas.width  = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(gx, gy, gz) {
    // Rotate around Y
    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    const xr = gx * cosT - gz * sinT;
    const zr = gx * sinT + gz * cosT;
    // Downward tilt
    const tilt = 0.38;
    const yr  = gy * Math.cos(tilt) - zr * Math.sin(tilt);
    const zr2 = gy * Math.sin(tilt) + zr * Math.cos(tilt);
    // Perspective
    const fov = 3.2;
    const s = fov / (fov + zr2 + 2.5);
    return {
      // Sized and centred so the surface stays inside the canvas at every angle
      sx: W * 0.5 + xr * s * Math.min(W * 0.72, H) * 0.95,
      sy: H * 0.5 - (yr * s - 0.28) * Math.min(W * 0.72, H) * 0.95,
      depth: zr2,
      scale: s,
    };
  }

  // Interpolate between two hex colours
  function lerpColor(t) {
    // Low volatility is light blue, high volatility is the accent blue
    t = Math.min(1, Math.max(0, t));
    const r = Math.round(150 + t * (23  - 150));
    const g = Math.round(184 + t * (76  - 184));
    const b = Math.round(228 + t * (153 - 228));
    return { r, g, b };
  }

  function draw() {
    resize();
    ctx.clearRect(0, 0, W, H);
    theta += 0.0032;

    // Collect quads (painter's algorithm — sort back to front)
    const quads = [];
    for (let i = 0; i < NX - 1; i++) {
      for (let j = 0; j < NY - 1; j++) {
        const g00 = grid[i][j];
        const g10 = grid[i + 1][j];
        const g11 = grid[i + 1][j + 1];
        const g01 = grid[i][j + 1];

        const p00 = project(g00.x, g00.y, g00.z);
        const p10 = project(g10.x, g10.y, g10.z);
        const p11 = project(g11.x, g11.y, g11.z);
        const p01 = project(g01.x, g01.y, g01.z);

        const avgVol   = (g00.vol + g10.vol + g11.vol + g01.vol) * 0.25;
        const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
        const t        = (avgVol - 0.08) / 0.26;

        quads.push({ p00, p10, p11, p01, t, depth: avgDepth });
      }
    }

    quads.sort((a, b) => a.depth - b.depth);

    quads.forEach(q => {
      const c = lerpColor(q.t);

      ctx.beginPath();
      ctx.moveTo(q.p00.sx, q.p00.sy);
      ctx.lineTo(q.p10.sx, q.p10.sy);
      ctx.lineTo(q.p11.sx, q.p11.sy);
      ctx.lineTo(q.p01.sx, q.p01.sy);
      ctx.closePath();

      ctx.fillStyle   = `rgba(${c.r},${c.g},${c.b},0.16)`;
      ctx.strokeStyle = `rgba(${c.r},${c.g},${c.b},0.8)`;
      ctx.lineWidth   = 0.7;
      ctx.fill();
      ctx.stroke();
    });

    // Draw vertex dots on top row (high-vol rim for visual interest)
    for (let i = 0; i < NX; i++) {
      const g = grid[i][0];
      const p = project(g.x, g.y, g.z);
      const c = lerpColor(1);
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.scale * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},0.75)`;
      ctx.fill();
    }

    if (!still) animId = requestAnimationFrame(draw);
  }

  window.addEventListener('resize', () => { cancelAnimationFrame(animId); draw(); });
  draw();
})();


/* ── 7. Project tab filtering ───────────────────────── */
(function initProjFilter() {
  const tabs  = document.querySelectorAll('.proj-tab');
  const cards = document.querySelectorAll('.proj-card');

  function setFilter(filter) {
    tabs.forEach(t  => t.classList.toggle('active', t.dataset.tab === filter));
    cards.forEach(c => c.classList.toggle('hidden', filter !== 'all' && c.dataset.cat !== filter));
  }

  tabs.forEach(tab => tab.addEventListener('click', () => setFilter(tab.dataset.tab)));
  setFilter('all');
})();


/* ── 8. Contact form (mailto fallback) ─────────────── */
(function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name    = form.name.value.trim();
    const email   = form.email.value.trim();
    const subject = form.subject.value.trim() || 'Portfolio Enquiry';
    const message = form.message.value.trim();
    const body    = encodeURIComponent(`Hi Nobukhosi,\n\n${message}\n\n— ${name}\n${email}`);
    window.location.href = `mailto:nobbyspearl@gmail.com?subject=${encodeURIComponent(subject)}&body=${body}`;
    const note = document.getElementById('formNote');
    note.textContent = 'Opening your email client...';
    setTimeout(() => { note.textContent = ''; }, 4000);
  });
})();


/* ── 9. Smooth-scroll for anchor links ─────────────── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    }
  });
});
