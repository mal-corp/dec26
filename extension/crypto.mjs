const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });

export const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');

export function unhex(s) {
    if (typeof s !== 'string' || s.length % 2 || !/^[0-9a-f]+$/i.test(s)) throw Error('Некорректный HEX');
    return Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
}

export function generateSecret() {
    return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function deriveKey(secret, room) {
    if (!/^[a-f0-9]{64}$/i.test(secret)) throw Error('Требуется ключ из 64 HEX-символов');
    const base = await crypto.subtle.importKey('raw', unhex(secret), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('VKR-v2'), info: enc.encode(room) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const aad = m => enc.encode(JSON.stringify([m.v, m.room, m.sender, m.id]));

export async function seal(key, room, sender, text) {
    const m = { v: 1, room, sender, id: crypto.randomUUID(), iv: hex(crypto.getRandomValues(new Uint8Array(12))) };
    m.ciphertext = hex(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: unhex(m.iv), additionalData: aad(m), tagLength: 128 }, key, enc.encode(text)));
    return m;
}

export async function open(key, m, room) {
    if (m.v !== 1 || m.room !== room || ! /^[a-f0-9]{24}$/i.test(m.iv)) throw Error('Некорректный конверт');
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(m.iv), additionalData: aad(m), tagLength: 128 }, key, unhex(m.ciphertext)));
}
