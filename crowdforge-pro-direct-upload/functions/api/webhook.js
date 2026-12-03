import { json, paystack, licenceFromTx, sendLicenceEmail } from '../_lib.js';
// Paystack dashboard > Settings > API Keys & Webhooks > Webhook URL: https://YOUR-SITE/api/webhook
export async function onRequestPost({ request, env }) {
  const body = await request.text();
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.PAYSTACK_SECRET_KEY), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const mac = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(body)))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (mac !== request.headers.get('x-paystack-signature')) return json({ error: 'bad signature' }, 401);
  const ev = JSON.parse(body);
  if (ev.event === 'charge.success') {
    const v = await paystack(env, '/transaction/verify/' + encodeURIComponent(ev.data.reference)); // re-verify, never trust payload alone
    if (v.status && v.data.status === 'success') {
      try { await sendLicenceEmail(env, await licenceFromTx(env, v.data)); } catch (e) { return json({ error: e.message }, 500); }
    }
  }
  return json({ ok: true });
}
