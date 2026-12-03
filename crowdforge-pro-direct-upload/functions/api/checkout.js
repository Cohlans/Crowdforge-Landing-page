import { json, PLANS, paystack } from '../_lib.js';
export async function onRequestPost({ request, env }) {
  const { email, plan } = await request.json().catch(() => ({}));
  if (!PLANS[plan] || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) return json({ error: 'Enter a valid email and choose a plan.' }, 400);
  const p = PLANS[plan];
  const res = await paystack(env, '/transaction/initialize', { method: 'POST', body: JSON.stringify({
    email: email.trim().toLowerCase(), amount: Number(env['AMOUNT_' + plan.toUpperCase()]), currency: env.CURRENCY || 'NGN', // kobo; must match your Paystack plan
    ...(p.code ? { plan: env[p.code] } : {}), // subscriptions: Paystack bills the plan and renews it; lifetime is one-time
    callback_url: new URL('/success.html', request.url).href, metadata: { plan } }) });
  if (!res.status) return json({ error: res.message || 'Paystack could not start the payment.' }, 502);
  return json({ url: res.data.authorization_url });
}
