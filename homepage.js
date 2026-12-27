(() => {
  const menu = document.querySelector('details.menu');
  if (menu) {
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

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const resetters = [];

  function enableDoodle(element, garden) {
    let drag = null;
    let frame = 0;
    let x = 0, y = 0, vx = 0, vy = 0;

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (drag && element.hasPointerCapture(drag.id)) element.releasePointerCapture(drag.id);
      drag = null;
      x = y = vx = vy = 0;
      element.style.translate = '';
      element.style.cursor = reducedMotion.matches ? '' : 'grab';
      element.style.pointerEvents = reducedMotion.matches ? 'none' : 'auto';
      // Give the browser vertical swipes and pinch gestures, even over a doodle.
      element.style.touchAction = reducedMotion.matches ? '' : 'pan-y pinch-zoom';
    }

    function draw() {
      element.style.translate = `${x}px ${y}px`;
    }

    element.addEventListener('pointerdown', (event) => {
      if (reducedMotion.matches || !event.isPrimary || event.button !== 0 || drag || frame) return;
      const box = element.getBoundingClientRect();
      const area = garden.getBoundingClientRect();
      // Measure the authored CSS position on each grab, including after a reflow.
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp,
        left: Math.min(0, area.left - box.left), right: Math.max(0, area.right - box.right),
        top: Math.min(0, area.top - box.top), bottom: Math.max(0, area.bottom - box.bottom)
      };
      element.setPointerCapture(event.pointerId);
      element.style.cursor = 'grabbing';
    });

    element.addEventListener('pointermove', (event) => {
      if (drag?.id !== event.pointerId) return;
      const nextX = clamp(event.clientX - drag.x, drag.left, drag.right);
      const nextY = clamp(event.clientY - drag.y, drag.top, drag.bottom);
      const dt = Math.max(8, event.timeStamp - drag.time) / 1000;
      vx = clamp((nextX - x) / dt, -750, 750);
      vy = clamp((nextY - y) / dt, -750, 750);
      drag.time = event.timeStamp;
      x = nextX;
      y = nextY;
      draw();
    });

    element.addEventListener('pointerup', (event) => {
      if (drag?.id !== event.pointerId) return;
      const bounds = drag;
      drag = null;
      if (!x && !y) return reset();
      if (event.timeStamp - bounds.time > 80) vx = vy = 0;
      // A flying decoration must never catch a click meant for the content below.
      element.style.pointerEvents = 'none';
      const start = performance.now();
      let previous = start;

      function fly(now) {
        const dt = clamp((now - previous) / 1000, 0, 0.032);
        previous = now;
        if (now - start < 550) {
          vy += 1650 * dt;
          vx *= Math.exp(-1.5 * dt);
        } else {
          // A damped spring brings the drawing back to its original CSS anchor.
          vx -= (155 * x + 21 * vx) * dt;
          vy -= (155 * y + 21 * vy) * dt;
        }
        x += vx * dt;
        y += vy * dt;
        if (x < bounds.left || x > bounds.right) vx *= -0.42;
        if (y < bounds.top || y > bounds.bottom) vy *= -0.42;
        x = clamp(x, bounds.left, bounds.right);
        y = clamp(y, bounds.top, bounds.bottom);
        if (now - start > 550 && Math.hypot(x, y) < 0.3 && Math.hypot(vx, vy) < 4) return reset();
        draw();
        frame = requestAnimationFrame(fly);
      }
      frame = requestAnimationFrame(fly);
    });

    function cancelDrag(event) {
      if (event.pointerId === drag?.id) reset();
    }
    element.addEventListener('pointercancel', cancelDrag);
    element.addEventListener('lostpointercapture', cancelDrag);
    reset();
    return reset;
  }

  function enableSpring(label) {
    const text = label.textContent;
    const letters = [];
    // Keep one accessible name and a single, selectable copy of the text in the DOM.
    const word = document.createElement('span');
    word.setAttribute('role', 'group');
    word.setAttribute('aria-label', text);
    for (const character of text) {
      if (/\s/.test(character)) {
        word.append(character);
        continue;
      }
      const span = document.createElement('span');
      span.textContent = character;
      span.style.display = 'inline-block';
      span.setAttribute('aria-hidden', 'true');
      word.append(span);
      letters.push(span);
    }

    label.addEventListener('pointermove', (event) => {
      if (reducedMotion.matches || event.pointerType === 'touch' || event.buttons) return;
      if (!word.isConnected) label.replaceChildren(word);
      for (const letter of letters) {
        if (letter.getAnimations().length) continue;
        const rect = letter.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - event.clientX;
        const dy = rect.top + rect.height / 2 - event.clientY;
        const distance = Math.hypot(dx, dy);
        if (distance >= 36) continue;
        const force = (1 - distance / 36) * 5;
        const shift = (amount) => `translate(${dx / 36 * amount}px, ${Math.sign(dy || -1) * amount}px)`;
        letter.animate([
          { transform: 'none' },
          { transform: shift(force), offset: 0.22 },
          { transform: shift(-force * 0.25), offset: 0.61 },
          { transform: 'none' }
        ], { duration: 360, easing: 'ease-out' });
      }
    });

    return () => {
      if (!word.isConnected) return;
      letters.forEach((letter) => letter.getAnimations().forEach((animation) => animation.cancel()));
      if (reducedMotion.matches) label.textContent = text;
    };
  }

  if ('PointerEvent' in window && CSS.supports('translate', '1px')) {
    document.querySelectorAll('.garden').forEach((garden) => {
      const resets = Array.from(garden.querySelectorAll('[data-doodle]'), (item) => enableDoodle(item, garden));
      const resetGarden = () => resets.forEach((reset) => reset());
      resetters.push(resetGarden);
      if ('ResizeObserver' in window) new ResizeObserver(resetGarden).observe(garden);
    });
  }
  if (Element.prototype.animate && Element.prototype.getAnimations) {
    document.querySelectorAll('[data-spring]').forEach((label) => {
      if (!label.children.length && !label.closest('a,button,summary')) resetters.push(enableSpring(label));
    });
  }
  const resetMotion = () => resetters.forEach((reset) => reset());
  reducedMotion.addEventListener('change', resetMotion);
  window.addEventListener('resize', resetMotion);
  window.addEventListener('blur', resetMotion);
})();
