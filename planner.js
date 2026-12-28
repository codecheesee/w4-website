/* W4 Smart Project Planner — shared client-side engine with optional backend API adapter */
(function (root) {
  'use strict';

  const GREETING_RE = /^(?:hi|hello|hey|yo|hola|namaste|help|test|testing|ok|okay|thanks|thank you|\?+|\.+)$/i;

  const INTENTS = [
    {
      id: 'booking',
      discipline: 'engineering',
      disciplineLabel: '02 / Engineering',
      href: '#engineering',
      title: 'Online Booking & Scheduling System',
      summary: 'Let customers pick open slots anytime while keeping your team calendar, notes and confirmations aligned.',
      terms: ['book', 'booking', 'bookings', 'appointment', 'appointments', 'schedule', 'scheduling', 'calendar', 'slot', 'slots', 'reservation', 'reservations', 'clinic', 'dental', 'dentist', 'doctor', 'salon', 'spa', 'studio', 'class', 'classes', 'tutor', 'consult', 'consultation', 'table', 'restaurant'],
      phrases: ['book online', 'booking site', 'appointment system', 'time slot'],
      steps: [
        ['01 / FLOW', 'Map services, hours, buffers & customer details'],
        ['02 / BUILD', 'Connect live booking page to your calendar'],
        ['03 / CONFIRM', 'Automate instant confirmations & reminders']
      ]
    },
    {
      id: 'ecommerce',
      discipline: 'engineering',
      disciplineLabel: '02 / Engineering',
      href: '#engineering',
      title: 'Online Store & Order Workflow',
      summary: 'Create a fast storefront that makes browsing effortless and keeps inventory, payments and order updates in sync.',
      terms: ['store', 'shop', 'ecommerce', 'e-commerce', 'cart', 'checkout', 'product', 'products', 'catalog', 'catalogue', 'order', 'orders', 'buy', 'sell', 'selling', 'shopify', 'payment', 'payments', 'stripe', 'razorpay', 'upi', 'shipping', 'retail', 'bakery', 'clothing', 'menu'],
      phrases: ['online store', 'sell online', 'product catalog', 'order system'],
      steps: [
        ['01 / STOREFRONT', 'Design clear categories, product pages & checkout'],
        ['02 / ORDERS', 'Link payments, receipts & order status tracking'],
        ['03 / FOLLOW-UP', 'Send delivery updates & post-order care automatically']
      ]
    },
    {
      id: 'messaging',
      discipline: 'automation',
      disciplineLabel: '03 / Automation',
      href: '#automation',
      title: 'Inbox, WhatsApp & Lead Follow-ups',
      summary: 'Capture every message once and trigger calm, timely replies so warm inquiries never slip through the cracks.',
      terms: ['whatsapp', 'wa', 'chat', 'chatbot', 'inbox', 'message', 'messages', 'messaging', 'reply', 'replies', 'lead', 'leads', 'inquiry', 'inquiries', 'enquiry', 'enquiries', 'dm', 'instagram', 'support', 'faq', 'greeting', 'email', 'emails', 'sms', 'notification', 'notifications', 'reminder', 'reminders'],
      phrases: ['auto reply', 'follow up', 'follow-up', 'whatsapp reminder', 'whatsapp bot', 'capture leads'],
      steps: [
        ['01 / CAPTURE', 'Collect website, email & chat inquiries in one queue'],
        ['02 / RESPOND', 'Send instant helpful acknowledgements & FAQs'],
        ['03 / ROUTE', 'Alert your team only when a human reply is needed']
      ]
    },
    {
      id: 'automation',
      discipline: 'automation',
      disciplineLabel: '03 / Automation',
      href: '#automation',
      title: 'Workflow & Invoice Automation',
      summary: 'Eliminate repetitive copy-pasting between forms, calendars, sheets and invoices so your team focuses on real work.',
      terms: ['automat', 'automation', 'automate', 'automated', 'workflow', 'workflows', 'autopilot', 'manual', 'repetitive', 'zapier', 'sync', 'connect', 'integration', 'integrations', 'invoice', 'invoices', 'invoicing', 'billing', 'receipt', 'receipts', 'quote', 'quotes', 'handoff', 'handoffs', 'reminder', 'reminders', 'followup', 'follow-up'],
      phrases: ['save time', 'stop doing manually', 'auto invoice', 'send reminders', 'connect tools'],
      steps: [
        ['01 / TRIGGER', 'Spot repetitive handoffs that start from an event'],
        ['02 / CONNECT', 'Link forms, calendar, sheets & invoicing cleanly'],
        ['03 / VERIFY', 'Add clear status checks so nothing silently drops']
      ]
    },
    {
      id: 'portal',
      discipline: 'engineering',
      disciplineLabel: '02 / Engineering',
      href: '#engineering',
      title: 'Custom CRM, Portal or Internal Tool',
      summary: 'Replace fragile spreadsheets with a calm workspace built around your exact approvals, jobs and team roles.',
      terms: ['crm', 'portal', 'dashboard', 'tool', 'tools', 'internal', 'spreadsheet', 'spreadsheets', 'excel', 'sheet', 'sheets', 'airtable', 'notion', 'tracking', 'tracker', 'track', 'approval', 'approvals', 'inventory', 'staff', 'team', 'client', 'clients', 'admin', 'system', 'app', 'software', 'database', 'report', 'reports', 'workspace', 'erp', 'job', 'jobs', 'project'],
      phrases: ['replace spreadsheet', 'client portal', 'internal tool', 'custom software', 'admin panel', 'track orders'],
      steps: [
        ['01 / MAP', 'Simplify existing spreadsheets & team steps'],
        ['02 / BUILD', 'Create clear views, approvals & role access'],
        ['03 / HANDOVER', 'Keep it simple enough for anyone on staff to use']
      ]
    },
    {
      id: 'performance',
      discipline: 'reliability',
      disciplineLabel: '04 / Reliability',
      href: '#reliability',
      title: 'Speed, Mobile & SEO Upgrade',
      summary: 'Make your existing site load fast, read cleanly on phones and rank clearly for people searching for your work.',
      terms: ['slow', 'speed', 'fast', 'faster', 'lag', 'laggy', 'performance', 'lighthouse', 'seo', 'google', 'rank', 'ranking', 'search', 'traffic', 'visibility', 'mobile', 'phone', 'responsive', 'accessibility', 'a11y', 'cwv', 'vitals', 'fix', 'broken', 'bug', 'bugs', 'audit', 'optimize', 'optimise'],
      phrases: ['too slow', 'mobile friendly', 'show up on google', 'core web vitals', 'page speed'],
      steps: [
        ['01 / AUDIT', 'Pinpoint heavy assets, layout shifts & crawl blockers'],
        ['02 / TUNE', 'Optimize images, fonts, mobile tap targets & metadata'],
        ['03 / VERIFY', 'Check clean scores across phone, tablet & desktop']
      ]
    },
    {
      id: 'reliability',
      discipline: 'reliability',
      disciplineLabel: '04 / Reliability',
      href: '#reliability',
      title: 'Monitoring, Backups & Peace of Mind',
      summary: 'Add quiet health checks, separate backups and clear recovery steps so issues are handled before customers notice.',
      terms: ['monitor', 'monitoring', 'backup', 'backups', 'uptime', 'downtime', 'down', 'crash', 'crashes', 'outage', 'recover', 'recovery', 'restore', 'protect', 'protection', 'safe', 'safety', 'security', 'secure', 'ssl', 'https', 'watch', 'alert', 'alerts', 'reliable', 'reliability', 'maintenance', 'maintain', 'host', 'hosting', 'cloudflare'],
      phrases: ['24/7', 'keep running', 'site down', 'daily backup', 'peace of mind'],
      steps: [
        ['01 / WATCH', 'Monitor pages, forms & handoffs continuously'],
        ['02 / BACKUP', 'Keep versioned snapshots separate from production'],
        ['03 / RECOVER', 'Document fast rollback steps when anything stalls']
      ]
    },
    {
      id: 'website',
      discipline: 'design',
      disciplineLabel: '01 / Design',
      href: '#design',
      title: 'Website Design & Brand Clarity',
      summary: 'Turn scattered ideas into a calm, distinctive website that explains what you do in seconds and builds trust.',
      terms: ['website', 'web', 'site', 'page', 'pages', 'landing', 'redesign', 'design', 'brand', 'branding', 'logo', 'identity', 'colors', 'colours', 'typography', 'portfolio', 'agency', 'company', 'business', 'startup', 'modern', 'clean', 'refresh', 'rebrand', 'look', 'ux', 'ui', 'copy', 'content', 'build', 'launch', 'new'],
      phrases: ['new website', 'redesign website', 'landing page', 'brand identity', 'first impression'],
      steps: [
        ['01 / CLARIFY', 'Sharpen message, offer & primary customer path'],
        ['02 / DESIGN', 'Craft desktop, mobile & consistent brand tokens'],
        ['03 / LAUNCH', 'Ship fast, accessible pages ready to grow']
      ]
    }
  ];

  const DISCIPLINE_LINKS = {
    design: { label: '01 / Design', href: '#design' },
    engineering: { label: '02 / Engineering', href: '#engineering' },
    automation: { label: '03 / Automation', href: '#automation' },
    reliability: { label: '04 / Reliability', href: '#reliability' }
  };

  function tokenize(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[^a-z0-9/\s-]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  function levenshteinSmall(a, b) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 1) return 2;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = a[i - 1] === b[j - 1]
          ? prev[j - 1]
          : 1 + Math.min(prev[j - 1], prev[j], cur[j - 1]);
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function scoreIntent(intent, rawLower, tokens) {
    let score = 0;
    const matched = [];
    for (const phrase of intent.phrases) {
      if (rawLower.includes(phrase)) {
        score += 4.5;
        matched.push(phrase);
      }
    }
    for (const token of tokens) {
      if (token.length < 2) continue;
      for (const term of intent.terms) {
        if (token === term) {
          score += 3;
          matched.push(term);
          break;
        }
        if (token.length >= 4 && (term.startsWith(token) || token.startsWith(term))) {
          score += 1.6;
          matched.push(term);
          break;
        }
        if (token.length >= 5 && term.length >= 5 && levenshteinSmall(token, term) === 1) {
          score += 1.3;
          matched.push(term);
          break;
        }
      }
    }
    return { intent, score, matched: [...new Set(matched)].slice(0, 4) };
  }

  function match(input) {
    const clean = (input || '').trim();
    if (!clean) {
      return {
        kind: 'guide',
        badge: 'Try a goal',
        title: 'What would make work easier right now?',
        summary: 'Describe a goal in your own words — like “booking site for a dental clinic” or “automate invoice reminders” — or pick an example above.',
        steps: [
          ['01 / EXAMPLE', '“Redesign our slow mobile website”'],
          ['02 / EXAMPLE', '“Replace Excel sheets with a client portal”'],
          ['03 / EXAMPLE', '“Send WhatsApp reminders after bookings”']
        ],
        links: [DISCIPLINE_LINKS.design, DISCIPLINE_LINKS.engineering],
        matchedTerms: [],
        confidence: 'prompt',
        source: 'local'
      };
    }

    if (GREETING_RE.test(clean) || clean.length <= 2) {
      return {
        kind: 'guide',
        badge: 'Happy to help',
        title: 'Hi — tell us what you want to improve.',
        summary: 'Share a sentence about your business or bottleneck and we will suggest the right starting path across design, engineering, automation and reliability.',
        steps: [
          ['WEBSITE', 'Clearer first impression & mobile speed'],
          ['SYSTEMS', 'Bookings, portals & clean team tools'],
          ['AUTOMATION', 'Follow-ups, reminders & backups']
        ],
        links: [DISCIPLINE_LINKS.design, DISCIPLINE_LINKS.automation],
        matchedTerms: [],
        confidence: 'greeting',
        source: 'local'
      };
    }

    const rawLower = clean.toLowerCase();
    const tokens = tokenize(clean);
    const ranked = INTENTS
      .map(intent => scoreIntent(intent, rawLower, tokens))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score);

    if (!ranked.length) {
      return {
        kind: 'fallback',
        badge: 'Custom scope',
        title: 'Sounds like a tailored build.',
        summary: 'Every project starts by understanding the problem before picking tools. Here is the clearest way we would scope “' + clean.slice(0, 64) + (clean.length > 64 ? '…' : '') + '”.',
        steps: [
          ['01 / WHY', 'Clarify the goal, users & daily friction'],
          ['02 / WAY', 'Design, build & connect the simplest solution'],
          ['03 / WATCH', 'Launch cleanly with monitoring & backups']
        ],
        links: [DISCIPLINE_LINKS.design, DISCIPLINE_LINKS.engineering],
        matchedTerms: [],
        confidence: 'low',
        source: 'local'
      };
    }

    const primary = ranked[0];
    const secondary = ranked.slice(1).filter(r => r.score >= 2.2).slice(0, 2);
    const allMatchedTerms = [...new Set([primary, ...secondary].flatMap(r => r.matched))].slice(0, 5);

    // Combine disciplines cleanly when multiple intents match (e.g. booking site + WhatsApp reminders)
    const linkMap = new Map();
    for (const item of [primary, ...secondary]) {
      const d = DISCIPLINE_LINKS[item.intent.discipline];
      if (d && !linkMap.has(d.href)) linkMap.set(d.href, d);
    }

    const steps = secondary.length
      ? [
          primary.intent.steps[0],
          primary.intent.steps[1],
          secondary[0].intent.steps[2] || secondary[0].intent.steps[1]
        ]
      : primary.intent.steps;

    const summary = secondary.length
      ? primary.intent.summary + ' Combined with ' + secondary.map(s => s.intent.title.toLowerCase()).join(' & ') + '.'
      : primary.intent.summary;

    const confidence = primary.score >= 4.5 ? 'high' : primary.score >= 2.5 ? 'medium' : 'low';

    return {
      kind: 'plan',
      id: primary.intent.id,
      badge: secondary.length ? 'Combined roadmap' : 'Suggested roadmap',
      title: primary.intent.title,
      summary,
      steps,
      links: [...linkMap.values()],
      matchedTerms: allMatchedTerms,
      confidence,
      source: 'local'
    };
  }

  function suggest(input) {
    const clean = (input || '').trim();
    if (clean.length < 3 || GREETING_RE.test(clean)) return [];
    const rawLower = clean.toLowerCase();
    const tokens = tokenize(clean);
    return INTENTS
      .map(intent => scoreIntent(intent, rawLower, tokens))
      .filter(r => r.score >= 1.5)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(r => ({ id: r.intent.id, title: r.intent.title, discipline: r.intent.discipline }));
  }

  async function resolve(input, apiUrl) {
    const localPlan = match(input);
    if (!apiUrl || localPlan.confidence === 'prompt' || localPlan.confidence === 'greeting') {
      return localPlan;
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: (input || '').trim().slice(0, 400) }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!res.ok) return localPlan;
      const data = await res.json();
      if (data && data.title && Array.isArray(data.steps)) {
        return { ...localPlan, ...data, source: 'api' };
      }
    } catch {
      // Graceful fallback to local smart matcher
    }
    return localPlan;
  }

  root.W4Planner = { match, suggest, resolve, intents: INTENTS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
