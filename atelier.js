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
     CLAY-INSPIRED INTERACTIVE "WHAT DO YOU WANT TO BUILD?" BOX
     ============================================================= */
  const builderForm = document.getElementById('builderForm');
  const builderInput = document.getElementById('builderInput');
  const builderResult = document.getElementById('builderResult');
  const brTitle = document.getElementById('brTitle');
  const brSummary = document.getElementById('brSummary');
  const brSteps = document.getElementById('brSteps');
  const brLink = document.getElementById('brLink');
  const chipBtns = [...document.querySelectorAll('.chip-btn')];

  const plans = {
    design: {
      title: 'Start with Design & Clarity',
      summary: 'Turn scattered ideas into a calm, distinctive website your customers understand right away.',
      steps: [['01 / SHAPE', 'Clarify message & key flows'], ['02 / PREVIEW', 'Design desktop & mobile screens'], ['03 / TEST', 'Refine hierarchy before build']],
      href: '#design',
      cta: 'Explore 01 / Design'
    },
    engineering: {
      title: 'Build a Real Working System',
      summary: 'Replace fragile manual handoffs with a custom booking, approval or client portal built around your team.',
      steps: [['01 / MAP', 'Connect front desk to back office'], ['02 / BUILD', 'Create clean reliable workflows'], ['03 / HANDOVER', 'Keep it simple for your staff']],
      href: '#engineering',
      cta: 'Explore 02 / Engineering'
    },
    automation: {
      title: 'Put Routine Work on Autopilot',
      summary: 'Connect your inbox, calendar and invoices so repetitive confirmations and follow-ups send themselves.',
      steps: [['01 / TRIGGER', 'Capture every inquiry once'], ['02 / ROUTE', 'Update calendar & team view'], ['03 / CONFIRM', 'Send timely replies automatically']],
      href: '#automation',
      cta: 'Explore 03 / Automation'
    },
    reliability: {
      title: 'Keep Everything Open & Protected',
      summary: 'Add quiet monitoring, separate backups and clear recovery steps so issues get handled calmly.',
      steps: [['01 / WATCH', 'Spot stalls before customers call'], ['02 / BACKUP', 'Store clean separate snapshots'], ['03 / RECOVER', 'Restore quickly when needed']],
      href: '#reliability',
      cta: 'Explore 04 / Reliability'
    }
  };

  function detectPlan(text) {
    const t = text.toLowerCase();
    if (/monitor|backup|recover|uptime|safe|protect|24\/7|watch|outage/.test(t)) return 'reliability';
    if (/automat|follow|reminder|invoice|email|reply|inbox|workflow|message/.test(t)) return 'automation';
    if (/book|portal|dashboard|sheet|spreadsheet|app|system|crm|approv|build/.test(t)) return 'engineering';
    return 'design';
  }

  function showPlan(key) {
    const p = plans[key] || plans.design;
    brTitle.textContent = p.title;
    brSummary.textContent = p.summary;
    brSteps.innerHTML = p.steps.map(s => '<div class="br-step"><b>' + s[0] + '</b>' + s[1] + '</div>').join('');
    brLink.href = p.href;
    brLink.innerHTML = p.cta + ' <span aria-hidden="true">+</span>';
    builderResult.hidden = false;
    chipBtns.forEach(c => c.classList.toggle('is-active', c.dataset.pick === key));
  }

  chipBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      builderInput.value = btn.dataset.prompt;
      showPlan(btn.dataset.pick);
    });
  });

  if (builderForm) {
    builderForm.addEventListener('submit', e => {
      e.preventDefault();
      const val = builderInput.value.trim();
      showPlan(detectPlan(val || 'design website'));
    });
    builderInput.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        builderForm.requestSubmit?.() || builderForm.dispatchEvent(new Event('submit', { cancelable: true }));
      }
    });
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
      explain: 'Inquiries land in Customer View with context ready.',
      tile: 0,
      color: '#c46a57',
      soft: '#faebe6',
      ink: '#963826'
    },
    {
      label: 'Inbox → Follow-ups',
      explain: 'Messages trigger calm confirmations and check-ins.',
      tile: 2,
      color: '#3b56dc',
      soft: '#eaf0fd',
      ink: '#273e8e'
    },
    {
      label: 'Calendar → Operations',
      explain: 'Bookings update your team schedule automatically.',
      tile: 1,
      color: '#6b539e',
      soft: '#f1ecfb',
      ink: '#4a3573'
    },
    {
      label: 'Payments → Operations',
      explain: 'Paid invoices update jobs and file receipts cleanly.',
      tile: 1,
      color: '#b58622',
      soft: '#fbf3de',
      ink: '#724f0b'
    },
    {
      label: 'Records → Peace of Mind',
      explain: 'Notes and clean backups stay organized quietly.',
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
    design: { web: 'yourbusiness.com — desktop', mobile: 'yourbusiness.com — mobile', brand: 'brand tokens — system' },
    engineering: { bookings: 'workspace — bookings', approvals: 'workspace — approvals', portal: 'workspace — client portal' },
    automation: { inquiry: 'flow — new inquiry', followup: 'flow — follow-up', invoice: 'flow — invoice sent' },
    reliability: { monitor: 'watch — monitoring', backups: 'watch — backups', recovery: 'watch — recovery' }
  };

  const autoFlows = {
    inquiry: [
      ['When a customer sends a message', 'Captured from website form or email'],
      ['Log details & check availability', 'Added cleanly to calendar and team view'],
      ['Send a clear confirmation', 'Customer gets next steps immediately']
    ],
    followup: [
      ['After an unanswered quote', 'Waiting quietly for the right time'],
      ['Draft a friendly check-in', 'Matches your tone and booking context'],
      ['Notify team only if needed', 'Keeps your inbox calm and focused']
    ],
    invoice: [
      ['When work is marked complete', 'Updates job status automatically'],
      ['Prepare & send the invoice', 'Matched to agreed scope and details'],
      ['File receipt & update records', 'Everything tidy in one place']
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
      st.textContent = 'Illustrative preview — all 3 workflow steps completed.';
      return;
    }
    st.textContent = 'Illustrative preview — running workflow step by step…';
    [1, 2].forEach((idx, n) => {
      flowTimers.push(setTimeout(() => {
        zfSteps[idx].classList.add('is-done', 'is-now');
        if (idx === 2) {
          st.textContent = 'Illustrative preview — workflow completed smoothly.';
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
      if (statusEl) statusEl.textContent = 'Illustrative preview — viewing ' + tab.textContent + '.';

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
        ? 'Illustrative preview — quote approved and customer notified.'
        : 'Illustrative preview — approval reset.';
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
        statusEl.textContent = 'Illustrative preview — issue detected and restored cleanly.';
        return;
      }
      rowBadge.className = 'r-state r-warn';
      rowBadge.innerHTML = '<i aria-hidden="true"></i>Recovering';
      statusEl.textContent = 'Illustrative preview — stall detected, rolling back…';
      relTimers.push(setTimeout(() => {
        rowBadge.className = 'r-state r-ok';
        rowBadge.innerHTML = '<i aria-hidden="true"></i>Restored';
        statusEl.textContent = 'Illustrative preview — restored cleanly before customers notice.';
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
