// قفل التطبيق: رقم سري (PBKDF2) + اختياريًا WebAuthn (Face ID عبر مفتاح المرور على الجهاز).
// تنبيه صريح: هذا قفل على مستوى الواجهة فقط؛ بيانات IndexedDB نفسها غير مشفّرة.
import * as db from './db.js';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));

const b64u = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => {
    const t = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer;
  },
};

async function hashPin(pin, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: 150000 },
    key,
    256
  );
  return hex(bits);
}

export let config = { enabled: false };
export async function loadLock() {
  config = (await db.kvGet('lock')) || { enabled: false };
}
const persist = () => db.kvSet('lock', config);

export const isEnabled = () => !!config.enabled;
export const hasBiometric = () => !!config.credId;

export async function setPin(pin) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  config = { ...config, enabled: true, salt, hash: await hashPin(pin, salt) };
  await persist();
}

export async function verifyPin(pin) {
  if (!config.enabled) return true;
  return (await hashPin(pin, config.salt)) === config.hash;
}

export async function disableLock() {
  config = { enabled: false };
  await persist();
}

// ---------- WebAuthn ----------
export async function biometricSupported() {
  try {
    return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()));
  } catch {
    return false;
  }
}

export async function enableBiometric() {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'LifeHub' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'lifehub', displayName: 'LifeHub' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000,
    },
  });
  config = { ...config, credId: b64u.enc(cred.rawId) };
  await persist();
}

export async function disableBiometric() {
  const { credId, ...rest } = config;
  config = rest;
  await persist();
}

export async function biometricUnlock() {
  if (!config.credId) return false;
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: b64u.dec(config.credId), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return true;
  } catch {
    return false;
  }
}
