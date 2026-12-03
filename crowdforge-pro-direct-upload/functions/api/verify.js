import { json, paystack, licenceFromTx } from '../_lib.js';
export async function onRequestGet({ request, env }) {
  const ref = new URL(request.url).searchParams.get('reference');
  if (!ref) return json({ error: 'Missing payment reference.' }, 400);
  const res = await paystack(env, '/transaction/verify/' + encodeURIComponent(ref));
  if (!res.status || res.data.status !== 'success') return json({ error: 'Payment not confirmed yet.' }, 402);
  try { return json(await licenceFromTx(env, res.data)); }
  catch (e) { return json({ error: 'Could not issue licence: ' + e.message }, 500); }
}
