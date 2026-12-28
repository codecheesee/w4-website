(() => {
  'use strict';

  const P = window.W4Planner;
  const canvas = document.getElementById('reportCanvas');
  const modeTabs = [...document.querySelectorAll('.m-tab')];
  const reportCmd = document.getElementById('reportCmd');
  const reportInput = document.getElementById('reportInput');
  const copySummaryBtn = document.getElementById('copySummaryBtn');
  const copyLinkBtn = document.getElementById('copyLinkBtn');
  const utilMsg = document.getElementById('utilMsg');
  const leadForm = document.getElementById('leadForm');
  const leadEmail = document.getElementById('leadEmail');
  const leadNote = document.getElementById('leadNote');
  const leadHint = document.getElementById('leadHint');
  const leadSubmitBtn = document.getElementById('leadSubmitBtn');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  const VALID_MODES = new Set(['site_audit', 'time_leak', 'launch_check', 'seo_ai', 'reliability', 'guided']);
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { mode: 'site_audit', query: '', domain: null, subtype: 'website', dns: null };
    }
    const mode = VALID_MODES.has(raw.mode) ? raw.mode : 'site_audit';
    const domain = typeof raw.domain === 'string' && raw.domain.trim() ? raw.domain.trim() : null;
    const query = typeof raw.query === 'string' ? raw.query : '';
    const subtype = typeof raw.subtype === 'string' ? raw.subtype : 'website';
    let dns = null;
    if (raw.dns && typeof raw.dns === 'object' && !Array.isArray(raw.dns) && Array.isArray(raw.dns.checks)) {
      dns = {
        ...raw.dns,
        domain: typeof raw.dns.domain === 'string' ? raw.dns.domain : (domain || ''),
        source: raw.dns.source === 'live-dns' ? 'live-dns' : 'unavailable',
        score: raw.dns.source === 'live-dns' && typeof raw.dns.score === 'number' && Number.isFinite(raw.dns.score) ? raw.dns.score : null,
        checks: raw.dns.checks.filter(c => c && typeof c === 'object'),
        topIssues: Array.isArray(raw.dns.topIssues) ? raw.dns.topIssues.filter(x => typeof x === 'string') : [],
        mxRecords: Array.isArray(raw.dns.mxRecords) ? raw.dns.mxRecords.filter(x => typeof x === 'string') : [],
        spfRecord: typeof raw.dns.spfRecord === 'string' ? raw.dns.spfRecord : '',
        dmarcRecord: typeof raw.dns.dmarcRecord === 'string' ? raw.dns.dmarcRecord : '',
        registrar: typeof raw.dns.registrar === 'string' ? raw.dns.registrar : null,
        expiryDate: typeof raw.dns.expiryDate === 'string' ? raw.dns.expiryDate : null
      };
    }
    return { ...raw, mode, query, domain, subtype, dns };
  }

  let state = normalizeState(P.decodeState(location.hash));

  let latestSummaryText = '';

  const LAUNCH_CHECKLISTS = {
    booking: [
      ['Clear mobile service & pricing overview', 'Visitors understand what you offer and book without calling.'],
      ['One-tap calendar slot picker', 'Real availability removes back-and-forth messaging.'],
      ['Instant confirmation message', 'Automated email or WhatsApp reply confirms time and address.'],
      ['Pre-appointment reminder', 'Reduces missed slots and last-minute no-shows.'],
      ['Trust signals near the CTA', 'Real photos, policies, or verified reviews right by Book Now.'],
      ['Separate backups & uptime watch', 'Booking form alerts fire immediately if anything stalls.']
    ],
    store: [
      ['Fast mobile product pages', 'Images sized cleanly so buyers do not drop off on cellular.'],
      ['Simple cart & checkout flow', 'Minimal steps and trusted local payment methods.'],
      ['Clear delivery & return policy', 'Removes hesitation before the final pay button.'],
      ['Automated order receipt & tracking', 'Cuts down “where is my order?” messages.'],
      ['Abandoned-cart or inquiry recovery', 'Gentle follow-up catches undecided shoppers.'],
      ['Checkout monitoring & backups', 'Catches payment or stock sync issues early.']
    ],
    website: [
      ['Outcome-led headline above the fold', 'Explains who you help and what improves in under 5 seconds.'],
      ['Thumb-friendly mobile layout', 'Readable type and comfortable tap targets on phones.'],
      ['Clear single primary call to action', 'Guides ready visitors straight to inquiry or booking.'],
      ['Verified proof or real work preview', 'Shows real capability without generic stock claims.'],
      ['Fast reply & follow-up workflow', 'New inquiries reach the right person with context ready.'],
      ['HTTPS, SEO metadata & daily backups', 'Search basics and quiet reliability in place from day one.']
    ]
  };

  const SEO_AI_ITEMS = [
    ['Mobile load & Core Web Vitals', 'Fast first paint and zero layout shift keep mobile buyers reading.'],
    ['Unique title & meta description', 'Helps Google display a clear click-worthy summary.'],
    ['Clean heading & semantic HTML', 'Assists both screen readers and AI crawlers parsing the page.'],
    ['robots.txt allows search & AI bots', 'Confirms GPTBot, ClaudeBot and PerplexityBot are not blocked.'],
    ['Canonical URL & sitemap.xml', 'Prevents duplicate pages from splitting search authority.'],
    ['Direct factual answers on key pages', 'Clear scope, services and FAQs earn citations in AI answers.']
  ];

  const RELIABILITY_ITEMS = [
    ['Critical work depends on one spreadsheet', 'Single copy or formula breaks silently corrupt client data.'],
    ['Manual copy-pasting between tools', 'Lost leads and duplicated invoices grow linearly with volume.'],
    ['No automated off-site backups', 'Recovery after a bad update or hack becomes slow and expensive.'],
    ['No alerts when forms or site stall', 'You only discover outages after customers message to complain.'],
    ['Shared main hosting or domain passwords', 'No clear audit trail or safe handover when staff change.']
  ];

  function persistHash() {
    const encoded = P.encodeState(state);
    if (encoded) history.replaceState(null, '', '#' + encoded);
  }

  function syncModeTabs() {
    modeTabs.forEach(btn => btn.classList.toggle('is-on', btn.dataset.mode === state.mode));
  }

  function scoreRingHtml(value, label, pct, toneClass, idAttr) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    return `<div class="score-pill${toneClass ? ' ' + toneClass : ''}"${idAttr ? ' id="' + idAttr + '"' : ''}>
      <strong>${esc(value)}</strong>
      <span class="sp-lbl">${esc(label)}</span>
      <span class="sp-bar" aria-hidden="true"><i style="width:${clamped.toFixed(1)}%"></i></span>
    </div>`;
  }

  function rawRecordSnippet(id, dns) {
    if (!dns) return '';
    if (id === 'mx' && Array.isArray(dns.mxRecords) && dns.mxRecords.length) return dns.mxRecords.join('\n');
    if (id === 'spf' && typeof dns.spfRecord === 'string' && dns.spfRecord) return dns.spfRecord;
    if (id === 'dmarc' && typeof dns.dmarcRecord === 'string' && dns.dmarcRecord) return dns.dmarcRecord;
    if (id === 'rdap' && (dns.registrar || dns.expiryDate)) {
      return [dns.registrar ? 'Registrar: ' + dns.registrar : '', dns.expiryDate ? 'Expires: ' + dns.expiryDate : ''].filter(Boolean).join('\n');
    }
    return '';
  }

  function renderNextSteps(steps) {
    return `<div class="r-actions"><h2>Recommended next steps</h2><ol class="r-steps">${steps.map((s, i) => `<li><b>STEP 0${i + 1}</b>${esc(s)}</li>`).join('')}</ol></div>`;
  }

  function renderGuided() {
    latestSummaryText = 'W4 Diagnostic Hub — Choose a starting check: Live Site & Mail Audit, Time-Leak Calculator, or Launch Readiness Check.';
    canvas.innerHTML = `
      <div class="r-head">
        <div>
          <span class="r-micro">QUICK FINDER</span>
          <h1>Where should we start?</h1>
          <p class="r-sub">${state.query ? `You wrote “${esc(state.query)}”. ` : ''}Pick the closest starting point below to open the right diagnostic tool.</p>
        </div>
      </div>
      <div class="guide-grid">
        <button type="button" class="guide-btn" data-jump="site_audit"><strong>I already have a website</strong><span>Run a live DNS &amp; mail health audit on your domain.</span></button>
        <button type="button" class="guide-btn" data-jump="time_leak"><strong>We waste hours on manual work</strong><span>Estimate monthly time reclaimed by automating follow-ups.</span></button>
        <button type="button" class="guide-btn" data-jump="launch_check"><strong>I am building something new</strong><span>Score a 6-point conversion &amp; launch readiness checklist.</span></button>
      </div>`;
    canvas.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => switchMode(b.dataset.jump)));
  }

  let renderSeq = 0;

  async function renderSiteAudit(seoMode, seq) {
    const title = seoMode ? 'Speed, SEO & AI-Visibility Audit' : 'Live Website & Mail Audit';
    if (!state.domain && !seoMode) {
      latestSummaryText = 'W4 Website & Mail Audit — Enter a domain above to check MX, SPF, DMARC and RDAP registration live.';
      canvas.innerHTML = `
        <div class="r-head">
          <div><span class="r-micro">${seoMode ? 'SEARCH & AI VISIBILITY' : 'WEBSITE, MAIL & TRUST'}</span><h1>${title}</h1>
          <p class="r-sub">Enter any business domain in the bar above (for example <strong>shoris.tech</strong>) to run real live DNS, mail authentication, and registration checks directly from your browser.</p></div>
        </div>
        <div class="r-note">Zero email gate. Checks MX, SPF, DMARC and public RDAP expiration in seconds.</div>`;
      return;
    }

    if (state.domain && !state.dns) {
      canvas.innerHTML = `
        <div class="r-head"><div><span class="r-micro">RUNNING LIVE CHECK</span><h1>Checking ${esc(state.domain)}…</h1>
        <p class="r-sub">Querying MX, SPF, DMARC records and public RDAP registration.</p></div></div>`;
      const result = await P.runLiveDomainCheck(state.domain);
      if (seq !== renderSeq) return;
      state.dns = result;
      persistHash();
    }

    const dns = state.dns;
    const isLiveDns = Boolean(dns && dns.source === 'live-dns');
    let scoreHtml = '';
    let dnsHtml = '';
    if (dns) {
      const cls = dns.score === null ? '' : (dns.score >= 80 ? '' : (dns.score >= 50 ? 'is-warn' : 'is-fail'));
      scoreHtml = isLiveDns && dns.score !== null ? scoreRingHtml(dns.score, 'Mail & DNS', dns.score, cls) : '';
      dnsHtml = `<div class="r-grid">${dns.checks.map(c => {
        const raw = rawRecordSnippet(c.id, dns);
        const detailHtml = raw
          ? `<details class="dr-details"><summary>Inspect live record</summary><pre class="dr-code">${esc(raw)}</pre></details>`
          : '';
        return `<div class="chk-row">
          <div class="chk-body">
            <div class="chk-top"><strong>${esc(c.label)}</strong><span class="st-tag st-${esc(c.status)}">${esc(c.value)}</span></div>
            <p class="chk-note">${esc(c.note)}</p>
          </div>${detailHtml}
        </div>`;
      }).join('')}</div>`;
    }

    let checklistHtml = '';
    if (seoMode) {
      checklistHtml = `<div class="r-actions"><h2>SEO &amp; AI-visibility readiness checklist</h2>
        <div class="cl-list" id="seoList">${SEO_AI_ITEMS.map((it, i) => `
          <label class="cl-item"><input type="checkbox" data-seo="${i}"><div><strong>${esc(it[0])}</strong><small>${esc(it[1])}</small></div></label>`).join('')}
        </div></div>`;
    }

    const workerNote = window.W4_AUDIT_API
      ? 'Full mobile PageSpeed Insights & HTML checks are connected via the live audit API.'
      : (dns && !isLiveDns
        ? 'Your browser or network blocked the live DoH DNS lookup. No fabricated score was generated — run the check again above once online or use the checklist below.'
        : 'DNS mail and domain registration checks above ran live in your browser. Share this report below if you would like a full mobile speed and HTML review.');

    const topIssues = Array.isArray(dns?.topIssues) ? dns.topIssues : [];
    latestSummaryText = dns
      ? (isLiveDns
        ? `W4 ${title} for ${dns.domain} — Mail & DNS score: ${dns.score ?? 'N/A'}/100. ` + (topIssues.length ? 'Issues: ' + topIssues.join(' | ') : 'MX/SPF/DMARC look healthy.')
        : `W4 ${title} for ${dns.domain} — Live DNS lookup unavailable from this network.`)
      : `W4 ${title} — Reviewing Core Web Vitals, metadata, robots.txt and AI crawler readiness.`;

    canvas.innerHTML = `
      <div class="r-head">
        <div>
          <span class="r-micro">${seoMode ? 'SEARCH & AI VISIBILITY' : 'LIVE DNS & DOMAIN AUDIT'}</span>
          <h1>${dns ? esc(dns.domain) : title}</h1>
          <p class="r-sub">${dns ? (isLiveDns ? 'Real-time mail authentication and domain health check performed directly in your browser.' : 'Live DNS endpoints were unreachable from this network — retry above when connected.') : 'Tick what your site already has to spot visibility gaps across Google and AI assistants.'}</p>
        </div>
        ${scoreHtml}
      </div>
      ${dnsHtml}
      ${checklistHtml}
      <div class="r-note">${esc(workerNote)}</div>
      ${renderNextSteps([
        topIssues.length ? 'Fix any missing SPF or DMARC record so quotes and replies avoid spam.' : 'Keep DNS authentication policies strict and review renewal dates.',
        'Measure mobile Core Web Vitals (LCP, INP, CLS) on a real phone connection.',
        'Ensure key landing pages expose clear headings, metadata and open AI-crawler access.'
      ])}`;

    if (seoMode) {
      canvas.querySelectorAll('.cl-item input').forEach(cb => {
        cb.addEventListener('change', () => cb.closest('.cl-item').classList.toggle('is-checked', cb.checked));
      });
    }
  }

  function renderTimeLeak() {
    let curr = state.curr === 'USD' ? 'USD' : 'INR';
    let inquiries = Number(state.inq) >= 5 && Number(state.inq) <= 250 ? Number(state.inq) : 40;
    let mins = Number(state.mins) >= 3 && Number(state.mins) <= 45 ? Number(state.mins) : 12;
    const rateCfg = () => curr === 'USD' ? { min: 10, max: 200, step: 5, def: 40 } : { min: 100, max: 3000, step: 50, def: 500 };
    let rate = (() => {
      const rc = rateCfg();
      const n = Number(state.rate);
      return Number.isFinite(n) && n >= rc.min && n <= rc.max ? n : rc.def;
    })();

    function update(syncHash) {
      const weeklyHours = (inquiries * mins) / 60;
      const monthlyHours = Math.round(weeklyHours * 4.33);
      const reclaimableHours = Math.round(monthlyHours * 0.65);
      const sym = curr === 'INR' ? '₹' : '$';
      const cost = reclaimableHours * rate;
      const fmtCost = sym + cost.toLocaleString(curr === 'INR' ? 'en-IN' : 'en-US');
      const pct = Math.min(100, Math.round((reclaimableHours / 120) * 100));

      canvas.querySelector('#calcHours').textContent = `${reclaimableHours} hrs / mo`;
      canvas.querySelector('#calcCost').textContent = `≈ ${fmtCost} / month in team time (estimate)`;
      canvas.querySelector('#calcBar').style.width = Math.max(8, pct) + '%';
      canvas.querySelector('#lblInq').textContent = inquiries;
      canvas.querySelector('#lblMin').textContent = mins + ' min';
      canvas.querySelector('#lblRate').textContent = sym + rate + '/hr';
      latestSummaryText = `W4 Time-Leak Estimate — ~${reclaimableHours} hrs/month (${fmtCost}/month) across ${inquiries} weekly inquiries at ${mins} min manual follow-up each. Editable estimate (65% automatable routine work).`;
      if (syncHash) {
        state.inq = inquiries;
        state.mins = mins;
        state.rate = rate;
        state.curr = curr;
        persistHash();
      }
    }

    const rc = rateCfg();
    canvas.innerHTML = `
      <div class="r-head">
        <div>
          <span class="r-micro">WORKFLOW &amp; AUTOMATION ESTIMATE</span>
          <h1>Time-Leak &amp; Automation Calculator</h1>
          <p class="r-sub">Adjust the sliders to reflect your team. Estimates assume 65% of repetitive confirmations, routing and reminders can run automatically.</p>
        </div>
      </div>
      <div class="calc-layout">
        <div class="slider-list">
          <div class="curr-toggle" role="group" aria-label="Currency">
            <button type="button" data-c="INR" class="${curr === 'INR' ? 'is-on' : ''}">INR (₹)</button>
            <button type="button" data-c="USD" class="${curr === 'USD' ? 'is-on' : ''}">USD ($)</button>
          </div>
          <div class="sl-row">
            <label for="slInq">Weekly inquiries / orders <b id="lblInq">${inquiries}</b></label>
            <input id="slInq" type="range" min="5" max="250" step="5" value="${inquiries}">
          </div>
          <div class="sl-row">
            <label for="slMin">Manual minutes spent per follow-up <b id="lblMin">${mins} min</b></label>
            <input id="slMin" type="range" min="3" max="45" step="1" value="${mins}">
          </div>
          <div class="sl-row">
            <label for="slRate">Estimated team hourly cost <b id="lblRate">${curr === 'INR' ? '₹' : '$'}${rate}/hr</b></label>
            <input id="slRate" type="range" min="${rc.min}" max="${rc.max}" step="${rc.step}" value="${rate}">
          </div>
        </div>
        <div class="calc-out">
          <div class="calc-big"><strong id="calcHours">0 hrs / mo</strong><span id="calcCost">Editable estimate</span></div>
          <div class="calc-bar"><i id="calcBar" style="width:40%"></i></div>
          <p class="chk-note">Transparent estimate based solely on your inputs — not a guaranteed savings claim.</p>
        </div>
      </div>
      ${renderNextSteps([
        'Capture every inquiry once from website, email or WhatsApp into one queue.',
        'Automate instant confirmations and scheduled quote follow-ups.',
        'Keep human review on pricing and sensitive customer replies.'
      ])}`;

    const slInq = canvas.querySelector('#slInq');
    const slMin = canvas.querySelector('#slMin');
    const slRate = canvas.querySelector('#slRate');
    slInq.addEventListener('input', () => { inquiries = +slInq.value; update(true); });
    slMin.addEventListener('input', () => { mins = +slMin.value; update(true); });
    slRate.addEventListener('input', () => { rate = +slRate.value; update(true); });
    canvas.querySelectorAll('[data-c]').forEach(btn => {
      btn.addEventListener('click', () => {
        curr = btn.dataset.c;
        canvas.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('is-on', b === btn));
        const nextRc = rateCfg();
        slRate.min = nextRc.min; slRate.max = nextRc.max; slRate.step = nextRc.step;
        rate = nextRc.def; slRate.value = nextRc.def;
        update(true);
      });
    });
    update(false);
  }

  function renderLaunchCheck() {
    const type = LAUNCH_CHECKLISTS[state.subtype] ? state.subtype : 'website';
    const items = LAUNCH_CHECKLISTS[type];
    const checked = new Set();

    function refresh() {
      const pct = Math.round((checked.size / items.length) * 100);
      const pill = canvas.querySelector('#launchScore');
      pill.querySelector('strong').textContent = pct + '%';
      pill.className = 'score-pill' + (pct >= 80 ? '' : (pct >= 45 ? ' is-warn' : ' is-fail'));
      const bar = pill.querySelector('.sp-bar i');
      if (bar) bar.style.width = pct + '%';
      latestSummaryText = `W4 Launch Readiness Check (${type}) — ${checked.size}/${items.length} ready (${pct}%). Missing: ${items.filter((_, i) => !checked.has(i)).map(x => x[0]).join(', ') || 'None'}.`;
    }

    canvas.innerHTML = `
      <div class="r-head">
        <div>
          <span class="r-micro">CONVERSION &amp; LAUNCH READINESS</span>
          <h1>${type === 'booking' ? 'Booking Site Launch Check' : (type === 'store' ? 'Online Store Launch Check' : 'Website Conversion Check')}</h1>
          <p class="r-sub">Tick what you already have in place to see the biggest gaps before investing in traffic.</p>
        </div>
        ${scoreRingHtml('0%', 'Ready', 0, 'is-fail', 'launchScore')}
      </div>
      <div class="cl-list">${items.map((it, i) => `
        <label class="cl-item"><input type="checkbox" data-i="${i}"><div><strong>${esc(it[0])}</strong><small>${esc(it[1])}</small></div></label>`).join('')}
      </div>
      ${renderNextSteps([
        'Lock the mobile CTA and core offer copy before polishing extra visuals.',
        'Connect forms, booking or checkout straight to automated confirmations.',
        'Verify backups, HTTPS and tracking before sending paid or organic traffic.'
      ])}`;

    canvas.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        const i = +cb.dataset.i;
        if (cb.checked) checked.add(i); else checked.delete(i);
        cb.closest('.cl-item').classList.toggle('is-checked', cb.checked);
        refresh();
      });
    });
    refresh();
  }

  function renderReliability() {
    const risks = new Set();
    function refresh() {
      const score = Math.max(0, 100 - risks.size * 20);
      const pill = canvas.querySelector('#relScore');
      pill.querySelector('strong').textContent = score;
      pill.className = 'score-pill' + (score >= 80 ? '' : (score >= 40 ? ' is-warn' : ' is-fail'));
      const bar = pill.querySelector('.sp-bar i');
      if (bar) bar.style.width = score + '%';
      latestSummaryText = `W4 Reliability Risk Check — Resilience score: ${score}/100. Active risks: ${RELIABILITY_ITEMS.filter((_, i) => risks.has(i)).map(x => x[0]).join(', ') || 'None selected'}.`;
    }

    canvas.innerHTML = `
      <div class="r-head">
        <div>
          <span class="r-micro">SYSTEMS &amp; SAFETY CHECK</span>
          <h1>Systems &amp; Reliability Risk Audit</h1>
          <p class="r-sub">Tick every risk that currently applies to your business to calculate your resilience score.</p>
        </div>
        ${scoreRingHtml('100', 'Resilience', 100, '', 'relScore')}
      </div>
      <div class="cl-list">${RELIABILITY_ITEMS.map((it, i) => `
        <label class="cl-item"><input type="checkbox" data-i="${i}"><div><strong>${esc(it[0])}</strong><small>${esc(it[1])}</small></div></label>`).join('')}
      </div>
      ${renderNextSteps([
        'Move single-point spreadsheets into one shared workspace with role access.',
        'Enable automated off-site backups and confirm a clean restore test.',
        'Switch shared passwords to scoped collaborator invites with alerts enabled.'
      ])}`;

    canvas.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        const i = +cb.dataset.i;
        if (cb.checked) risks.add(i); else risks.delete(i);
        cb.closest('.cl-item').classList.toggle('is-checked', cb.checked);
        refresh();
      });
    });
    refresh();
  }

  function renderCurrent() {
    const seq = ++renderSeq;
    syncModeTabs();
    canvas.dataset.mode = state.mode;
    if (state.mode === 'site_audit') return renderSiteAudit(false, seq);
    if (state.mode === 'seo_ai') return renderSiteAudit(true, seq);
    if (state.mode === 'time_leak') return renderTimeLeak();
    if (state.mode === 'launch_check') return renderLaunchCheck();
    if (state.mode === 'reliability') return renderReliability();
    return renderGuided();
  }

  function switchMode(mode) {
    state.mode = mode;
    persistHash();
    renderCurrent();
  }

  modeTabs.forEach(btn => btn.addEventListener('click', () => switchMode(btn.dataset.mode)));

  reportCmd.addEventListener('submit', async e => {
    e.preventDefault();
    const det = P.detect(reportInput.value);
    state = { mode: det.mode, query: det.query, domain: det.domain, subtype: det.subtype, dns: null };
    persistHash();
    await renderCurrent();
  });

  let utilMsgTimer = 0;
  function flashUtil(text) {
    utilMsg.textContent = text;
    clearTimeout(utilMsgTimer);
    utilMsgTimer = setTimeout(() => { utilMsg.textContent = ''; }, 2400);
  }

  copySummaryBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(latestSummaryText + '\nReport: ' + location.href);
      flashUtil('Summary copied');
    } catch {
      flashUtil('Copy unavailable');
    }
  });

  copyLinkBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      flashUtil('Link copied');
    } catch {
      flashUtil('Copy unavailable');
    }
  });

  leadForm.addEventListener('submit', async e => {
    e.preventDefault();
    const email = leadEmail.value.trim();
    const note = leadNote.value.trim();
    if (!email) return;

    const api = window.W4_AUDIT_API || '';
    if (api) {
      leadSubmitBtn.disabled = true;
      leadSubmitBtn.textContent = 'Sending…';
      let sent = false;
      try {
        const res = await fetch(api.replace(/\/$/, '') + '/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, note, domain: state.domain, mode: state.mode, summary: latestSummaryText })
        });
        if (res.ok) {
          sent = true;
          leadHint.textContent = 'Received — thank you. We will review your report and reply shortly.';
          leadSubmitBtn.textContent = 'Sent ✓';
          return;
        }
      } catch {
        // Fallback cleanly to mailto
      } finally {
        if (!sent) {
          leadSubmitBtn.disabled = false;
          leadSubmitBtn.textContent = 'Send this summary to W4 →';
        }
      }
    }

    const recipient = window.W4_CONTACT_EMAIL || '';
    const subject = encodeURIComponent(`W4 Diagnostic Review${state.domain ? ' — ' + state.domain : ''}`);
    const body = encodeURIComponent(`From: ${email}\nNote: ${note || '—'}\n\n${latestSummaryText}\n\nReport link: ${location.href}`);
    location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
    leadHint.textContent = 'Draft opened in your email app (set window.W4_CONTACT_EMAIL or Cloudflare Worker to automate).';
  });

  addEventListener('hashchange', () => {
    const next = P.decodeState(location.hash);
    if (next) {
      state = normalizeState(next);
      renderCurrent();
    }
  });

  renderCurrent();
})();
