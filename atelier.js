(() => {
  'use strict';

  const visual = document.getElementById('visual');
  const svg = document.getElementById('heroMark');
  const parts = [...svg.querySelectorAll('[data-panel]')];
  const chapters = [...document.querySelectorAll('.chapter')];
  const scrollBar = document.getElementById('scrollBar');
  const railLinks = [...document.querySelectorAll('.chapter-rail a')];
  const railNav = document.querySelector('.chapter-rail');
  const finish = document.querySelector('.finish');
  const threads = [...document.querySelectorAll('.ribbon path')];
  const join = document.querySelector('.ribbon circle');

  const reducedMql = matchMedia('(prefers-reduced-motion: reduce)');
  const stackedMql = matchMedia('(max-width: 960px)');
  const isReduced = () => reducedMql.matches;

  const cfg = [
    [-112, -30, -8.5],
    [-52, 76, 4.5],
    [34, -78, 7.5],
    [94, 44, -6.5],
    [126, -32, 7]
  ];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  // Spring physics + living motion state for the folded W4 mark
  let hold = false;
  let charge = 0;
  let chargeVel = 0;
  let scrollP = 0;
  let raf = 0;
  let lastTs = 0;
  let targetPX = 0;
  let targetPY = 0;
  let curPX = 0;
  let curPY = 0;
  let hover = false;
  let heroSeen = true;
  let activeInteraction = false;
  let spread = 1;
  let threadsInited = false;
  const stageTimers = {};
  const introStart = performance.now();
  const introDur = 1150;

  // Individual damped spring fold-in offsets for each of the 5 panels on load
  function easeOutBack(t) {
    const c1 = 1.4;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function initThreads() {
    if (threadsInited) return;
    threadsInited = true;
    threads.forEach(t => {
      t.setAttribute('pathLength', '100');
      t.style.strokeDasharray = '100 100';
    });
  }

  let lastPressed = visual.getAttribute('aria-pressed') || 'false';

  function updateHeroCue() {
    const separated = hold || activeInteraction;
    visual.classList.toggle('is-separated', separated);
    const nextPressed = String(activeInteraction);
    if (nextPressed !== lastPressed) {
      visual.setAttribute('aria-pressed', nextPressed);
      lastPressed = nextPressed;
    }
  }

  function computeSpread() {
    const sr = svg.getBoundingClientRect();
    if (!sr.width) return 1;
    const pxPerUnit = sr.width / 560;
    const padX = 14;
    const offsetY = scrollP * 22;
    const availL = (sr.left - padX) / pxPerUnit + 34;
    const availR = (innerWidth - padX - sr.right) / pxPerUnit + 46;
    const labelEl = visual.querySelector('.label');
    const topLimit = labelEl ? labelEl.getBoundingClientRect().bottom + 8 : visual.getBoundingClientRect().top + 8;
    const botLimit = visual.getBoundingClientRect().bottom - 8;
    const availT = (sr.top + offsetY - topLimit) / pxPerUnit + 37;
    const availB = (botLimit - (sr.bottom + offsetY)) / pxPerUnit + 51;
    return clamp(Math.min(1, availL / 138, availR / 150, availT / 96, availB / 96), 0.18, 1);
  }

  function animation(ts) {
    raf = 0;
    const now = typeof ts === 'number' ? ts : performance.now();
    const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60;
    lastTs = now;

    const red = isReduced();
    if (!heroSeen && !hold && !activeInteraction) return;

    const target = Number(hold || activeInteraction);
    if (red) {
      charge = target;
      chargeVel = 0;
      curPX = 0;
      curPY = 0;
    } else {
      // Critically/under-damped spring for smooth organic fold & unfold
      const stiffness = target ? 130 : 110;
      const damping = target ? 15 : 14;
      const force = (target - charge) * stiffness;
      chargeVel += (force - chargeVel * damping) * dt;
      charge += chargeVel * dt;
      if (Math.abs(charge - target) < 0.001 && Math.abs(chargeVel) < 0.001) {
        charge = target;
        chargeVel = 0;
      }

      // Smooth pointer tracking
      const goalX = hover ? targetPX : 0;
      const goalY = hover ? targetPY : 0;
      const follow = 1 - Math.exp(-8.5 * dt);
      curPX += (goalX - curPX) * follow;
      curPY += (goalY - curPY) * follow;
    }

    const amt = red ? target : clamp(charge + scrollP * 0.68, -0.18, 1.18);
    const eff = amt * spread;
    const elapsed = (now - introStart) / 1000;

    // Gentle living ambient float when visible and not reduced motion
    const ambientOn = !red && !hold && !activeInteraction;

    parts.forEach(p => {
      const i = +p.dataset.panel;
      const c = cfg[i];

      // Staggered fold-in entrance on initial load
      let introAmt = 0;
      if (!red && now - introStart < introDur + i * 90) {
        const localT = clamp((now - introStart - i * 85) / 860);
        introAmt = 1 - easeOutBack(localT);
      }

      // Soft ribbon breathing wave across the 5 folded panels
      const floatY = ambientOn ? Math.sin(elapsed * 1.15 + i * 0.72) * 3.1 * spread : 0;
      const floatR = ambientOn ? Math.cos(elapsed * 0.92 + i * 0.65) * 0.52 : 0;

      // Subtle depth parallax responding to cursor
      const depth = i - 2;
      const px = !red ? curPX * (depth * 8 + (i % 2 ? 4 : -4)) * spread : 0;
      const py = !red ? curPY * (depth * 5 + 3) * spread : 0;

      const tx = c[0] * (eff + introAmt * 0.42) + px;
      const ty = c[1] * (eff + introAmt * 0.48) + py + floatY;
      const rot = c[2] * (eff + introAmt * 0.52) + floatR + (!red ? curPX * depth * 1.1 : 0);
      const scale = introAmt ? clamp(1 - introAmt * 0.08, 0.88, 1.06) : 1;

      p.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) rotate(' + rot.toFixed(2) + 'deg)' + (scale !== 1 ? ' scale(' + scale.toFixed(3) + ')' : '');
    });

    if (red) {
      svg.style.transform = 'none';
    } else {
      const ry = curPX * 10;
      const rx = -curPY * 7.5;
      const bobY = ambientOn ? Math.sin(elapsed * 0.8) * 3.5 : 0;
      svg.style.transform = 'translate3d(' + (curPX * 8).toFixed(2) + 'px,' + (-scrollP * 22 + bobY + curPY * 6).toFixed(2) + 'px,0) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      visual.style.setProperty('--mx', (curPX * 44).toFixed(1) + 'px');
      visual.style.setProperty('--my', (curPY * 32).toFixed(1) + 'px');
    }

    // Keep animating continuously while hero is visible (ambient float) or settling
    if (!red && (heroSeen || Math.abs(charge - target) > 0.001 || Math.abs(chargeVel) > 0.001)) {
      raf = requestAnimationFrame(animation);
    }
  }

  function kick() {
    if (!raf) raf = requestAnimationFrame(animation);
  }

  function drawFinish(r) {
    const red = isReduced();
    const p = red ? 1 : clamp((innerHeight - r.top) / (Math.min(innerHeight, r.height) * 0.68));
    threads.forEach((t, i) => {
      const u = red ? 1 : (i < 4 ? clamp((p - i * 0.062) / 0.72) : clamp((p - 0.64 - (i - 4) * 0.12) / 0.24));
      t.style.strokeDashoffset = (100 * (1 - u)).toFixed(2);
    });
    join.style.opacity = red ? '1' : String(clamp((p - 0.5) / 0.17));
  }

  function read(precomputedSpread) {
    const vh = innerHeight;
    const sy = scrollY;
    const vr = visual.getBoundingClientRect();
    heroSeen = vr.bottom > 0 && vr.top < vh;
    const finishRect = finish.getBoundingClientRect();
    const docScrollHeight = document.documentElement.scrollHeight;
    const chRects = railLinks.length ? chapters.map(c => c.getBoundingClientRect()) : [];
    if (typeof precomputedSpread === 'number') spread = precomputedSpread;

    initThreads();
    drawFinish(finishRect);

    // Deterministic sticky-deck chapter rail tracking (visible ONLY inside the 4-chapter deck)
    if (railLinks.length && railNav) {
      let activeId = '';
      for (let i = 0; i < chapters.length; i++) {
        if (chRects[i].top <= vh * 0.48 && chRects[i].bottom >= vh * 0.2) activeId = chapters[i].id;
      }
      if (finishRect.top <= vh * 0.55) activeId = '';
      railNav.classList.toggle('is-visible', Boolean(activeId));
      railLinks.forEach(link => {
        if (activeId && link.dataset.rail === activeId) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    const maxScroll = Math.max(1, docScrollHeight - vh);
    if (scrollBar) scrollBar.style.setProperty('--global-p', clamp(sy / maxScroll).toFixed(4));
    scrollP = clamp(sy / Math.max(1, vh * 0.78));
    kick();
  }

  function releaseHold() {
    if (hold) {
      hold = false;
      updateHeroCue();
      kick();
    }
  }

  function onResize() {
    read(computeSpread());
  }

  /* Hero mark interactions */
  visual.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    spread = computeSpread();
    hold = true;
    updateHeroCue();
    visual.setPointerCapture?.(e.pointerId);
    kick();
  });
  visual.addEventListener('pointerup', releaseHold);
  visual.addEventListener('pointercancel', releaseHold);
  visual.addEventListener('pointerleave', () => {
    hover = false;
    targetPX = 0;
    targetPY = 0;
    releaseHold();
    kick();
  });
  visual.addEventListener('contextmenu', e => e.preventDefault());
  visual.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = visual.getBoundingClientRect();
    targetPX = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
    targetPY = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
    hover = true;
    kick();
  });
  visual.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      spread = computeSpread();
      activeInteraction = !activeInteraction;
      updateHeroCue();
      kick();
    }
  });

  /* Zapier-style staggered scroll reveals */
  const revealEls = [...document.querySelectorAll('.reveal')];
  if ('IntersectionObserver' in window && !isReduced()) {
    const revObs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          revObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(el => revObs.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

  /* Chapter rail active tracking handled deterministically inside read() for sticky stacking deck */
  function getFlowTop(el) {
    const parent = el.parentElement;
    if (!parent) return 0;
    let parentTop = 0;
    let node = parent;
    while (node) {
      parentTop += node.offsetTop || 0;
      node = node.offsetParent;
    }
    const pcs = getComputedStyle(parent);
    const gap = parseFloat(pcs.rowGap) || 0;
    let y = parentTop + (parseFloat(pcs.paddingTop) || 0);
    for (const sib of parent.children) {
      if (sib === el) break;
      y += sib.getBoundingClientRect().height + gap;
    }
    return y;
  }

  function scrollToDeckAnchor(id, smooth) {
    const el = document.getElementById(id);
    if (!el || !el.classList.contains('deck-card')) return false;
    const cs = getComputedStyle(el);
    const stickyTop = cs.position === 'sticky' ? (parseFloat(cs.top) || 24) : 24;
    const targetY = Math.max(0, getFlowTop(el) - stickyTop);
    scrollTo({ top: targetY, behavior: smooth && !isReduced() ? 'smooth' : 'auto' });
    return true;
  }

  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href').slice(1);
    if (!id) return;
    const el = document.getElementById(id);
    if (!el || !el.classList.contains('deck-card')) return;
    e.preventDefault();
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    scrollToDeckAnchor(id, true);
  });

  addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (id) scrollToDeckAnchor(id, false);
  });

  /* =============================================================
     MINIMAL EDITORIAL PLANNER CONTROLLER (-> report.html)
     ============================================================= */
  const builderForm = document.getElementById('builderForm');
  const builderInput = document.getElementById('builderInput');
  const cmdBox = document.getElementById('cmdBox');
  const cmdIcon = document.getElementById('cmdIcon');
  const cmdClear = document.getElementById('cmdClear');
  const cmdSubmit = document.getElementById('cmdSubmit');
  const cmdSubmitLabel = document.getElementById('cmdSubmitLabel');
  const cmdDetect = document.getElementById('cmdDetect');
  const cmdDetectText = document.getElementById('cmdDetectText');
  const cmdIdle = document.getElementById('cmdIdle');
  const cmdStage = document.getElementById('cmdStage');
  const diagConsole = document.getElementById('diagConsole');
  const dcTarget = document.getElementById('dcTarget');
  const dcLiveBadge = document.getElementById('dcLiveBadge');
  const dcProgressFill = document.getElementById('dcProgressFill');
  const dcLoading = document.getElementById('dcLoading');
  const cmdStepEls = [...document.querySelectorAll('#cmdSteps li')];
  const cmdStep1Label = document.getElementById('cmdStep1Label');
  const cmdPreview = document.getElementById('cmdPreview');
  const dcGaugeWrap = document.getElementById('dcGaugeWrap');
  const dcMeterFill = document.getElementById('dcMeterFill');
  const dcGaugeVal = document.getElementById('dcGaugeVal');
  const dcGaugeUnit = document.getElementById('dcGaugeUnit');
  const dcStatusText = document.getElementById('dcStatusText');
  const cpBadge = document.getElementById('cpBadge');
  const cpTitle = document.getElementById('cpTitle');
  const cpSummary = document.getElementById('cpSummary');
  const cpPanelTitle = document.getElementById('cpPanelTitle');
  const cpPanelMeta = document.getElementById('cpPanelMeta');
  const cpMini = document.getElementById('cpMini');
  const cpOpenReport = document.getElementById('cpOpenReport');
  const cpCopyBtn = document.getElementById('cpCopyBtn');
  const cpReset = document.getElementById('cpReset');
  const dcSource = document.getElementById('dcSource');
  const dcCopied = document.getElementById('dcCopied');
  const tryTriggers = [...document.querySelectorAll('[data-try]')];

  const MODE_ICONS = {
    idle: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    site_audit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    seo_ai: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
    time_leak: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    launch_check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>',
    reliability: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3.5v5.5c0 4.5-3.2 8-8 9.5-4.8-1.5-8-5-8-9.5V6.5L12 3z"/></svg>',
    guided: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2z"/></svg>'
  };

  const STATUS_ICONS = {
    pass: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5"/></svg>',
    warn: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4v4.5M8 11.8v.1"/></svg>',
    fail: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg>',
    info: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 7.5v3M8 5.2v.1"/></svg>'
  };

  const LAUNCH_PREVIEW = {
    booking: [
      ['Mobile service & pricing clarity', 'Offer and price range visible without calling'],
      ['One-tap calendar slot picker', 'Real availability cuts back-and-forth chats'],
      ['Instant booking confirmation', 'Email or WhatsApp reply confirms time & location'],
      ['Pre-visit reminder & backup watch', 'Reduces missed slots and stalled forms']
    ],
    store: [
      ['Fast mobile product pages', 'Cleanly sized imagery for cellular shoppers'],
      ['Friction-free cart & checkout', 'Trusted local payments with minimal steps'],
      ['Delivery & return clarity', 'Removes hesitation before tapping Pay'],
      ['Order receipt & uptime monitoring', 'Cuts order-status messages and silent outages']
    ],
    website: [
      ['Outcome-led hero & single CTA', 'Visitors grasp what you fix in under 5 seconds'],
      ['Thumb-ready mobile layout', 'Readable type and 44px tap targets everywhere'],
      ['Fast inquiry & follow-up path', 'Leads reach the right person with context intact'],
      ['HTTPS, SEO metadata & backups', 'Foundations locked in from launch day']
    ]
  };

  const SEO_PREVIEW = [
    ['Mobile Core Web Vitals', 'Fast LCP and zero layout shift on real phones'],
    ['Metadata & heading hierarchy', 'Clear title, description and semantic HTML'],
    ['robots.txt & AI crawler access', 'Checks GPTBot, ClaudeBot and PerplexityBot'],
    ['Canonical URL & direct answers', 'Structured copy search & AI tools can cite']
  ];

  const RISK_PREVIEW = [
    ['Single-point spreadsheets', 'Silent formula breaks risk live client data'],
    ['Manual copy-paste handoffs', 'Dropped leads and duplicate billing multiply'],
    ['Off-site backups & restore test', 'Clean recovery path after bad updates'],
    ['Alerts & shared admin logins', 'Catch stalled forms before customers notice']
  ];

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function updateDetectHint(val) {
    if (!window.W4Planner || !cmdDetect || !cmdDetectText) return;
    const trimmed = (val || '').trim();
    if (cmdClear) cmdClear.hidden = !trimmed;
    if (!trimmed) {
      cmdDetect.className = 'cmd-detect';
      cmdDetectText.textContent = 'Accepts a domain, workflow issue, or new build goal';
      if (cmdBox) cmdBox.dataset.mode = 'idle';
      if (cmdIcon) cmdIcon.innerHTML = MODE_ICONS.idle;
      return;
    }
    const det = window.W4Planner.detect(trimmed);
    const toneMap = {
      site_audit: 'is-domain',
      seo_ai: 'is-domain',
      time_leak: 'is-workflow',
      launch_check: 'is-launch',
      reliability: 'is-risk',
      guided: 'is-live'
    };
    cmdDetect.className = 'cmd-detect ' + (toneMap[det.mode] || 'is-live');
    cmdDetectText.textContent = det.meta.hint;
    if (cmdBox) cmdBox.dataset.mode = det.mode;
    if (cmdIcon) cmdIcon.innerHTML = MODE_ICONS[det.mode] || MODE_ICONS.idle;
  }

  function setStep(idx, progress) {
    cmdStepEls.forEach((li, i) => {
      li.classList.toggle('is-done', i < idx);
      li.classList.toggle('is-now', i === idx);
    });
    if (dcProgressFill) {
      dcProgressFill.style.setProperty('--step-p', String(progress));
    }
  }

  let gaugeRaf = 0;
  function animateGauge(targetPct, unitText, tone, staticLabel, instant) {
    cancelAnimationFrame(gaugeRaf);
    if (!dcGaugeWrap || !dcGaugeVal || !dcGaugeUnit) return;
    dcGaugeWrap.className = 'dc-score-block' + (tone ? ' is-' + tone : '');
    dcGaugeUnit.textContent = unitText || '/ 100';

    const pct = clamp(Number(targetPct) || 0, 0, 100);
    if (dcMeterFill) {
      if (isReduced() || instant) {
        dcMeterFill.style.width = pct.toFixed(1) + '%';
      } else {
        dcMeterFill.style.width = '0%';
        requestAnimationFrame(() => {
          dcMeterFill.style.width = pct.toFixed(1) + '%';
        });
      }
    }

    if (staticLabel !== undefined) {
      dcGaugeVal.textContent = staticLabel;
      return;
    }

    if (isReduced()) {
      dcGaugeVal.textContent = String(Math.round(pct));
      return;
    }

    dcGaugeVal.textContent = '0';
    const start = performance.now();
    const dur = 520;
    const tick = now => {
      const t = clamp((now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      dcGaugeVal.textContent = String(Math.round(pct * ease));
      if (t < 1) gaugeRaf = requestAnimationFrame(tick);
      else dcGaugeVal.textContent = String(Math.round(pct));
    };
    gaugeRaf = requestAnimationFrame(tick);
  }

  function rawRecordSnippet(id, dns) {
    if (!dns) return '';
    if (id === 'mx' && dns.mxRecords?.length) return dns.mxRecords.join('\n');
    if (id === 'spf' && dns.spfRecord) return dns.spfRecord;
    if (id === 'dmarc' && dns.dmarcRecord) return dns.dmarcRecord;
    if (id === 'rdap' && (dns.registrar || dns.expiryDate)) {
      return [dns.registrar ? 'Registrar: ' + dns.registrar : '', dns.expiryDate ? 'Expires: ' + dns.expiryDate : ''].filter(Boolean).join('\n');
    }
    return '';
  }

  let runSeq = 0;
  let lastSummaryText = '';
  const waitMs = ms => (isReduced() ? Promise.resolve() : new Promise(r => setTimeout(r, ms)));

  async function runCommandBar(rawVal) {
    if (!window.W4Planner || !cmdStage) return;
    const seq = ++runSeq;
    updateDetectHint(rawVal);
    const det = window.W4Planner.detect(rawVal);

    if (cmdIdle) cmdIdle.hidden = true;
    cmdStage.hidden = false;
    cmdPreview.hidden = true;
    if (dcLoading) dcLoading.hidden = false;
    if (dcCopied) dcCopied.textContent = '';
    if (diagConsole) diagConsole.dataset.mode = det.mode;
    if (dcTarget) dcTarget.textContent = det.domain || det.meta.shortLabel;
    if (dcLiveBadge) {
      dcLiveBadge.textContent = det.domain ? 'Querying' : 'Preparing';
      dcLiveBadge.className = 'dc-live';
    }
    if (cmdSubmit) cmdSubmit.disabled = true;
    if (cmdSubmitLabel) cmdSubmitLabel.textContent = 'Checking…';

    if (cmdStep1Label) {
      cmdStep1Label.textContent = det.domain ? '02 DNS & RDAP' : '02 ' + det.meta.shortLabel;
    }

    setStep(0, 0.22);
    if (dcStatusText) dcStatusText.textContent = det.domain ? 'Parsed domain ' + det.domain + '…' : 'Routing to ' + det.meta.shortLabel + '…';
    await waitMs(170);
    if (seq !== runSeq) return;

    setStep(1, 0.58);
    let dnsResult = null;
    if (det.domain) {
      if (dcStatusText) dcStatusText.textContent = 'Querying MX, SPF, DMARC and RDAP registration for ' + det.domain + '…';
      dnsResult = await window.W4Planner.runLiveDomainCheck(det.domain);
    } else {
      if (dcStatusText) dcStatusText.textContent = 'Preparing ' + det.meta.shortLabel.toLowerCase() + '…';
      await waitMs(220);
    }
    if (seq !== runSeq) return;

    setStep(2, 0.88);
    if (dcStatusText) dcStatusText.textContent = 'Formatting summary…';
    await waitMs(120);
    if (seq !== runSeq) return;

    setStep(3, 1);
    if (dcLoading) dcLoading.hidden = true;

    const hashState = window.W4Planner.encodeState({
      mode: det.mode,
      query: det.query,
      domain: det.domain,
      subtype: det.subtype,
      dns: dnsResult
    });
    const reportHref = 'report.html' + (hashState ? '#' + hashState : '');
    cpOpenReport.href = reportHref;
    cpOpenReport.innerHTML = escHtml(det.meta.cta) + ' <span aria-hidden="true">→</span>';

    cpBadge.textContent = det.meta.badge;
    cpTitle.textContent = det.domain ? det.domain : det.meta.title;

    // 1. Live Domain / Mail / RDAP results
    if (dnsResult && dnsResult.source === 'live-dns') {
      const s = dnsResult.score;
      const tone = s === null ? 'info' : (s >= 80 ? '' : (s >= 50 ? 'warn' : 'fail'));
      animateGauge(s ?? 0, s === null ? 'N/A' : '/ 100', tone, s === null ? '—' : undefined);
      if (dcLiveBadge) {
        dcLiveBadge.textContent = dnsResult.topIssues.length ? dnsResult.topIssues.length + ' to review' : 'Healthy';
        dcLiveBadge.className = 'dc-live ' + (dnsResult.topIssues.length ? 'is-warn' : 'is-done');
      }
      cpSummary.textContent = dnsResult.topIssues.length
        ? dnsResult.topIssues.length + ' item' + (dnsResult.topIssues.length > 1 ? 's' : '') + ' worth tightening first. Expand any row to inspect the live DNS record.'
        : 'All detected mail authentication checks look solid. Open the full report to review SEO and speed checks.';
      cpPanelTitle.textContent = 'Live checks';
      cpPanelMeta.textContent = dnsResult.checks.length + ' checks · DoH + RDAP';
      cpMini.innerHTML = dnsResult.checks.map((c, idx) => {
        const raw = rawRecordSnippet(c.id, dnsResult);
        const detailHtml = raw
          ? '<details class="dr-details"><summary>Inspect live record</summary><pre class="dr-code">' + escHtml(raw) + '</pre></details>'
          : '';
        return '<div class="diag-row is-' + escHtml(c.status) + '" style="--ri:' + idx + '">'
          + '<div class="diag-row-main">'
          + '<div class="dr-left"><span class="dr-icon">' + (STATUS_ICONS[c.status] || STATUS_ICONS.info) + '</span>'
          + '<div class="dr-copy"><strong>' + escHtml(c.label) + '</strong><p>' + escHtml(c.note) + '</p></div></div>'
          + '<span class="dr-val">' + escHtml(c.value) + '</span>'
          + '</div>' + detailHtml + '</div>';
      }).join('');
      dcSource.textContent = 'Live DNS via DoH & rdap.org · No email gate · Zero fake scores';
      lastSummaryText = 'W4 ' + det.meta.title + ' for ' + dnsResult.domain + ' — Mail & DNS: ' + (s ?? 'N/A') + '/100. '
        + (dnsResult.topIssues.length ? 'Review: ' + dnsResult.topIssues.join(' | ') : 'MX/SPF/DMARC look healthy.');
    }
    // 2. Domain lookup blocked / offline
    else if (det.domain && (!dnsResult || dnsResult.source !== 'live-dns')) {
      animateGauge(0, 'offline', 'warn', '—');
      if (dcLiveBadge) { dcLiveBadge.textContent = 'Blocked'; dcLiveBadge.className = 'dc-live is-warn'; }
      cpSummary.textContent = 'Your browser or network blocked the live DoH lookup. Open the full report to retry or review checklist steps manually.';
      cpPanelTitle.textContent = 'Lookup status';
      cpPanelMeta.textContent = 'Network fallback';
      cpMini.innerHTML = '<div class="diag-row is-warn" style="--ri:0"><div class="diag-row-main"><div class="dr-left"><span class="dr-icon">' + STATUS_ICONS.warn + '</span><div class="dr-copy"><strong>Live DNS unreachable</strong><p>DoH endpoints timed out or were blocked by a firewall/extension. Retry in the full report.</p></div></div><span class="dr-val">Retry</span></div></div>';
      dcSource.textContent = 'Honest fallback · No fabricated results';
      lastSummaryText = 'W4 Site & Mail Audit for ' + det.domain + ' — Live DNS lookup unavailable from this network.';
    }
    // 3. Time-Leak Calculator (interactive inline preview!)
    else if (det.mode === 'time_leak') {
      let inq = 40;
      let mins = 12;
      const calcHrs = () => Math.round(((inq * mins) / 60) * 4.33 * 0.65);
      const calcWk = () => (((inq * mins) / 60) * 0.65).toFixed(1);
      const initHrs = calcHrs();
      const initWk = calcWk();
      animateGauge(clamp((initHrs / 100) * 100, 10, 100), 'hrs / mo', 'warn', String(initHrs));
      if (dcLiveBadge) { dcLiveBadge.textContent = 'Interactive'; dcLiveBadge.className = 'dc-live is-done'; }
      cpSummary.textContent = det.meta.summary;
      cpPanelTitle.textContent = 'Quick time-leak estimate';
      cpPanelMeta.textContent = 'Editable · 65% routine share';
      cpMini.innerHTML = '<div class="inline-calc">'
        + '<div class="ic-metric"><strong id="icHours">~' + initWk + ' hrs / week</strong><span>Out of 100 hrs/mo benchmark</span></div>'
        + '<div class="ic-bar"><i id="icBar" style="width:' + clamp(initHrs, 8, 100) + '%"></i></div>'
        + '<div class="ic-sliders">'
        + '<div class="ic-sl"><label for="icInq">Weekly inquiries <b id="icInqLbl">' + inq + '</b></label><input id="icInq" type="range" min="5" max="200" step="5" value="' + inq + '"></div>'
        + '<div class="ic-sl"><label for="icMin">Manual mins per follow-up <b id="icMinLbl">' + mins + ' min</b></label><input id="icMin" type="range" min="3" max="45" step="1" value="' + mins + '"></div>'
        + '</div></div>';
      const syncInlineCalc = () => {
        const hrs = calcHrs();
        const wk = calcWk();
        const pct = clamp(hrs, 8, 100);
        const hEl = document.getElementById('icHours');
        const bEl = document.getElementById('icBar');
        const il = document.getElementById('icInqLbl');
        const ml = document.getElementById('icMinLbl');
        if (hEl) hEl.textContent = '~' + wk + ' hrs / week';
        if (bEl) bEl.style.width = pct + '%';
        if (il) il.textContent = String(inq);
        if (ml) ml.textContent = mins + ' min';
        animateGauge(pct, 'hrs / mo', 'warn', String(hrs), true);
        const updatedHash = window.W4Planner.encodeState({
          mode: det.mode,
          query: det.query,
          domain: null,
          subtype: det.subtype,
          dns: null,
          inq,
          mins
        });
        if (updatedHash) cpOpenReport.href = 'report.html#' + updatedHash;
        lastSummaryText = 'W4 Time-Leak Estimate — ~' + hrs + ' hrs/month across ' + inq + ' weekly inquiries at ' + mins + ' min manual follow-up each.';
      };
      document.getElementById('icInq')?.addEventListener('input', e => { inq = +e.target.value; syncInlineCalc(); });
      document.getElementById('icMin')?.addEventListener('input', e => { mins = +e.target.value; syncInlineCalc(); });
      dcSource.textContent = 'Transparent estimate from your sliders · Open full report for cost math';
      lastSummaryText = 'W4 Time-Leak Estimate — ~' + initHrs + ' hrs/month across ' + inq + ' weekly inquiries at ' + mins + ' min manual follow-up each.';
    }
    // 4. Launch Check, SEO/AI, or Reliability Risk matrix preview
    else if (det.mode === 'launch_check' || det.mode === 'seo_ai' || det.mode === 'reliability') {
      const items = det.mode === 'launch_check'
        ? (LAUNCH_PREVIEW[det.subtype] || LAUNCH_PREVIEW.website)
        : (det.mode === 'seo_ai' ? SEO_PREVIEW : RISK_PREVIEW);
      const count = det.mode === 'reliability' ? 5 : 6;
      const badgeTone = det.mode === 'reliability' ? 'info' : (det.mode === 'launch_check' ? 'fail' : 'info');
      animateGauge(100, det.mode === 'reliability' ? 'risks' : 'checks', badgeTone, String(count));
      if (dcLiveBadge) { dcLiveBadge.textContent = 'Ready'; dcLiveBadge.className = 'dc-live is-done'; }
      cpSummary.textContent = det.meta.summary;
      cpPanelTitle.textContent = det.mode === 'launch_check' ? 'Key launch checkpoints' : (det.mode === 'seo_ai' ? 'Visibility checks included' : 'Risk areas inspected');
      cpPanelMeta.textContent = count + '-point interactive checklist';
      cpMini.innerHTML = items.map((pair, idx) =>
        '<div class="diag-row is-mode" style="--ri:' + idx + '"><div class="diag-row-main"><div class="dr-left"><span class="dr-icon">' + STATUS_ICONS.info + '</span><div class="dr-copy"><strong>' + escHtml(pair[0]) + '</strong><p>' + escHtml(pair[1]) + '</p></div></div><span class="dr-val">0' + (idx + 1) + '</span></div></div>'
      ).join('');
      dcSource.textContent = 'Interactive scoring runs inside the full report · No login wall';
      lastSummaryText = 'W4 ' + det.meta.title + ' — ' + count + '-point interactive diagnostic ready.';
    }
    // 5. Guided 3-choice router
    else {
      animateGauge(100, 'paths', '', '3');
      if (dcLiveBadge) { dcLiveBadge.textContent = 'Choose path'; dcLiveBadge.className = 'dc-live is-done'; }
      cpSummary.textContent = det.meta.summary;
      cpPanelTitle.textContent = 'Start with one click';
      cpPanelMeta.textContent = 'Routes immediately';
      cpMini.innerHTML = '<div class="inline-guide">'
        + '<button type="button" class="ig-btn" data-route="shoris.tech"><div><strong>I already have a website</strong><small>Run a live MX, SPF, DMARC &amp; RDAP check</small></div><span class="ig-arr" aria-hidden="true">→</span></button>'
        + '<button type="button" class="ig-btn" data-route="Wasting hours replying to WhatsApp and quotes"><div><strong>Manual work is slowing us down</strong><small>Estimate monthly hours reclaimed with automation</small></div><span class="ig-arr" aria-hidden="true">→</span></button>'
        + '<button type="button" class="ig-btn" data-route="Build a clinic booking site"><div><strong>I am launching something new</strong><small>Open the 6-point conversion &amp; launch checklist</small></div><span class="ig-arr" aria-hidden="true">→</span></button>'
        + '</div>';
      cpMini.querySelectorAll('[data-route]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (builderInput) builderInput.value = btn.dataset.route;
          updateDetectHint(btn.dataset.route);
          runCommandBar(btn.dataset.route);
        });
      });
      dcSource.textContent = 'No robotic chatbot · Direct routing to real tools';
      lastSummaryText = 'W4 Diagnostic Hub — Pick a live site check, time-leak calculator, or launch checklist.';
    }

    cmdPreview.hidden = false;
    if (cmdSubmit) cmdSubmit.disabled = false;
    if (cmdSubmitLabel) cmdSubmitLabel.textContent = 'Analyze';
  }

  function resetCommandBar() {
    runSeq++;
    cancelAnimationFrame(gaugeRaf);
    cmdStage.hidden = true;
    cmdPreview.hidden = true;
    if (dcLoading) dcLoading.hidden = true;
    if (cmdIdle) cmdIdle.hidden = false;
    if (dcCopied) dcCopied.textContent = '';
    if (cmdSubmit) cmdSubmit.disabled = false;
    if (cmdSubmitLabel) cmdSubmitLabel.textContent = 'Analyze';
    if (builderInput) {
      builderInput.value = '';
      updateDetectHint('');
      builderInput.focus();
    }
  }

  tryTriggers.forEach(btn => {
    btn.addEventListener('click', () => {
      if (!builderInput) return;
      const val = btn.dataset.try;
      builderInput.value = val;
      updateDetectHint(val);
      runCommandBar(val);
    });
  });

  if (cmdClear && builderInput) {
    cmdClear.addEventListener('click', () => {
      builderInput.value = '';
      updateDetectHint('');
      builderInput.focus();
    });
  }

  let copyTimer = 0;
  function showCopyMsg(msg) {
    if (dcCopied) dcCopied.textContent = msg;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { if (dcCopied) dcCopied.textContent = ''; }, 2400);
  }
  if (cpCopyBtn) {
    cpCopyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(lastSummaryText + '\nReport: ' + new URL(cpOpenReport.getAttribute('href') || 'report.html', location.href).href);
        showCopyMsg('Summary copied');
      } catch {
        showCopyMsg('Copy unavailable');
      }
    });
  }

  if (builderInput) {
    builderInput.addEventListener('input', () => updateDetectHint(builderInput.value));
    builderInput.addEventListener('keydown', e => {
      if (e.key === 'Escape' && builderInput.value) {
        e.preventDefault();
        resetCommandBar();
      }
    });
  }

  if (builderForm && builderInput) {
    builderForm.addEventListener('submit', e => {
      e.preventDefault();
      runCommandBar(builderInput.value);
    });
  }

  if (cpReset) {
    cpReset.addEventListener('click', resetCommandBar);
  }

  // Smooth jump & focus from #contact CTA to builder box
  const jumpBuilder = document.getElementById('jumpBuilder');
  if (jumpBuilder && builderInput) {
    jumpBuilder.addEventListener('click', () => {
      setTimeout(() => builderInput.focus({ preventScroll: true }), 420);
    });
  }

  /* =============================================================
     NOTION-INSPIRED ANIMATED HUB (BEZIER FLOW + W4 HALO + REAL UI)
     ============================================================= */
  const hubCards = [...document.querySelectorAll('.hub-card')];
  const osTiles = [...document.querySelectorAll('.os-tile')];
  const hubOs = document.getElementById('hubOs');
  const faceFeatures = document.getElementById('faceFeatures');
  const hubFace = document.getElementById('hubFace');
  const hubHaloRing = document.getElementById('hubHaloRing');
  const hubPulse = document.getElementById('hubPulse');
  const hubPacket = document.getElementById('hubPacket');
  const hubPacketHalo = document.getElementById('hubPacketHalo');
  const rayActiveIn = document.getElementById('rayActiveIn');
  const rayActiveOut = document.getElementById('rayActiveOut');
  const hubStatusText = document.getElementById('hubStatusText');
  const hubExplainText = document.getElementById('hubExplainText');
  const hubToggle = document.getElementById('hubToggle');
  const hubPauseIcon = document.getElementById('hubPauseIcon');
  const hubPauseText = document.getElementById('hubPauseText');

  const hubRoutes = [
    {
      label: 'Website → Customer View',
      explain: 'New leads reach your team with full inquiry details.',
      tile: 0,
      color: '#c46a57',
      soft: '#faebe6',
      ink: '#963826'
    },
    {
      label: 'Inbox → Follow-ups',
      explain: 'Messages trigger timely replies so warm leads stay engaged.',
      tile: 2,
      color: '#3b56dc',
      soft: '#eaf0fd',
      ink: '#273e8e'
    },
    {
      label: 'Calendar → Operations',
      explain: 'Confirmed slots update your schedule with zero double-booking.',
      tile: 1,
      color: '#6b539e',
      soft: '#f1ecfb',
      ink: '#4a3573'
    },
    {
      label: 'Payments → Operations',
      explain: 'Paid invoices close the job and file the receipt automatically.',
      tile: 1,
      color: '#b58622',
      soft: '#fbf3de',
      ink: '#724f0b'
    },
    {
      label: 'Records → Peace of Mind',
      explain: 'Client notes and daily backups stay organized in one place.',
      tile: 3,
      color: '#1f9d60',
      soft: '#e6f6ed',
      ink: '#0f5c37'
    }
  ];

  let hubPaused = false;
  let hubIndex = 0;
  let hubTimer = 0;
  let hubRaf = 0;
  let haloAngle = 0;

  function triggerHub(idx) {
    const route = hubRoutes[idx] || hubRoutes[0];
    hubCards.forEach((c, i) => {
      const on = i === idx;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', String(on));
    });
    osTiles.forEach((t, i) => t.classList.toggle('is-lit', i === route.tile));

    if (hubOs) {
      hubOs.style.setProperty('--hub-accent', route.color);
      hubOs.style.setProperty('--hub-accent-soft', route.soft);
      hubOs.style.setProperty('--hub-accent-ink', route.ink);
    }
    if (hubPulse) hubPulse.style.setProperty('--hub-accent', route.color);
    if (hubStatusText) hubStatusText.textContent = route.label;
    if (hubExplainText) hubExplainText.textContent = route.explain;

    const rayIn = document.getElementById('rayL' + idx);
    const rayOut = document.getElementById('rayR' + route.tile);
    if (rayActiveIn && rayIn) {
      rayActiveIn.setAttribute('d', rayIn.getAttribute('d'));
      rayActiveIn.setAttribute('stroke', route.color);
    }
    if (rayActiveOut && rayOut) {
      rayActiveOut.setAttribute('d', rayOut.getAttribute('d'));
      rayActiveOut.setAttribute('stroke', route.color);
    }

    const red = isReduced();
    if (red || !hubPacket || !rayIn || !rayOut) {
      if (faceFeatures) faceFeatures.style.transform = '';
      if (hubFace) hubFace.style.transform = '';
      return;
    }

    // Rotate subtle W4 halo ring smoothly toward active step
    haloAngle += 90;
    if (hubHaloRing) hubHaloRing.style.transform = 'rotate(' + haloAngle + 'deg)';

    const lenIn = rayIn.getTotalLength();
    const lenOut = rayOut.getTotalLength();
    cancelAnimationFrame(hubRaf);

    hubPacket.setAttribute('fill', route.color);
    hubPacket.setAttribute('opacity', '1');
    if (hubPacketHalo) {
      hubPacketHalo.setAttribute('fill', route.color);
      hubPacketHalo.setAttribute('opacity', '0.26');
    }
    if (faceFeatures) faceFeatures.style.transform = 'translateX(-5.5px)';
    if (hubFace) hubFace.style.transform = 'rotate(-4deg)';

    let pulsed = false;
    const t0 = performance.now();
    const durIn = 580;
    const durOut = 580;
    const step = ts => {
      const e = ts - t0;
      if (e < durIn) {
        const u = 1 - Math.pow(1 - e / durIn, 2);
        const pt = rayIn.getPointAtLength(lenIn * u);
        hubPacket.setAttribute('cx', pt.x.toFixed(1));
        hubPacket.setAttribute('cy', pt.y.toFixed(1));
        if (hubPacketHalo) {
          hubPacketHalo.setAttribute('cx', pt.x.toFixed(1));
          hubPacketHalo.setAttribute('cy', pt.y.toFixed(1));
        }
        hubRaf = requestAnimationFrame(step);
      } else if (e < durIn + durOut) {
        if (!pulsed && hubPulse) {
          pulsed = true;
          hubPulse.classList.remove('is-ping');
          void hubPulse.offsetWidth;
          hubPulse.classList.add('is-ping');
        }
        if (faceFeatures) faceFeatures.style.transform = 'translateX(5.5px)';
        if (hubFace) hubFace.style.transform = 'rotate(4deg)';
        const u = (e - durIn) / durOut;
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const pt = rayOut.getPointAtLength(lenOut * ease);
        hubPacket.setAttribute('cx', pt.x.toFixed(1));
        hubPacket.setAttribute('cy', pt.y.toFixed(1));
        if (hubPacketHalo) {
          hubPacketHalo.setAttribute('cx', pt.x.toFixed(1));
          hubPacketHalo.setAttribute('cy', pt.y.toFixed(1));
        }
        hubRaf = requestAnimationFrame(step);
      } else {
        hubPacket.setAttribute('opacity', '0');
        if (hubPacketHalo) hubPacketHalo.setAttribute('opacity', '0');
        if (faceFeatures) faceFeatures.style.transform = 'translateX(0)';
        if (hubFace) hubFace.style.transform = 'rotate(0deg)';
      }
    };
    hubRaf = requestAnimationFrame(step);
  }

  function startHubLoop() {
    clearInterval(hubTimer);
    if (hubPaused || isReduced()) return;
    hubTimer = setInterval(() => {
      hubIndex = (hubIndex + 1) % hubCards.length;
      triggerHub(hubIndex);
    }, 3000);
  }

  hubCards.forEach((card, idx) => {
    card.addEventListener('click', () => {
      hubIndex = idx;
      triggerHub(idx);
      startHubLoop();
    });
  });

  if (hubToggle) {
    hubToggle.addEventListener('click', () => {
      hubPaused = !hubPaused;
      hubToggle.setAttribute('aria-pressed', String(hubPaused));
      hubToggle.setAttribute('aria-label', hubPaused ? 'Play ambient flow animation' : 'Pause ambient flow animation');
      if (hubPauseText) hubPauseText.textContent = hubPaused ? 'Play' : 'Pause';
      if (hubPauseIcon) {
        hubPauseIcon.innerHTML = hubPaused
          ? '<path d="M4.6 2.5l9 5.5-9 5.5z"/>'
          : '<rect x="3" y="2.5" width="3.5" height="11" rx="1"/><rect x="9.5" y="2.5" width="3.5" height="11" rx="1"/>';
      }
      if (hubPaused) {
        clearInterval(hubTimer);
        cancelAnimationFrame(hubRaf);
      } else {
        triggerHub(hubIndex);
        startHubLoop();
      }
    });
  }

  /* =============================================================
     STICKY CHAPTER TABS & LIVE INTERACTIVE DEMOS
     ============================================================= */
  function revealStageIfNeeded(mode, triggerEl) {
    if (!stackedMql.matches) return;
    const st = document.querySelector('#' + mode + ' .objectStage');
    if (!st) return;
    const pad = 12;
    const sr = st.getBoundingClientRect();
    const br = triggerEl.getBoundingClientRect();
    if (sr.top >= pad && sr.bottom <= innerHeight - pad) return;
    let delta = 0;
    if (sr.bottom > innerHeight - pad) {
      delta = Math.min(sr.bottom - (innerHeight - pad), Math.max(0, br.top - pad));
    } else if (sr.top < pad) {
      delta = sr.top - pad;
    }
    if (Math.abs(delta) < 4) return;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const target = clamp(scrollY + delta, 0, maxScroll);
    if (Math.abs(target - scrollY) >= 4) {
      scrollTo({ top: target, behavior: isReduced() ? 'auto' : 'smooth' });
    }
  }

  function pulseStage(mode, ms = 900) {
    const st = document.querySelector('#' + mode + ' .objectStage');
    if (!st) return;
    clearTimeout(stageTimers[mode]);
    st.classList.add('is-live');
    stageTimers[mode] = setTimeout(() => st.classList.remove('is-live'), ms);
  }

  const winTitles = {
    design: { web: 'Studio website · Desktop', mobile: 'Studio website · Mobile', brand: 'Brand system · Tokens' },
    engineering: { bookings: 'Workspace · Bookings', approvals: 'Workspace · Approvals', portal: 'Workspace · Client portal' },
    automation: { inquiry: 'Flow · New inquiry', followup: 'Flow · Follow-up', invoice: 'Flow · Invoice sent' },
    reliability: { monitor: 'Watch · Monitoring', backups: 'Watch · Backups', recovery: 'Watch · Recovery' }
  };

  const autoFlows = {
    inquiry: [
      ['Lead submits inquiry', 'Captured from website form or email'],
      ['Slot checked & logged', 'Added to calendar and team view'],
      ['Reply sent with next step', 'Buyer gets an answer right away']
    ],
    followup: [
      ['Quote goes unanswered', 'Timed quietly after your chosen window'],
      ['Friendly check-in drafted', 'Keeps the quote context attached'],
      ['Team alerted if interested', 'Step in only when ready to close']
    ],
    invoice: [
      ['Job marked complete', 'Updates project status immediately'],
      ['Invoice sent automatically', 'Matched to the agreed quote & scope'],
      ['Receipt filed on payment', 'Accounting stays current without chasing']
    ]
  };

  const zfSteps = [...document.querySelectorAll('#zapFlow .zf-step')];
  let flowTimers = [];

  function runZapFlow() {
    while (flowTimers.length) clearTimeout(flowTimers.pop());
    const st = document.getElementById('automationstatus');
    zfSteps.forEach((s, i) => {
      s.classList.toggle('is-done', i === 0);
      s.classList.remove('is-now');
    });
    if (isReduced()) {
      zfSteps.forEach(s => s.classList.add('is-done'));
      st.textContent = 'All 3 workflow steps completed.';
      return;
    }
    st.textContent = 'Running workflow step by step…';
    [1, 2].forEach((idx, n) => {
      flowTimers.push(setTimeout(() => {
        zfSteps[idx].classList.add('is-done', 'is-now');
        if (idx === 2) {
          st.textContent = 'Workflow completed smoothly.';
          flowTimers.push(setTimeout(() => zfSteps.forEach(s => s.classList.remove('is-now')), 600));
        }
      }, 420 * (n + 1)));
    });
  }

  document.querySelectorAll('[data-tab-group]').forEach(tab => {
    tab.addEventListener('click', () => {
      const grp = tab.dataset.tabGroup;
      const key = tab.dataset.tab;
      document.querySelectorAll('[data-tab-group="' + grp + '"]').forEach(t => {
        const on = t === tab;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-selected', String(on));
      });
      document.querySelectorAll('[data-pane-group="' + grp + '"]').forEach(p => {
        const on = p.dataset.pane === key;
        p.hidden = !on;
        p.classList.toggle('is-on', on);
      });
      const titleEl = document.getElementById(grp + 'WinTitle');
      if (titleEl && winTitles[grp]?.[key]) titleEl.textContent = winTitles[grp][key];
      const statusEl = document.getElementById(grp + 'status');
      if (statusEl) statusEl.textContent = 'Viewing ' + tab.textContent + '.';

      if (grp === 'automation' && autoFlows[key]) {
        autoFlows[key].forEach((pair, i) => {
          document.getElementById('zfT' + i).textContent = pair[0];
          document.getElementById('zfS' + i).textContent = pair[1];
        });
        runZapFlow();
      }
      pulseStage(grp);
      revealStageIfNeeded(grp, tab);
    });
  });

  // Engineering interactive Approve button
  document.querySelectorAll('[data-approve]').forEach(btn => {
    btn.addEventListener('click', () => {
      const done = btn.classList.toggle('is-done');
      btn.textContent = done ? 'Approved' : 'Approve';
      document.getElementById('engineeringstatus').textContent = done
        ? 'Quote approved and customer notified (sample).'
        : 'Approval reset.';
    });
  });

  // Automation Run button
  const runFlowBtn = document.getElementById('runFlowBtn');
  if (runFlowBtn) {
    runFlowBtn.addEventListener('click', () => {
      revealStageIfNeeded('automation', runFlowBtn);
      pulseStage('automation', 1100);
      runZapFlow();
    });
  }

  // Reliability Simulate issue -> Restored demo
  const simIssueBtn = document.getElementById('simIssueBtn');
  let relTimers = [];
  if (simIssueBtn) {
    simIssueBtn.addEventListener('click', () => {
      while (relTimers.length) clearTimeout(relTimers.pop());
      // Ensure monitoring tab visible
      const monTab = document.querySelector('[data-tab-group="reliability"][data-tab="monitor"]');
      if (monTab && !monTab.classList.contains('is-on')) monTab.click();
      revealStageIfNeeded('reliability', simIssueBtn);
      pulseStage('reliability', 1700);
      const rowBadge = document.querySelector('[data-rel="1"] .r-state');
      const statusEl = document.getElementById('reliabilitystatus');
      if (!rowBadge) return;
      if (isReduced()) {
        statusEl.textContent = 'Issue detected and restored cleanly (sample).';
        return;
      }
      rowBadge.className = 'r-state r-warn';
      rowBadge.innerHTML = '<i aria-hidden="true"></i>Recovering';
      statusEl.textContent = 'Stall detected — rolling back…';
      relTimers.push(setTimeout(() => {
        rowBadge.className = 'r-state r-ok';
        rowBadge.innerHTML = '<i aria-hidden="true"></i>Restored';
        statusEl.textContent = 'Restored cleanly before customers notice (sample).';
      }, 1150));
    });
  }

  reducedMql.addEventListener?.('change', () => {
    if (isReduced()) {
      clearInterval(hubTimer);
      cancelAnimationFrame(hubRaf);
      revealEls.forEach(el => el.classList.add('is-in'));
    } else {
      startHubLoop();
    }
    read();
  });

  addEventListener('scroll', read, { passive: true });
  addEventListener('resize', onResize);
  addEventListener('blur', releaseHold);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseHold();
  });

  requestAnimationFrame(() => {
    onResize();
    if (!isReduced()) {
      triggerHub(0);
      startHubLoop();
    }
  });
})();
