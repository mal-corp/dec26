import test from 'node:test';

import assert from 'node:assert/strict';

import { generateSecret, deriveKey, seal, open } from '../extension/crypto.mjs';

test('round trip and Unicode', async () => { const secret = generateSecret(), a = await deriveKey(secret, 'lab'), b = await deriveKey(secret, 'lab'); const text = 'Проверка'; const m = await seal(a, 'lab', 'Alice', text); assert.equal(await open(b, m, 'lab'), text); assert(!JSON.stringify(m).includes(text)); });

test('wrong key rejected', async () => { const a = await deriveKey(generateSecret(), 'lab'), b = await deriveKey(generateSecret(), 'lab'); await assert.rejects(open(b, await seal(a, 'lab', 'Alice', 'hello'), 'lab')); });

test('tampering rejected', async () => { const a = await deriveKey(generateSecret(), 'lab'), m = await seal(a, 'lab', 'Alice', 'hello'); await assert.rejects(open(a, { ...m, sender: 'Bob' }, 'lab')); await assert.rejects(open(a, { ...m, ciphertext: (m.ciphertext[0] === '0' ? '1' : '0') + m.ciphertext.slice(1) }, 'lab')); });

test('different rooms and nonces', async () => { const s = generateSecret(), a = await deriveKey(s, 'lab'), b = await deriveKey(s, 'other'), m = await seal(a, 'lab', 'Alice', 'hello'), n = await seal(a, 'lab', 'Alice', 'hello'); assert.notEqual(m.iv, n.iv); await assert.rejects(open(b, m, 'lab')); });
