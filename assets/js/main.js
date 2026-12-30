// Renders the timeline and headlines from data/*.json and wires up GSAP animations.
// Content stays fully visible if GSAP fails to load; animation is progressive enhancement.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const animate = hasGsap && !reduce;
  if (hasGsap) gsap.registerPlugin(ScrollTrigger, ...(window.Flip ? [Flip] : []));

  const CATEGORY_VARS = {
    'Elections': '--c-elections',
    'Legislation': '--c-legislation',
    'Judiciary': '--c-judiciary',
    'Security & Foreign Policy': '--c-security',
    'Governance': '--c-governance',
    'Economy': '--c-economy',
    'Parties': '--c-parties',
    'Civil Society': '--c-civil',
  };
  const colorFor = (cat) => `var(${CATEGORY_VARS[cat] || '--saffron'})`;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    for (const c of [].concat(children)) if (c != null) node.append(c);
    return node;
  };
  const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '#');
  const fmtDate = (iso) =>
    new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const loadJson = (path) => fetch(path, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  });

  /* ---------------- Timeline ---------------- */
  const state = { category: 'All', query: '' };

  function renderTimeline({ events, updated }) {
    const list = $('#events');
    // Skip malformed entries so one bad hand-edit can't blank the page.
    const sorted = events
      .filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.title)
      .sort((a, b) => a.date.localeCompare(b.date));
    let year = null;

    for (const ev of sorted) {
      const y = ev.date.slice(0, 4);
      if (y !== year) {
        year = y;
        list.append(el('li', { className: 'year', ariaHidden: 'true' }, el('span', { textContent: y })));
        list.lastChild.dataset.year = y;
      }
      const card = el('article', { className: 'card' }, [
        el('div', { className: 'meta' }, [
          el('span', { className: 'tag', textContent: ev.category }),
          el('time', { dateTime: ev.date, textContent: fmtDate(ev.date) }),
        ]),
        el('h3', { textContent: ev.title }),
        el('p', { textContent: ev.summary }),
        ev.significance ? el('p', { className: 'why', textContent: ev.significance }) : null,
        el('div', { className: 'sources' }, (ev.sources || []).map((s) =>
          el('a', { href: safeUrl(s.url), target: '_blank', rel: 'noopener noreferrer', textContent: s.name }))),
      ]);
      card.style.setProperty('--c', colorFor(ev.category));
      const li = el('li', { className: 'event' }, card);
      li.style.setProperty('--c', colorFor(ev.category));
      Object.assign(li.dataset, {
        year: y,
        category: ev.category,
        haystack: [ev.title, ev.summary, ev.significance, ev.category, y].join(' ').toLowerCase(),
      });
      list.append(li);
    }

    if (updated) {
      $('#events-updated').textContent = fmtDate(updated);
      $('#events-updated').dateTime = updated;
    }
    document.querySelector('[data-count="events"]').dataset.count = sorted.length;

    // filter chips
    const cats = ['All', ...new Set(sorted.map((e) => e.category))];
    const chips = $('.chips');
    for (const c of cats) {
      const b = el('button', { className: 'chip', type: 'button', textContent: c });
      b.style.setProperty('--c', c === 'All' ? 'var(--white)' : colorFor(c));
      b.setAttribute('aria-pressed', String(c === 'All'));
      b.addEventListener('click', () => {
        state.category = c;
        $$('.chip', chips).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        applyFilter();
      });
      chips.append(b);
    }

    let t;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(t);
      t = setTimeout(() => { state.query = e.target.value.trim().toLowerCase(); applyFilter(); }, 150);
    });

    applyFilter(true);
    enableTilt();
  }

  function applyFilter(initial = false) {
    // Cards are included so a card switching columns (left <-> right) animates across.
    const items = $$('#events .event, #events .year, #events .card');
    const flipState = animate && window.Flip && !initial ? Flip.getState(items) : null;

    const visibleYears = new Set();
    let side = 0;
    for (const li of $$('#events .event')) {
      const show =
        (state.category === 'All' || li.dataset.category === state.category) &&
        (!state.query || li.dataset.haystack.includes(state.query));
      li.hidden = !show;
      if (show) {
        visibleYears.add(li.dataset.year);
        li.classList.toggle('left', side % 2 === 0);
        li.classList.toggle('right', side % 2 === 1);
        side++;
      }
    }
    for (const y of $$('#events .year')) y.hidden = !visibleYears.has(y.dataset.year);
    $('.empty').hidden = side > 0;

    if (flipState) {
      Flip.from(flipState, {
        duration: 0.6,
        ease: 'power3.inOut',
        stagger: 0.015,
        nested: true,
        clearProps: 'transform',
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.04 }),
        onComplete: () => {
          // Flip can interrupt a card's slide-in midway; settle every revealed card.
          gsap.set($$('#events .card[data-revealed]'), { clearProps: 'transform,opacity' });
          ScrollTrigger.refresh();
        },
      });
    } else if (hasGsap && !initial) {
      ScrollTrigger.refresh();
    }
  }

  function enableTilt() {
    if (reduce || !matchMedia('(hover: hover)').matches) return;
    for (const card of $$('.card')) {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--ry', `${x * 6}deg`);
        card.style.setProperty('--rx', `${-y * 6}deg`);
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--rx', '0deg');
      });
    }
  }

  /* ---------------- Headlines ---------------- */
  function timeAgo(iso) {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return `${Math.round(s / 86400)} d ago`;
  }

  function renderHeadlines({ fetchedAt, items }) {
    $('#fetched-at').textContent = `Last refreshed ${new Date(fetchedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.`;

    const list = $('#headline-list');
    for (const it of items.slice(0, 12)) {
      list.append(el('li', {}, el('a', { href: safeUrl(it.link), target: '_blank', rel: 'noopener noreferrer' }, [
        el('strong', { textContent: it.title }),
        el('small', {}, [el('b', { textContent: it.source }), ` · ${timeAgo(it.date)}`]),
      ])));
    }

    // duplicate the run so the CSS marquee loops seamlessly
    const track = $('.ticker-track');
    const run = items.slice(0, 15).map((it) => el('span', { textContent: it.title }));
    track.append(...run, ...run.map((n) => n.cloneNode(true)));
  }

  function headlinesFailed() {
    $('#fetched-at').textContent = 'Headlines are unavailable right now.';
    $('.ticker').hidden = true;
  }

  /* ---------------- Animations ---------------- */
  function countUp() {
    for (const node of $$('[data-count]')) {
      const target = Number(node.dataset.count) || 0;
      const suffix = node.dataset.suffix || '';
      if (!animate) { node.textContent = target + suffix; continue; }
      const obj = { v: 0 };
      gsap.to(obj, {
        v: target, duration: 1.8, ease: 'power3.out',
        scrollTrigger: { trigger: node, start: 'top 90%', once: true },
        onUpdate: () => { node.textContent = Math.round(obj.v) + suffix; },
      });
    }
  }

  function intro() {
    // split first title line into characters (accent line keeps its gradient intact)
    const first = $('.hero-title .line');
    const text = first.textContent;
    first.textContent = '';
    for (const ch of text) first.append(el('span', { className: 'char', textContent: ch === ' ' ? ' ' : ch }));

    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero .eyebrow', { y: 20, opacity: 0, duration: 0.8 })
      .from('.hero-title .char', { yPercent: 110, rotate: 8, duration: 1.1, stagger: 0.035 }, '-=0.4')
      .from('.hero-title .accent', { yPercent: 100, opacity: 0, duration: 1.2 }, '-=0.8')
      .from('.hero-sub', { y: 24, opacity: 0, duration: 0.9 }, '-=0.7')
      // clearProps hands transform back to the stylesheet so :hover lift works
      .from('.hero-cta .btn', { y: 20, opacity: 0, duration: 0.7, stagger: 0.1, clearProps: 'transform' }, '-=0.6')
      .from('.nav', { y: -30, opacity: 0, duration: 0.8 }, 0.2);

    // hero parallax out
    gsap.to('.hero-inner', {
      yPercent: -18, opacity: 0.2, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
  }

  function scrollEffects() {
    // Default CSS state is fully drawn; these scrub from 0 only when animating.
    document.documentElement.classList.add('motion');
    gsap.fromTo('.progress span', { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    gsap.fromTo('.spine-fill', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: '.timeline', start: 'top 60%', end: 'bottom 60%', scrub: 0.4 },
    });

    $$('.section-head').forEach((head) =>
      gsap.from(head.children, {
        y: 40, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out',
        scrollTrigger: { trigger: head, start: 'top 85%', once: true },
      }));

    gsap.from('.stat', {
      y: 50, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out',
      scrollTrigger: { trigger: '.stats', start: 'top 85%', once: true },
    });

    // Timeline cards slide in from their side. The side is read when the trigger fires,
    // since filtering can move a card to the other column before it is revealed.
    // clearProps returns transform to the stylesheet so the hover tilt works.
    $$('.event').forEach((li) => {
      const card = li.querySelector('.card');
      gsap.set(card, { opacity: 0 });
      ScrollTrigger.create({
        trigger: li, start: 'top 88%', once: true,
        onEnter: () => (card.dataset.revealed = '1') && gsap.fromTo(card,
          { x: li.classList.contains('left') && innerWidth > 820 ? -80 : 80, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.9, ease: 'power3.out', clearProps: 'transform' }),
      });
    });
    $$('.year span').forEach((y) =>
      gsap.from(y, { scale: 0.6, opacity: 0, duration: 1, ease: 'back.out(1.6)', scrollTrigger: { trigger: y, start: 'top 90%', once: true } }));

    gsap.from('.shift', {
      y: 80, opacity: 0, rotateX: -12, transformPerspective: 800, duration: 1, stagger: 0.15, ease: 'power3.out',
      scrollTrigger: { trigger: '.shift-grid', start: 'top 80%', once: true },
    });

    ScrollTrigger.batch('.headline-grid li', {
      start: 'top 92%', once: true,
      onEnter: (batch) => gsap.from(batch, { y: 40, opacity: 0, duration: 0.6, stagger: 0.06, ease: 'power2.out' }),
    });

    gsap.from('.about-card', {
      y: 60, opacity: 0, scale: 0.96, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.about', start: 'top 85%', once: true },
    });
  }

  // Cycles the eyebrow word: each one rolls up out of view and the next rolls in.
  function rotateWords() {
    const word = $('.rotator-word');
    const words = ['elections', 'Parliament', 'courts', 'coalitions', 'protests', 'democracy'];
    let i = words.length - 1; // HTML starts on 'democracy'
    const next = () => {
      i = (i + 1) % words.length;
      gsap.timeline()
        .to(word, { yPercent: -110, opacity: 0, duration: 0.35, ease: 'power2.in' })
        .call(() => { word.textContent = words[i]; })
        .fromTo(word, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
    };
    gsap.delayedCall(2.4, function loop() { next(); gsap.delayedCall(2.6, loop); });
  }

  function cursorGlow() {
    const glow = $('.cursor-glow');
    if (!animate || !matchMedia('(hover: hover)').matches) return;
    const xTo = gsap.quickTo(glow, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(glow, 'y', { duration: 0.6, ease: 'power3' });
    addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); });
  }

  /* ---------------- Boot ---------------- */
  if (animate) { intro(); rotateWords(); }
  cursorGlow();

  // Each step is isolated so a failure in one (e.g. bad data) can't stop the rest.
  const attempt = (label, fn) => { try { fn(); } catch (err) { console.error(`[republic] ${label} failed`, err); } };

  Promise.allSettled([loadJson('data/events.json'), loadJson('data/headlines.json')]).then(([ev, hl]) => {
    attempt('timeline', () => {
      if (ev.status === 'fulfilled' && Array.isArray(ev.value.events)) return renderTimeline(ev.value);
      $('.empty').textContent = 'Could not load events. Serve the site over HTTP, not file://.';
      $('.empty').hidden = false;
    });

    attempt('headlines', () => {
      if (hl.status === 'fulfilled' && hl.value.items?.length) renderHeadlines(hl.value);
      else headlinesFailed();
    });

    attempt('counters', countUp);
    if (animate) attempt('animations', scrollEffects);
  });
})();
