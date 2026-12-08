import { generateSecret, deriveKey, seal, open } from './crypto.mjs';

const $ = id => document.getElementById(id), base = 'http://127.0.0.1:8000';

let session = null, timer = null;

const status = s => $('status').textContent = s;

function log(s) {
    const p = document.createElement('p');
    p.textContent = s;
    $('messages').append(p);
    $('messages').scrollTop = $('messages').scrollHeight;
}

function disconnect() {
    clearInterval(timer);
    session = null;
    $('secret').value = '';
    $('send').disabled = true;
    status('Нет соединения');
}

async function request(path, opts) {
    const r = await fetch(base + path, opts);
    if (!r.ok) throw Error('HTTP ' + r.status);
    return r.json();
}

async function poll() {
    const s = session;
    if (!s || s.busy) return;
    s.busy = true;
    try {
        const data = await request('/rooms/' + encodeURIComponent(s.room) + '?after=' + s.cursor);
        if (session !== s) return;
        for (const item of data.items) {
            s.cursor = item.seq;
            const m = item.message;
            try {
                const text = await open(s.key, m, s.room);
                if (session !== s) return;
                if (s.seen.has(m.id)) continue;
                s.seen.add(m.id);
                log(m.sender + ': ' + text);
            }
            catch {
                if (session === s) log('Сообщение отклонено: ошибка проверки целостности или ключа.');
            }
        }
        status('Подключено · общий секрет установлен');
    }
    catch (e) {
        if (session === s) status('Ошибка сервера: ' + e.message);
    }
    finally {
        s.busy = false;
    }
}

$('generate').onclick = () => {
    $('secret').value = generateSecret();
}

$('toggle').onclick = () => {
    $('secret').type = $('secret').type === 'password' ? 'text' : 'password';
}

$('disconnect').onclick = disconnect;
$('connect').onclick = async () => {
    const room = $('room').value.trim(), sender = $('sender').value.trim(), secret = $('secret').value;
    disconnect();
    $('messages').replaceChildren();
    try {
        if (!/^[a-zA-Z0-9_-]{1,64}$ /.test(room) || !sender || sender.length > 64) throw Error('Проверьте комнату и имя');
        const key = await deriveKey(secret, room);
        await request('/health');
        session = { room, sender, key, cursor: 0, seen: new Set(), busy: false }
        
        $('send').disabled = false;
        timer = setInterval(poll, 1000);
        await poll();
    }
    catch (e) {
        status(e.message);
    }
}

$('send').onclick = async () => {
    const s = session, text = $('message').value;
    if (!s || !text) return;
    $('send').disabled = true;
    try {
        const start = performance.now();
        const m = await seal(s.key, s.room, s.sender, text);
        const ms = performance.now() - start;
        await request('/rooms/' + encodeURIComponent(s.room), {
            method: 'POST', headers: { 'Content-Type': 'application/json' }
            , body: JSON.stringify(m)
        }
        );
        if (session !== s) return;
        $('message').value = '';
        $('diagnostics').textContent = JSON.stringify({ encryption_ms: ms, plaintext_bytes: new TextEncoder().encode(text).length, envelope_bytes: new TextEncoder().encode(JSON.stringify(m)).length, envelope: m }
            , null, 2);
        await poll();
    }
    catch (e) {
        status(e.message);
    }
    finally {
        if (session === s) $('send').disabled = false;
    }
}