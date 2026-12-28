/* 香山登顶记 3D — 零依赖多人联机服务器（房间制，每房间最多 100 人同时在线，SSE 实时同步） */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const MAX_PLAYERS = 100;
const TIMEOUT_MS = 45000;
const DISASTER_STEP_MS = 42000;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const args = process.argv.slice(2);
function argVal(name, def) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
}
const HOST = argVal('--host', process.env.HOST || '127.0.0.1');
const PORT = Number(argVal('--port', process.env.PORT || '8080'));

const rooms = new Map();

function now() { return Date.now(); }
function uid() { return crypto.randomBytes(6).toString('hex'); }

function getRoom(id, create, mountainId) {
  const raw = String(id || 'XIANGSHAN').toUpperCase().replace(/[^A-Z0-9:_-]/g, '').slice(0, 32) || 'XIANGSHAN';
  const m = String(mountainId || 'xiangshan').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'XIANGSHAN';
  const key = raw.includes(':') ? raw : raw + ':' + m;
  let room = rooms.get(key);
  if (!room && create) {
    room = { id: key, mountainId: m, players: new Map(), disaster: null, notices: [], createdAt: now() };
    rooms.set(key, room);
  }
  return room;
}

function prune(room) {
  const t = now();
  for (const [id, p] of room.players) {
    if (t - p.lastSeen > TIMEOUT_MS && !p.stream) room.players.delete(id);
  }
  if (room.disaster) {
    const elapsedSteps = Math.floor((t - room.disaster.startedAt) / DISASTER_STEP_MS);
    if (elapsedSteps >= room.disaster.stepsLeft) room.disaster = null;
  }
  if (room.players.size === 0 && t - room.createdAt > 10 * 60 * 1000) rooms.delete(room.id);
}

function syncDisasterExpiry(room) {
  const before = room.disaster;
  prune(room);
  if (before && !room.disaster) broadcast(room, 'disaster', null);
}

function snapshot(room) {
  syncDisasterExpiry(room);
  return {
    room: room.id,
    maxPlayers: MAX_PLAYERS,
    players: Array.from(room.players.values()).map(publicPlayer),
    disaster: room.disaster ? {
      id: room.disaster.id,
      stepsLeft: Math.max(1, room.disaster.stepsLeft - Math.floor((now() - room.disaster.startedAt) / DISASTER_STEP_MS))
    } : null
  };
}

function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    zodiacId: p.zodiacId,
    kitId: p.kitId,
    mountainId: p.mountainId,
    progress: p.progress,
    minutes: p.minutes || 0,
    stamina: p.stamina,
    water: p.water,
    morale: p.morale,
    status: p.status,
    inSafeHouse: p.inSafeHouse,
    ended: p.ended,
    outcome: p.outcome,
    downed: !!p.downed,
    downedAt: p.downedAt || 0,
    failReason: p.failReason || '',
    score: p.score,
    lastSeen: p.lastSeen
  };
}

function writeJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 65536) reject(new Error('too large'));
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendEvent(res, event, data) {
  if (!res || res.writableEnded) return;
  try {
    res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
  } catch (e) { /* 客户端断开 */ }
}

function broadcast(room, event, data) {
  for (const p of room.players.values()) sendEvent(p.stream, event, data);
}

// 100 人房间下限制广播频率：250ms 内多次状态变化合并为一次快照，避免广播风暴
function broadcastPlayers(room) {
  if (room.broadcastTimer) return;
  room.broadcastTimer = setTimeout(() => {
    room.broadcastTimer = null;
    broadcast(room, 'players', snapshot(room));
  }, 250);
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  if (rel.includes('\0')) return writeJSON(res, 400, { error: 'bad path' });
  const filePath = path.resolve(ROOT, '.' + rel);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, 'index.html')) {
    return writeJSON(res, 403, { error: 'forbidden' });
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) return writeJSON(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = u.pathname;

  if (req.method === 'GET' && pathname === '/api/ping') {
    return writeJSON(res, 200, { ok: true, maxPlayers: MAX_PLAYERS, rooms: rooms.size });
  }

  if (req.method === 'POST' && pathname === '/api/join') {
    let body;
    try { body = await readBody(req); } catch (e) { return writeJSON(res, 400, { error: 'invalid body' }); }
    const room = getRoom(body.room, true, body.mountainId);
    syncDisasterExpiry(room);
    if (room.players.size >= MAX_PLAYERS) {
      return writeJSON(res, 409, { ok: false, error: '房间已满（最多 ' + MAX_PLAYERS + ' 人）', room: room.id });
    }
    const id = uid();
    const player = {
      id,
      name: String(body.name || '香山旅人').slice(0, 14),
      zodiacId: String(body.zodiacId || 'tiger').slice(0, 16),
      kitId: String(body.kitId || 'balanced').slice(0, 16),
      mountainId: String(body.mountainId || 'xiangshan').slice(0, 16),
      progress: 0, stamina: 100, water: 100, morale: 100,
      status: {}, inSafeHouse: null, ended: false, outcome: null, downed: false, score: 0,
      lastSeen: now(), stream: null
    };
    room.players.set(id, player);
    broadcast(room, 'notice', { text: player.name + ' 加入了房间 ' + room.id });
    broadcastPlayers(room);
    return writeJSON(res, 200, Object.assign({ ok: true, id: id }, snapshot(room)));
  }

  if (req.method === 'GET' && pathname === '/api/stream') {
    const room = getRoom(u.searchParams.get('room'), false);
    const id = u.searchParams.get('id');
    if (!room || !id || !room.players.has(id)) return writeJSON(res, 404, { error: '请先加入房间' });
    const player = room.players.get(id);
    if (player.stream) { try { player.stream.end(); } catch (e) { /* ignore */ } }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*'
    });
    if (res.flushHeaders) res.flushHeaders();
    player.stream = res;
    player.lastSeen = now();
    sendEvent(res, 'players', snapshot(room));
    res.on('close', () => { if (player.stream === res) player.stream = null; });
    const hb = setInterval(() => {
      if (res.writableEnded) { clearInterval(hb); return; }
      player.lastSeen = now();
      try { res.write(': ping\n\n'); } catch (e) { clearInterval(hb); }
      syncDisasterExpiry(room);
    }, 12000);
    req.on('close', () => clearInterval(hb));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/state') {
    let body;
    try { body = await readBody(req); } catch (e) { return writeJSON(res, 400, { error: 'invalid body' }); }
    const room = getRoom(body.room, false);
    const player = room && room.players.get(body.id);
    if (!player) return writeJSON(res, 404, { error: '会话已过期' });
    player.lastSeen = now();
    const wasDowned = !!player.downed;
    ['progress', 'minutes', 'stamina', 'water', 'morale', 'status', 'inSafeHouse', 'ended', 'outcome', 'downed', 'score', 'zodiacId', 'name', 'mountainId'].forEach(k => {
      if (body[k] !== undefined) player[k] = body[k];
    });
    // 挑战失败（非登顶结束）立即标记为倒地，并广播给房间所有人，让队友在山道旁能看到倒下的玩家
    const failed = !!(player.ended && player.outcome && player.outcome !== 'summit');
    if (failed) {
      player.downed = true;
      if (!wasDowned) {
        player.downedAt = now();
        player.failReason = String(body.failReason || '').slice(0, 80);
        broadcast(room, 'notice', {
          text: player.name + ' 挑战失败，倒在了 ' + Math.round(player.progress || 0) + '% 山道旁'
        });
      }
    } else {
      // 登顶成功 / 尚未结束 / 重新开局：站起并清空倒地记录
      player.downed = false;
      player.downedAt = 0;
      player.failReason = '';
    }
    broadcastPlayers(room);
    return writeJSON(res, 200, { ok: true, downed: player.downed });
  }

  if (req.method === 'POST' && pathname === '/api/disaster') {
    let body;
    try { body = await readBody(req); } catch (e) { return writeJSON(res, 400, { error: 'invalid body' }); }
    const room = getRoom(body.room, false);
    const player = room && room.players.get(body.id);
    if (!player) return writeJSON(res, 404, { error: '会话已过期' });
    player.lastSeen = now();
    if (body.action === 'clear') {
      room.disaster = null;
      broadcast(room, 'disaster', null);
    } else if (body.action === 'trigger') {
      syncDisasterExpiry(room);
      if (!room.disaster && body.disasterId) {
        const persist = Math.max(1, Math.min(5, Number(body.stepsLeft) || 2));
        room.disaster = { id: String(body.disasterId), stepsLeft: persist, startedAt: now(), by: player.name };
        broadcast(room, 'disaster', { id: room.disaster.id, stepsLeft: persist });
        broadcast(room, 'notice', { text: player.name + ' 遭遇了灾害，全队需共同应对！' });
      }
    }
    return writeJSON(res, 200, { ok: true, disaster: room.disaster });
  }

  if (req.method === 'POST' && pathname === '/api/chat') {
    let body;
    try { body = await readBody(req); } catch (e) { return writeJSON(res, 400, { error: 'invalid body' }); }
    const room = getRoom(body.room, false);
    const player = room && room.players.get(body.id);
    if (!player) return writeJSON(res, 404, { error: '会话已过期' });
    player.lastSeen = now();
    const msg = {
      type: ['chat', 'cheer', 'water'].includes(body.type) ? body.type : 'chat',
      name: player.name,
      text: String(body.text || '').slice(0, 80),
      at: now()
    };
    broadcast(room, 'chat', msg);
    return writeJSON(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/leave') {
    let body;
    try { body = await readBody(req); } catch (e) { return writeJSON(res, 400, { error: 'invalid body' }); }
    const room = getRoom(body.room, false);
    if (room && room.players.has(body.id)) {
      const p = room.players.get(body.id);
      if (p.stream) { try { p.stream.end(); } catch (e) { /* ignore */ } }
      room.players.delete(body.id);
      broadcast(room, 'notice', { text: p.name + ' 离开了队伍' });
      broadcastPlayers(room);
    }
    return writeJSON(res, 200, { ok: true });
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    return serveStatic(req, res, pathname);
  }
  writeJSON(res, 405, { error: 'method not allowed' });
});

server.listen(PORT, HOST, () => {
  console.log('\n🏔 北京名山登顶记 3D · 联机服务器已启动');
  console.log('   本机访问: http://' + HOST + ':' + PORT);
  console.log('   房间上限: ' + MAX_PLAYERS + ' 人；让局域网好友加入：node server.js --host 0.0.0.0 --port ' + PORT);
  console.log('   Ctrl+C 停止\n');
});
