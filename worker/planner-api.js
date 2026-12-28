/**
 * Optional Cloudflare Worker backend for the W4 Project Planner search box.
 * Deploy independently with `wrangler deploy` when migrating from GitHub Pages,
 * then set `window.W4_PLANNER_API = "https://<your-worker>.workers.dev/plan"` before `atelier.js`.
 *
 * Uses the same deterministic matching contract as `planner.js` (no secrets required)
 * and is ready to plug into Workers AI or a database later.
 */
export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json; charset=utf-8'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Use POST with { "query": "..." }' }), {
        status: 405,
        headers: cors
      });
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers: cors });
    }

    const query = String(body.query || '').trim().slice(0, 400);
    if (!query) {
      return new Response(JSON.stringify({ error: 'Query is required' }), { status: 400, headers: cors });
    }

    // Reuse shared matching logic if bundled alongside planner.js, or call Workers AI here.
    return new Response(
      JSON.stringify({
        query,
        receivedAt: new Date().toISOString(),
        note: 'Connect planner.js matcher or Workers AI binding here for server-side ranking.'
      }),
      { status: 200, headers: cors }
    );
  }
};
