(() => {
  const menu = document.querySelector('details.menu');
  if (menu) {
    document.addEventListener('focusin', (event) => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener('click', (event) => {
      if (menu.open && (!menu.contains(event.target) || event.target.closest('a[href]'))) {
        menu.open = false;
      }
    });
    document.addEventListener('keydown', (event) => {
      if (!menu.open || event.key !== 'Escape') return;
      menu.open = false;
      menu.querySelector('summary')?.focus({ preventScroll: true });
    });
  }

  const header = document.querySelector('header');
  const links = document.querySelectorAll('.wide a[href^="#"], .menu nav a[href^="#"], header a.talk[href^="#"]');
  const sections = document.querySelectorAll('#home, #apps, #about, #services, #faq, #contact');
  const root = document.documentElement;
  let current;
  let pending = false;

  function updateSection() {
    pending = false;
    const top = Math.max(header.getBoundingClientRect().bottom, parseFloat(getComputedStyle(root).scrollPaddingTop) || 0);
    let hash = '#home';
    for (const section of sections) {
      if (section.getBoundingClientRect().top > top + 1) break;
      hash = '#' + section.id;
    }
    if (window.scrollY > 0 && window.scrollY + root.clientHeight >= root.scrollHeight - 1) {
      // On tall displays the last two anchors can share one scroll position.
      const faq = document.getElementById('faq');
      const faqAtEnd = location.hash === '#faq' && faq.getBoundingClientRect().top >= top - 1;
      hash = faqAtEnd ? '#faq' : '#contact';
    }
    if (current === hash) return;
    current = hash;
    links.forEach((link) => {
      if (link.hash === hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function scheduleUpdate() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(updateSection);
  }

  const apps = document.getElementById('apps');
  const all = apps.querySelector('input[name="platform"][value="all"]');

  function hiddenTarget() {
    if (!location.hash.startsWith('#app-')) return;
    const card = document.getElementById(location.hash.slice(1));
    if (card && apps.contains(card) && !card.getClientRects().length) return card;
  }

  function revealTarget() {
    // History traversal can restore radio values after the initial fragment jump.
    const card = hiddenTarget();
    if (card && all) {
      all.checked = true;
      card.scrollIntoView({ block: 'start' });
    }
    scheduleUpdate();
  }

  apps.addEventListener('change', (event) => {
    // A deliberate filter change wins over a stale product fragment.
    if (event.target.name === 'platform' && hiddenTarget()) {
      history.replaceState(history.state, '', '#apps');
    }
    scheduleUpdate();
  });
  window.addEventListener('hashchange', revealTarget);
  window.addEventListener('pageshow', () => requestAnimationFrame(revealTarget));
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(header);
    observer.observe(document.querySelector('main'));
  }
  updateSection();
})();
