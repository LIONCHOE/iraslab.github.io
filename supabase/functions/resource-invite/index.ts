// Deploy only after setting RESOURCE_REDIRECT to the approved HTTPS resources page.
const url = Deno.env.get('SUPABASE_URL')!;
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const redirect = Deno.env.get('RESOURCE_REDIRECT') || '';

Deno.serve(async (request: Request) => {
  if (!/^https:\/\/[^/?#]+\/(?:iraslab\.github\.io\/)?resources\/$/.test(redirect)) {
    return new Response(null, { status: 503 });
  }
  const origin = new URL(redirect).origin;
  if (request.headers.get('origin') !== origin) return new Response(null, { status: 403 });
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };
  const reply = (status: number) => new Response(JSON.stringify({ ok: status === 200 }), { headers, status });
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  const bearer = request.headers.get('authorization');
  if (request.method !== 'POST' || !bearer?.startsWith('Bearer ')) return reply(403);
  try {
    const rpc = (fn: string, body: object) =>
      fetch(url + '/rest/v1/rpc/' + fn, {
        method: 'POST',
        headers: {
          apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
          Authorization: bearer,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    const { email, affiliation } = await request.json();
    if (typeof email !== 'string' || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
      || !['인턴','석사과정','박사과정','교수','행정직원'].includes(affiliation))
      return reply(400);
    const target = { address: email, target_affiliation: affiliation };
    const allowed = await rpc('resource_invite_allowed', target);
    if (!allowed.ok || (await allowed.json()) !== true) return reply(403);
    const sent = await fetch(url + '/auth/v1/invite?redirect_to=' + encodeURIComponent(redirect), {
      method: 'POST',
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!sent.ok) return reply(409);
    const assigned = await rpc('resource_assign_member', { ...target, new_role: 'member', enabled: true });
    return reply(assigned.ok ? 200 : 424);
  } catch {
    return reply(502);
  }
});
