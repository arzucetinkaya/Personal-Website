// ===== Mobile nav toggle =====
// Reused on every page that includes the shared header markup.
function initNavToggle() {
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('nav-toggle');
  if (!header || !toggle) return;

  toggle.addEventListener('click', () => {
    const isOpen = header.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  document.querySelectorAll('.nav-link a').forEach((link) => {
    link.addEventListener('click', () => {
      header.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// ===== Project list dropdown (side menu) =====
function initProjectDropdown() {
  const toggle = document.querySelector('.nav-sub-toggle');
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    const isExpanded = toggle.closest('.nav-link').classList.toggle('is-expanded');
    toggle.setAttribute('aria-expanded', String(isExpanded));
  });
}

// ===== Background grid, revealed around the cursor =====
function initGrid() {
  // portfolio.html shares this script but has its own look
  if (!document.getElementById('site-header')) return;
  // The welcome screen adds a trail and click ripples
  const intro = document.querySelector('.intro');

  const canvas = document.createElement('canvas');
  canvas.className = 'cursor-grid';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  document.body.append(canvas);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CELL = 64;
  const cells = new Map(); // "column,row" -> brightness from 0 to 1
  const pointer = { x: -9999, y: -9999 };
  let ripples = [];
  let width = 0;
  let height = 0;
  let frame = null;

  function resize() {
    // Measure the canvas itself: window.innerWidth includes the scrollbar,
    // which would stretch the drawing out of line with the page grid
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    schedule();
  }

  function light(column, row, amount) {
    const key = `${column},${row}`;
    cells.set(key, Math.max(cells.get(key) || 0, amount));
  }

  function draw(time) {
    frame = null;
    ctx.clearRect(0, 0, width, height);
    const scroll = window.scrollY;

    // Click ripples: a ring of cells travelling outwards
    ripples = ripples.filter((ripple) => {
      const reach = (time - ripple.start) / 55;
      if (reach > 14) return false;
      const span = Math.ceil(reach) + 1;
      for (let dc = -span; dc <= span; dc += 1) {
        for (let dr = -span; dr <= span; dr += 1) {
          if (Math.abs(Math.hypot(dc, dr) - reach) < 0.55) {
            light(ripple.column + dc, ripple.row + dr, 0.9 * (1 - reach / 14));
          }
        }
      }
      return true;
    });

    // Grid lines around the cursor
    if (pointer.x > -9999) {
      const lines = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 230);
      lines.addColorStop(0, 'rgba(255, 255, 255, 0.09)');
      lines.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = lines;
      for (let x = Math.floor((pointer.x - 230) / CELL) * CELL; x <= pointer.x + 230; x += CELL) {
        ctx.fillRect(x, pointer.y - 230, 1, 460);
      }
      const firstRow = Math.floor((pointer.y + scroll - 230) / CELL) * CELL;
      for (let y = firstRow; y <= pointer.y + scroll + 230; y += CELL) {
        ctx.fillRect(pointer.x - 230, y - scroll, 460, 1);
      }
    }

    // Lit cells fade away, leaving a trail
    cells.forEach((amount, key) => {
      const [column, row] = key.split(',').map(Number);
      const x = column * CELL;
      const y = row * CELL - scroll;
      ctx.fillStyle = `rgba(226, 83, 43, ${amount * 0.08})`;
      ctx.fillRect(x + 1, y + 1, CELL - 1, CELL - 1);
      // the outline sits exactly on the grid lines around the square
      ctx.strokeStyle = `rgba(226, 83, 43, ${amount * 0.22})`;
      ctx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);

      const next = amount * 0.9;
      if (next < 0.02) cells.delete(key);
      else cells.set(key, next);
    });

    if (cells.size || ripples.length) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  // Is the welcome screen still the thing being looked at?
  const onWelcome = () => Boolean(intro) && window.scrollY < intro.offsetHeight * 0.8;

  function forget() {
    pointer.x = -9999;
    pointer.y = -9999;
    schedule();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', schedule, { passive: true });

  window.addEventListener('pointermove', (event) => {
    if (event.target.closest?.('header')) {
      forget();
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!still && onWelcome()) {
      light(Math.floor(pointer.x / CELL), Math.floor((pointer.y + window.scrollY) / CELL), 0.8);
    }
    schedule();
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', forget);
  window.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') forget(); });

  if (!still) {
    window.addEventListener('pointerdown', (event) => {
      if (!onWelcome() || event.target.closest?.('a, button, header')) return;
      ripples.push({
        column: Math.floor(event.clientX / CELL),
        row: Math.floor((event.clientY + window.scrollY) / CELL),
        start: performance.now(),
      });
      schedule();
    });
  }

  resize();
}

// ===== Welcome intro interactions (homepage) =====
function initIntro() {
  const intro = document.querySelector('.intro');
  if (!intro) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Split text into one span per letter; words stay unbreakable and
  // screen readers still get the original phrase.
  function splitLetters(el) {
    const text = el.textContent;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    const letters = [];

    text.split(' ').forEach((word, i) => {
      if (i) visual.append(' ');
      const wordEl = document.createElement('span');
      wordEl.className = 'intro__word';
      Array.from(word).forEach((char) => {
        const letter = document.createElement('span');
        letter.className = 'intro__letter';
        letter.textContent = char;
        letters.push(letter);
        wordEl.append(letter);
      });
      visual.append(wordEl);
    });

    const readable = document.createElement('span');
    readable.className = 'visually-hidden';
    readable.textContent = text;
    el.replaceChildren(readable, visual);
    return letters;
  }

  // "The Last Letters": the letters scatter, then find their way back
  const game = intro.querySelector('.intro__line em');
  if (game) {
    const letters = splitLetters(game);
    let timer = null;
    const spread = (max) => `${((Math.random() * 2 - 1) * max).toFixed(1)}`;

    game.addEventListener('pointerenter', () => {
      if (timer) return;
      letters.forEach((letter) => {
        letter.style.transform = `translate(${spread(14)}px, ${spread(22)}px) rotate(${spread(40)}deg)`;
        letter.style.color = 'var(--color-accent)';
      });
      timer = setTimeout(() => {
        letters.forEach((letter, i) => {
          letter.style.transitionDelay = `${i * 35}ms`;
          letter.style.transform = '';
          letter.style.color = '';
        });
        timer = setTimeout(() => {
          letters.forEach((letter) => { letter.style.transitionDelay = ''; });
          timer = null;
        }, letters.length * 35 + 400);
      }, 450);
    });
  }

  // "View projects" glides down to the list
  const cta = intro.querySelector('.intro__cta');
  if (cta) {
    cta.addEventListener('click', (event) => {
      event.preventDefault();
      history.pushState(null, '', cta.hash);
      document.querySelector(cta.hash).scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Everything below follows a mouse or trackpad
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const title = intro.querySelector('.intro__title');
  const titleLetters = title ? splitLetters(title) : [];

  let x = 0;
  let y = 0;
  let frame = null;
  let inside = false;

  function render() {
    frame = null;
    // Letters near the cursor lift and warm to the accent colour
    titleLetters.forEach((letter) => {
      const box = letter.parentElement.getBoundingClientRect();
      const centerX = box.left + letter.offsetLeft - letter.parentElement.offsetLeft + letter.offsetWidth / 2;
      const distance = Math.hypot(x - centerX, y - (box.top + box.height / 2));
      const strength = inside ? Math.max(0, 1 - distance / 180) : 0;
      letter.style.setProperty('--near', strength.toFixed(3));
    });

    // "View projects" leans towards the cursor when it gets close
    if (cta) {
      const box = cta.getBoundingClientRect();
      const shiftX = parseFloat(cta.dataset.shiftX || '0');
      const shiftY = parseFloat(cta.dataset.shiftY || '0');
      const dx = x - (box.left - shiftX + box.width / 2);
      const dy = y - (box.top - shiftY + box.height / 2);
      const pull = inside && Math.hypot(dx, dy) < 160 ? 0.25 : 0;
      cta.dataset.shiftX = String(dx * pull);
      cta.dataset.shiftY = String(dy * pull);
      cta.style.translate = `${dx * pull}px ${dy * pull}px`;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  intro.addEventListener('pointermove', (event) => {
    x = event.clientX;
    y = event.clientY;
    inside = true;
    schedule();
  });

  function reset() {
    inside = false;
    schedule();
  }

  intro.addEventListener('pointerleave', reset);
  window.addEventListener('scroll', () => { if (inside) reset(); }, { passive: true });
}

// ===== Project filter tabs (homepage) =====
function initProjectFilter() {
  const tabsContainer = document.getElementById('project-tabs');
  const covers = document.getElementById('project-covers');
  if (!tabsContainer || !covers) return;

  const tabs = Array.from(tabsContainer.querySelectorAll('.tab'));
  const cards = Array.from(covers.querySelectorAll('.project-card[data-category]'));

  tabsContainer.addEventListener('click', (event) => {
    const tab = event.target.closest('.tab');
    if (!tab) return;

    tabs.forEach((t) => t.classList.toggle('is-active', t === tab));

    const filter = tab.dataset.filter;
    cards.forEach((card) => {
      const categories = card.dataset.category.split(' ');
      const matches = filter === 'all' || categories.includes(filter);
      card.style.display = matches ? '' : 'none';
    });
  });
}

// ===== Footer year =====
function initFooterYear() {
  const el = document.getElementById('footer-year');
  if (el) el.textContent = new Date().getFullYear();
}

// ===== Draggable, looping photo card stack (About page) =====
function initPhotoStack() {
  const stack = document.getElementById('photo-stack');
  if (!stack) return;

  const cards = Array.from(stack.querySelectorAll('.photo-card'));
  if (!cards.length) return;

  let order = cards.slice();
  let dragging = false;
  let swiping = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let deltaY = 0;

  const DRAG_THRESHOLD = 90;

  // Each card keeps its own fixed tilt for its whole lifetime (a messy pile
  // of physical photos, not a "slot" that reassigns a new angle whenever a
  // card moves up). Only position/scale/opacity change with stack depth.
  const CARD_ROTATIONS = [-4, 6, -7, 5, -6];
  cards.forEach((card, i) => {
    card.dataset.baseRotate = String(CARD_ROTATIONS[i % CARD_ROTATIONS.length]);
  });

  const POSITION_BY_DEPTH = [
    { tx: 0, ty: 0 },
    { tx: 16, ty: 8 },
    { tx: -14, ty: 16 },
  ];
  const HIDDEN_POSITION = { tx: 0, ty: 22 };

  function positionForDepth(depth) {
    return POSITION_BY_DEPTH[depth] || HIDDEN_POSITION;
  }

  function layout(animate) {
    order.forEach((card, i) => {
      const depth = Math.min(i, POSITION_BY_DEPTH.length);
      const { tx, ty } = positionForDepth(depth);
      const rotate = card.dataset.baseRotate;
      const scale = 1 - Math.min(depth, 3) * 0.04;
      const opacity = depth < POSITION_BY_DEPTH.length ? 1 : 0;
      card.style.zIndex = String(order.length - i);
      card.style.pointerEvents = i === 0 ? 'auto' : 'none';
      card.style.transition = animate ? '' : 'none';
      card.style.transform = `translate(${tx}px, ${ty}px) rotate(${rotate}deg) scale(${scale})`;
      card.style.opacity = String(opacity);
    });
  }

  function completeSwipe(direction, exitY) {
    if (swiping || order.length < 2) return;
    swiping = true;

    const top = order[0];
    const flyX = direction * (stack.clientWidth + 200);
    const flyY = exitY !== undefined ? exitY : deltaY;

    top.classList.remove('is-dragging');
    // Force the browser to commit the current (pre-transition) transform
    // before changing it, so the fly-out transition reliably triggers
    // instead of being coalesced with the drag's own style changes.
    void top.offsetWidth;
    top.style.transition = 'transform 0.4s ease, opacity 0.4s ease';
    top.style.transform = `translate(${flyX}px, ${flyY}px) rotate(${direction * 24}deg)`;
    top.style.opacity = '0';

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(fallbackTimer);
      top.removeEventListener('transitionend', handleEnd);
      order.push(order.shift());
      layout(true);
      swiping = false;
    };
    const handleEnd = (event) => {
      if (event.target !== top || event.propertyName !== 'transform') return;
      finish();
    };
    top.addEventListener('transitionend', handleEnd);
    // Safety net: guarantee the stack never gets stuck even if transitionend
    // is missed (e.g. the tab was backgrounded mid-animation).
    const fallbackTimer = setTimeout(finish, 550);
  }

  function onPointerDown(event) {
    const top = order[0];
    if (dragging || swiping || event.currentTarget !== top) return;
    dragging = true;
    pointerId = event.pointerId;
    try {
      top.setPointerCapture(pointerId);
    } catch (err) {
      /* pointer capture unsupported, drag still works via document-level move/up */
    }
    startX = event.clientX;
    startY = event.clientY;
    deltaX = 0;
    deltaY = 0;
    top.classList.add('is-dragging');
  }

  function onPointerMove(event) {
    if (!dragging || event.pointerId !== pointerId) return;
    const top = order[0];
    deltaX = event.clientX - startX;
    deltaY = event.clientY - startY;
    const baseRotate = Number(top.dataset.baseRotate) || 0;
    const rotate = baseRotate + deltaX / 18;
    top.style.transform = `translate(${deltaX}px, ${deltaY}px) rotate(${rotate}deg)`;
  }

  function endDrag(event) {
    if (!dragging || event.pointerId !== pointerId) return;
    dragging = false;
    const top = order[0];
    try {
      top.releasePointerCapture(pointerId);
    } catch (err) {
      /* no-op */
    }
    pointerId = null;

    if (Math.abs(deltaX) > DRAG_THRESHOLD) {
      completeSwipe(deltaX > 0 ? 1 : -1, deltaY);
    } else {
      top.classList.remove('is-dragging');
      // Same forced-commit trick as completeSwipe, so the snap-back always animates.
      void top.offsetWidth;
      layout(true);
    }
  }

  cards.forEach((card) => {
    card.addEventListener('pointerdown', onPointerDown);
  });
  stack.addEventListener('pointermove', onPointerMove);
  stack.addEventListener('pointerup', endDrag);
  stack.addEventListener('pointercancel', endDrag);

  stack.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      completeSwipe(1, 0);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      completeSwipe(-1, 0);
    }
  });

  layout(false);
}

// ===== Back to top button (every page) =====
function initBackToTop() {
  const button = document.getElementById('back-to-top');
  const footer = document.getElementById('site-footer');
  if (!button) return;

  const SHOW_AFTER = 400;

  function currentGap() {
    return window.innerWidth <= 640 ? 16 : 24;
  }

  function update() {
    button.classList.toggle('is-visible', window.scrollY > SHOW_AFTER);

    if (!footer) return;
    const gap = currentGap();
    const buttonHeight = button.offsetHeight;
    const footerTop = footer.getBoundingClientRect().top;
    const fixedBottomEdge = window.innerHeight - gap;

    if (footerTop <= fixedBottomEdge) {
      // The fixed button would start covering the footer: dock it just
      // above the footer instead, so it scrolls away with the page.
      const dockedTop = footerTop + window.scrollY - buttonHeight - gap;
      button.classList.add('is-docked');
      button.style.top = `${dockedTop}px`;
    } else {
      button.classList.remove('is-docked');
      button.style.top = '';
    }
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();

  // Images/videos loading after the initial scroll can change the page's
  // total height, which would leave a docked button stuck at a stale
  // position. Re-run whenever the document's height actually changes.
  if (window.ResizeObserver) {
    const resizeObserver = new ResizeObserver(() => update());
    resizeObserver.observe(document.body);
  } else {
    window.addEventListener('load', update);
  }

  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initNavToggle();
  initProjectDropdown();
  initIntro();
  initGrid();
  initProjectFilter();
  initFooterYear();
  initPhotoStack();
  initBackToTop();
});
