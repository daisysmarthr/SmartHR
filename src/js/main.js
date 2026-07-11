// Nav toggle, language dropdown, scroll reveals, odometer stats. No dependencies.
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('site-nav');
toggle?.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') === 'true';
  toggle.setAttribute('aria-expanded', String(!open));
  nav.classList.toggle('is-open', !open);
});

// Language dropdown: close on outside click or Escape
const lang = document.querySelector('.lang-switch');
document.addEventListener('click', (e) => { if (lang?.open && !lang.contains(e.target)) lang.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lang?.open) lang.open = false; });

const motionOK = !matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window;

if (motionOK) {
  document.documentElement.classList.add('reveal-ready');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
}

// Odometer: digits roll into place like a slot machine, non-digits stay put.
if (motionOK && document.querySelector('.stat__num')) {
  const build = (el) => {
    const text = el.textContent.trim();
    el.textContent = '';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', text);
    for (const ch of text) {
      if (!/\d/.test(ch)) {
        const s = document.createElement('span');
        s.textContent = ch;
        s.setAttribute('aria-hidden', 'true');
        el.append(s);
        continue;
      }
      const col = document.createElement('span');
      col.className = 'odo';
      col.setAttribute('aria-hidden', 'true');
      const strip = document.createElement('span');
      strip.className = 'odo__strip';
      // two full spins, then land on the target digit
      let digits = '';
      for (let spin = 0; spin < 2; spin++) for (let d = 0; d <= 9; d++) digits += `<span>${d}</span>`;
      for (let d = 0; d <= Number(ch); d++) digits += `<span>${d}</span>`;
      strip.innerHTML = digits;
      strip.style.setProperty('--n', 20 + Number(ch)); /* index of final digit */
      col.append(strip);
      el.append(col);
    }
  };
  const stats = [...document.querySelectorAll('.stat__num')];
  stats.forEach(build);
  const io2 = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) {
      e.target.querySelectorAll('.odo__strip').forEach((s, i) => {
        s.style.transitionDelay = `${i * 90}ms`;
        s.classList.add('is-done');
      });
      io2.unobserve(e.target);
    }
  }, { threshold: 0.4 });
  stats.forEach((s) => io2.observe(s));
}
