// Shared helpers for CrowdForge Pro licensing (Cloudflare Pages Functions)
export const json = (d, s = 200) => new Response(JSON.stringify(d), {
  status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const PLANS = {
  monthly:   { code: 'PLAN_MONTHLY',   days: 33 },   // 30 days + 3 grace
  quarterly: { code: 'PLAN_QUARTERLY', days: 93 },   // 90 days + 3 grace
  annual:    { code: 'PLAN_ANNUAL',    days: 368 },  // 365 days + 3 grace
  lifetime:  { code: null,             days: null }, // one-time payment, key never expires
};

export async function paystack(env, path, opts = {}) {
  const r = await fetch('https://api.paystack.co' + path, { ...opts, headers: {
    authorization: 'Bearer ' + env.PAYSTACK_SECRET_KEY, 'content-type': 'application/json' } });
  return r.json();
}

export function planFromTx(env, tx) {
  const m = tx.metadata && tx.metadata.plan;
  if (m && PLANS[m]) return m;
  const code = tx.plan && (tx.plan.plan_code || tx.plan);
  if (code && code === env.PLAN_ANNUAL) return 'annual';
  if (code && code === env.PLAN_MONTHLY) return 'monthly';
  if (code && code === env.PLAN_QUARTERLY) return 'quarterly';
  return null;
}

// Same format as the add-on's licensing.py make_key(): COH-<base32(payload + Ed25519 signature)>
const EPOCH = Date.UTC(2024, 0, 1);
export async function makeKey(env, email, expiresMs) {
  const name = new TextEncoder().encode(email.trim().toLowerCase());
  const days = expiresMs == null ? 0 : Math.floor((expiresMs - EPOCH) / 864e5); // 0 = lifetime
  if (name.length > 120 || days < 0 || days > 65535) throw new Error('bad expiry or email');
  const payload = new Uint8Array(4 + name.length);
  payload.set([1, days >> 8, days & 255, name.length]); payload.set(name, 4);
  const seed = Uint8Array.from(env.LICENSE_SECRET_HEX.match(/../g).map(h => parseInt(h, 16)));
  const pkcs8 = new Uint8Array([0x30,0x2e,0x02,0x01,0x00,0x30,0x05,0x06,0x03,0x2b,0x65,0x70,0x04,0x22,0x04,0x20, ...seed]);
  const key = await crypto.subtle.importKey('pkcs8', pkcs8, { name: 'Ed25519' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('Ed25519', key, payload));
  const raw = new Uint8Array(payload.length + 64); raw.set(payload); raw.set(sig, payload.length);
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, v = 0, s = '';
  for (const b of raw) { v = (v << 8) | b; bits += 8; while (bits >= 5) { s += A[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) s += A[(v << (5 - bits)) & 31];
  return 'COH-' + s.match(/.{1,6}/g).join('-');
}

// Verified Paystack transaction -> licence. Stateless: no database needed.
export async function licenceFromTx(env, tx) {
  const plan = planFromTx(env, tx);
  if (!plan) throw new Error('Unknown plan');
  if (tx.currency !== (env.CURRENCY || 'NGN') || tx.amount < Number(env['AMOUNT_' + plan.toUpperCase()])) throw new Error('Amount mismatch');
  const paid = Date.parse(tx.paid_at || tx.paidAt || tx.created_at || new Date().toISOString());
  const d = PLANS[plan].days, expires = d == null ? null : paid + d * 864e5;
  const email = tx.customer.email.toLowerCase();
  return { email, plan, expires: expires == null ? null : new Date(expires).toISOString().slice(0, 10), key: await makeKey(env, email, expires) };
}

export async function sendLicenceEmail(env, lic) {
  if (!env.RESEND_API_KEY) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: lic.email, subject: 'Your CrowdForge Pro licence key',
      text: `Thanks for subscribing to CrowdForge Pro by Cohlans.\n\nLicence email: ${lic.email}\nLicence key: ${lic.key}\n${lic.expires ? 'Valid until: ' + lic.expires + ' (each renewal sends a fresh key automatically)' : 'Lifetime licence: this key never expires.'}\n\nIn Blender: open the CrowdForge panel in the sidebar (N), enter your email and key, then activate.\n\nSupport: ${env.SUPPORT_EMAIL || ''}` }) });
  return r.ok;
}
