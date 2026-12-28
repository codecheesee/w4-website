/**
 * Cloudflare Worker backend for W4 Smart Diagnostic & Lead Hub.
 * Deploy independently with `wrangler deploy` when migrating from GitHub Pages,
 * then set `window.W4_AUDIT_API = "https://<your-worker>.workers.dev"` on `index.html` and `report.html`.
 *
 * Free-tier friendly:
 * - Cloudflare Workers Free: 100k req/day
 * - Google PageSpeed Insights API: Free up to 25k req/day (set PSI_API_KEY secret)
 * - Cloudflare Workers AI binding (`AI`): 10,000 Neurons/day free
 * - Optional LEAD_WEBHOOK_URL secret to forward leads to email/Slack/CRM
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json; charset=utf-8'
    };

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Use POST' }), { status: 405, headers: cors });
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers: cors });
    }

    if (url.pathname === '/api/lead') {
      const email = String(body.email || '').trim().slice(0, 160);
      const note = String(body.note || '').trim().slice(0, 1000);
      const summary = String(body.summary || '').trim().slice(0, 2000);
      const domain = String(body.domain || '').trim().slice(0, 160);
      const mode = String(body.mode || '').trim().slice(0, 40);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return new Response(JSON.stringify({ error: 'Valid email is required' }), { status: 400, headers: cors });
      }
      if (env.LEAD_WEBHOOK_URL) {
        await fetch(env.LEAD_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: `New W4 Lead (${mode}): ${email}\nDomain: ${domain || '—'}\nNote: ${note || '—'}\nSummary:\n${summary}` })
        });
      }
      return new Response(JSON.stringify({ ok: true, receivedAt: new Date().toISOString() }), { status: 200, headers: cors });
    }

    if (url.pathname === '/api/audit') {
      const domain = String(body.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      const prompt = String(body.query || '').trim().slice(0, 400);
      const results = { domain: domain || null, psi: null, html: null, aiSummary: null };

      if (domain) {
        // 1. Optional Google PageSpeed Insights (free with PSI_API_KEY)
        try {
          const psiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent('https://' + domain)}&strategy=mobile${env.PSI_API_KEY ? `&key=${encodeURIComponent(env.PSI_API_KEY)}` : ''}`;
          const psiRes = await fetch(psiUrl);
          if (psiRes.ok) {
            const psi = await psiRes.json();
            const cats = psi.lighthouseResult?.categories || {};
            const audits = psi.lighthouseResult?.audits || {};
            results.psi = {
              performance: Math.round((cats.performance?.score || 0) * 100),
              accessibility: Math.round((cats.accessibility?.score || 0) * 100),
              seo: Math.round((cats.seo?.score || 0) * 100),
              lcp: audits['largest-contentful-paint']?.displayValue || null,
              cls: audits['cumulative-layout-shift']?.displayValue || null
            };
          }
        } catch {
          // Graceful skip if PSI times out
        }

        // 2. Light HTML/robots.txt check
        try {
          const [homeRes, robRes] = await Promise.all([
            fetch(`https://${domain}`, { redirect: 'follow' }),
            fetch(`https://${domain}/robots.txt`)
          ]);
          const htmlText = homeRes.ok ? await homeRes.text() : '';
          results.html = {
            status: homeRes.status,
            hasTitle: /<title>[^<]+<\/title>/i.test(htmlText),
            hasDescription: /<meta[^>]+name=["']description["']/i.test(htmlText),
            hasCanonical: /<link[^>]+rel=["']canonical["']/i.test(htmlText),
            hasRobots: robRes.ok
          };
        } catch {
          // Graceful skip
        }
      }

      // 3. Optional Cloudflare Workers AI summary (grounded strictly in real facts above)
      if (env.AI && (results.psi || results.html || prompt)) {
        try {
          const ai = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
            messages: [
              {
                role: 'system',
                content: 'You are a concise B2B web systems advisor. Write 2 short plain-English sentences summarizing only the measured facts provided and the single highest-impact fix. Never invent metrics, percentages, or claims.'
              },
              {
                role: 'user',
                content: JSON.stringify({ query: prompt, psi: results.psi, html: results.html, dnsChecks: body.dnsChecks || null })
              }
            ],
            max_tokens: 140
          });
          results.aiSummary = ai?.response || null;
        } catch {
          // Keep UI working without AI summary
        }
      }

      return new Response(JSON.stringify(results), { status: 200, headers: cors });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: cors });
  }
};
