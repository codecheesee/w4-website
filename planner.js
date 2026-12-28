/* W4 Smart Auto-Routing Engine — detects domains, goals & bottlenecks for all 5 audit tools */
(function (root) {
  'use strict';

  const GREETING_RE = /^(?:hi|hello|hey|yo|hola|namaste|help|test|testing|ok|okay|thanks|thank you|not sure|idk|\?+|\.+)$/i;
  const DOMAIN_RE = /(?:https?:\/\/)?(?:www\.)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:com|net|org|io|co|ai|app|dev|tech|in|uk|us|ca|au|de|fr|sg|ae|biz|info|shop|store|online|site|me|studio|agency|design|cloud|xyz|edu|gov|health|clinic|dental)(?:\/[^\s]*)?)/i;

  const MODES = {
    site_audit: {
      id: 'site_audit',
      shortLabel: 'Site & Mail Audit',
      badge: 'Website, Mail & Trust',
      title: 'Live Website & Mail Audit',
      hint: 'Domain detected · Checks MX, SPF, DMARC & registration',
      cta: 'Open full site audit',
      href: '#design',
      summary: 'Checks whether your domain delivers email reliably, exposes clean registration details, and highlights key speed and search basics.'
    },
    time_leak: {
      id: 'time_leak',
      shortLabel: 'Time-Leak Calculator',
      badge: 'Workflow & Automation',
      title: 'Time-Leak & Automation Calculator',
      hint: 'Manual work detected · Estimates hours & cost reclaimed',
      cta: 'Calculate hours saved',
      href: '#automation',
      summary: 'Quantifies how much team time disappears into repetitive follow-ups, quotes, and status updates — as a transparent editable estimate.'
    },
    launch_check: {
      id: 'launch_check',
      shortLabel: 'Launch Check',
      badge: 'Conversion & Launch',
      title: 'Conversion & Launch Readiness Check',
      hint: 'New build detected · Interactive 6-point launch check',
      cta: 'Open launch checklist',
      href: '#engineering',
      summary: 'Checks the six fundamentals that turn visitors into booked work — mobile clarity, trust, booking friction, confirmations, tracking and backups.'
    },
    seo_ai: {
      id: 'seo_ai',
      shortLabel: 'Speed, SEO & AI',
      badge: 'Search & AI Visibility',
      title: 'Speed, SEO & AI-Visibility Audit',
      hint: 'Visibility goal detected · Checks speed, search & AI readiness',
      cta: 'Open visibility audit',
      href: '#reliability',
      summary: 'Reviews the technical signals that affect mobile speed, Google rankings, and whether AI assistants can read and cite your site.'
    },
    reliability: {
      id: 'reliability',
      shortLabel: 'Risk & Reliability',
      badge: 'Systems & Safety',
      title: 'Systems & Reliability Risk Check',
      hint: 'Operations risk detected · Flags single points of failure',
      cta: 'Open reliability audit',
      href: '#reliability',
      summary: 'Identifies fragile spreadsheets, manual handoffs, missing off-site backups, and access risks before peak traffic hits.'
    },
    guided: {
      id: 'guided',
      shortLabel: 'Guided Finder',
      badge: 'Quick Finder',
      title: 'Find the right check in 3 clicks',
      hint: 'Choose a starting point to run the right tool',
      cta: 'Start 3-click finder',
      href: '#story',
      summary: 'Pick whether you already have a site, want to save team hours, or are planning something new — we will open the exact right audit.'
    }
  };

  function extractDomain(input) {
    const raw = (input || '').trim();
    if (!raw || /\be\.g\./i.test(raw) && !/https?:\/\//i.test(raw)) {
      const m = raw.replace(/\be\.g\.\s*/gi, '').match(DOMAIN_RE);
      return m ? m[1].split('/')[0].toLowerCase() : null;
    }
    const m = raw.match(DOMAIN_RE);
    return m ? m[1].split('/')[0].toLowerCase() : null;
  }

  function detect(input) {
    const clean = (input || '').trim();
    if (!clean || clean.length <= 2 || GREETING_RE.test(clean)) {
      return { mode: 'guided', meta: MODES.guided, domain: null, subtype: 'general', query: clean };
    }

    const domain = extractDomain(clean);
    const t = clean.toLowerCase();

    // Determine subtype for checklist tuning
    let subtype = 'website';
    if (/store|shop|ecommerce|e-commerce|bakery|retail|cart|checkout|order|upi|razorpay|stripe/.test(t)) subtype = 'store';
    else if (/book|clinic|dental|dentist|salon|spa|doctor|appointment|reservation|restaurant|calendar|slot/.test(t)) subtype = 'booking';

    const hasSeoAi = /\b(seo|google|rank|ranking|search|traffic|visibility|slow|speed|lag|cwv|lighthouse|vitals|chatgpt|claude|perplexity|ai\s*search|ai\s*visibility|robots|schema|crawl)\b/i.test(t);
    const hasTimeLeak = /\b(waste|wasting|hours|manual|repetitive|automat|follow.?up|whatsapp|reply|replies|chasing|reminder|reminders|invoice|invoicing|copy.?past|zapier|inbox|dm|lead.?follow|routine|admin)\b/i.test(t);
    const hasReliability = /\b(excel|sheet|sheets|spreadsheet|spreadsheets|crash|crashes|down|downtime|outage|backup|backups|uptime|monitor|monitoring|security|secure|password|passwords|restore|recover|crm|portal|internal\s*tool|erp|inventory|approval|approvals)\b/i.test(t);
    const hasLaunch = /\b(build|new\s*site|new\s*web|website|redesign|launch|landing\s*page|brand|store|shop|ecommerce|e-commerce|booking|appointment|clinic|dental|salon|restaurant|bakery|portfolio)\b/i.test(t);

    // Explicit URL/domain with SEO/AI intent -> seo_ai with live domain attached
    if (domain && hasSeoAi) {
      return { mode: 'seo_ai', meta: MODES.seo_ai, domain, subtype, query: clean };
    }
    // Explicit URL/domain -> live website, mail & trust audit
    if (domain) {
      return { mode: 'site_audit', meta: MODES.site_audit, domain, subtype, query: clean };
    }
    // Clear time-leak / automation bottleneck (check before launch so "booking site that sends WhatsApp reminders" picks launch OR time_leak intelligently)
    if (hasTimeLeak && !/new\s*site|redesign|build\s+a\s+(booking|store|shop|website)/i.test(t)) {
      return { mode: 'time_leak', meta: MODES.time_leak, domain: null, subtype, query: clean };
    }
    if (hasReliability && !/new\s*site|build\s+a\s+website/i.test(t)) {
      return { mode: 'reliability', meta: MODES.reliability, domain: null, subtype, query: clean };
    }
    if (hasSeoAi) {
      return { mode: 'seo_ai', meta: MODES.seo_ai, domain: null, subtype, query: clean };
    }
    if (hasLaunch) {
      return { mode: 'launch_check', meta: MODES.launch_check, domain: null, subtype, query: clean };
    }
    if (hasTimeLeak) {
      return { mode: 'time_leak', meta: MODES.time_leak, domain: null, subtype, query: clean };
    }
    if (hasReliability) {
      return { mode: 'reliability', meta: MODES.reliability, domain: null, subtype, query: clean };
    }

    return { mode: 'guided', meta: MODES.guided, domain: null, subtype, query: clean };
  }

  function encodeState(obj) {
    try {
      const json = JSON.stringify(obj);
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch {
      return '';
    }
  }

  function decodeState(hashStr) {
    try {
      const raw = (hashStr || '').replace(/^#/, '');
      if (!raw) return null;
      const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '==='.slice((b64.length + 3) % 4);
      const bin = atob(pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return null;
    }
  }

  async function dnsQuery(name, type) {
    const endpoints = [
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`,
      `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`
    ];
    for (const url of endpoints) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch(url, { headers: { accept: 'application/dns-json' }, signal: ctrl.signal });
        clearTimeout(t);
        if (!res.ok) continue;
        return await res.json();
      } catch {
        // try fallback DoH resolver
      }
    }
    return null;
  }

  function stripQuotes(s) {
    return String(s || '').replace(/^"|"$/g, '').replace(/"\s+"/g, '').trim();
  }

  async function runLiveDomainCheck(domain) {
    const cleanDomain = extractDomain(domain) || String(domain || '').trim().toLowerCase();
    const [mxRes, txtRes, dmarcRes, rdapRes] = await Promise.all([
      dnsQuery(cleanDomain, 'MX'),
      dnsQuery(cleanDomain, 'TXT'),
      dnsQuery('_dmarc.' + cleanDomain, 'TXT'),
      (async () => {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 5500);
          const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(cleanDomain)}`, { signal: ctrl.signal });
          clearTimeout(t);
          if (!r.ok) return null;
          return await r.json();
        } catch {
          return null;
        }
      })()
    ]);

    const mxRecords = (mxRes?.Answer || []).filter(a => a.type === 15).map(a => a.data);
    const txtRecords = (txtRes?.Answer || []).filter(a => a.type === 16).map(a => stripQuotes(a.data));
    const spfRecord = txtRecords.find(r => /^v=spf1\b/i.test(r)) || '';
    const dmarcRecords = (dmarcRes?.Answer || []).filter(a => a.type === 16).map(a => stripQuotes(a.data));
    const dmarcRecord = dmarcRecords.find(r => /^v=dmarc1\b/i.test(r)) || '';

    const dnsReachable = Boolean(mxRes || txtRes || dmarcRes);
    const mxOk = mxRecords.length > 0;
    const spfOk = Boolean(spfRecord);
    const dmarcOk = Boolean(dmarcRecord);
    const dmarcPolicy = (dmarcRecord.match(/;\s*p=([a-z]+)/i)?.[1] || (dmarcOk ? 'present' : 'missing')).toLowerCase();

    let registrar = null;
    let expiryDate = null;
    let daysUntilExpiry = null;
    if (rdapRes) {
      const expEv = (rdapRes.events || []).find(e => e.eventAction === 'expiration');
      if (expEv?.eventDate) {
        expiryDate = expEv.eventDate.slice(0, 10);
        const ms = new Date(expEv.eventDate).getTime() - Date.now();
        daysUntilExpiry = Math.round(ms / 86400000);
      }
      const regEnt = (rdapRes.entities || []).find(e => (e.roles || []).includes('registrar'));
      const fn = regEnt?.vcardArray?.[1]?.find(x => x[0] === 'fn');
      if (fn && fn[3]) registrar = String(fn[3]);
    }

    const checks = [
      {
        id: 'mx',
        label: 'Incoming mail (MX)',
        status: !dnsReachable ? 'warn' : (mxOk ? 'pass' : 'warn'),
        value: !dnsReachable ? 'Lookup blocked' : (mxOk ? `${mxRecords.length} record${mxRecords.length > 1 ? 's' : ''} found` : 'Not configured'),
        note: !dnsReachable
          ? 'Could not reach DNS resolvers from this network to check MX records.'
          : (mxOk ? 'Domain is set up to receive business emails.' : 'No MX records detected — verify if this domain handles email.')
      },
      {
        id: 'spf',
        label: 'Sender permission (SPF)',
        status: !dnsReachable ? 'warn' : (spfOk ? 'pass' : 'fail'),
        value: !dnsReachable ? 'Lookup blocked' : (spfOk ? 'Configured' : 'Missing'),
        note: !dnsReachable
          ? 'Could not reach DNS resolvers from this network to check SPF.'
          : (spfOk ? 'Helps keep your quotes and replies out of spam.' : 'Missing SPF record increases the chance your emails land in spam.')
      },
      {
        id: 'dmarc',
        label: 'Spoofing protection (DMARC)',
        status: !dnsReachable ? 'warn' : (dmarcOk ? (dmarcPolicy === 'none' ? 'warn' : 'pass') : 'fail'),
        value: !dnsReachable ? 'Lookup blocked' : (dmarcOk ? `Policy: ${dmarcPolicy}` : 'Missing'),
        note: !dnsReachable
          ? 'Could not reach DNS resolvers from this network to check DMARC.'
          : (dmarcOk
            ? (dmarcPolicy === 'none' ? 'Record exists in monitor-only mode (p=none). Consider quarantine/reject later.' : 'Domain protects against impersonation and phishing.')
            : 'No DMARC record found — other senders could spoof your domain.')
      },
      {
        id: 'rdap',
        label: 'Domain renewal (RDAP)',
        status: daysUntilExpiry === null ? 'info' : (daysUntilExpiry < 30 ? 'fail' : (daysUntilExpiry < 90 ? 'warn' : 'pass')),
        value: expiryDate ? `Expires ${expiryDate} (${daysUntilExpiry}d)` : 'Not exposed publicly',
        note: registrar ? `Registrar: ${registrar}.` : 'Some country-code TLDs restrict public RDAP lookups.'
      }
    ];

    let score = 0;
    let maxScore = 0;
    if (dnsReachable) {
      for (const c of checks) {
        if (c.id === 'rdap' && c.status === 'info') continue;
        maxScore += 25;
        if (c.status === 'pass') score += 25;
        else if (c.status === 'warn') score += 12;
      }
    }
    const pct = dnsReachable && maxScore ? Math.round((score / maxScore) * 100) : null;

    const topIssues = dnsReachable
      ? checks.filter(c => c.status === 'fail' || c.status === 'warn').map(c => c.label + ': ' + c.note)
      : [];

    return {
      domain: cleanDomain,
      source: dnsReachable ? 'live-dns' : 'unavailable',
      score: pct,
      checks,
      topIssues,
      mxRecords,
      spfRecord,
      dmarcRecord,
      registrar,
      expiryDate,
      checkedAt: new Date().toISOString()
    };
  }

  root.W4Planner = {
    MODES,
    detect,
    extractDomain,
    encodeState,
    decodeState,
    runLiveDomainCheck
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
