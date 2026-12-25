// Phone Bowling - tiny web + WebSocket relay server.
// Serves the game page (/) and the phone controller (/phone),
// and relays messages between the phones and the game.

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // QR code for the phone link: /qr?url=https://...
  if (url.pathname === '/qr') {
    try {
      const svg = await QRCode.toString(url.searchParams.get('url') || '', { type: 'svg', margin: 1 });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      res.end(svg);
    } catch {
      res.writeHead(400); res.end();
    }
    return;
  }

  let p = url.pathname;
  if (p === '/') p = '/game.html';
  if (p === '/phone') p = '/phone.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }

  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
let game = null;               // the PC game page
const phones = new Map();      // id -> { ws, name }
let nextId = 1;

const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };

wss.on('connection', (ws, req) => {
  const role = new URL(req.url, 'http://localhost').searchParams.get('role');

  if (role === 'game') {
    game = ws;
    console.log('Game screen connected');
    send(ws, { type: 'phones', list: [...phones].map(([id, p]) => ({ id, name: p.name, look: p.look })) });
    ws.on('message', (data) => {
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m.to === 'all') phones.forEach((p) => send(p.ws, m));
      else if (phones.has(m.to)) send(phones.get(m.to).ws, m);
    });
    ws.on('close', () => { if (game === ws) game = null; });
    return;
  }

  // Otherwise it's a phone
  const id = nextId++;
  phones.set(id, { ws, name: 'Player', look: null });
  send(ws, { type: 'welcome', id });
  ws.on('message', (data) => {
    let m; try { m = JSON.parse(data); } catch { return; }
    if ((m.type === 'hello' || m.type === 'look') && m.look && typeof m.look === 'object') phones.get(id).look = m.look;
    if (m.type === 'hello' && m.name) {
      phones.get(id).name = String(m.name).slice(0, 16);
      console.log(`Phone joined: ${phones.get(id).name}`);
    }
    send(game, { ...m, from: id });
  });
  ws.on('close', () => {
    phones.delete(id);
    send(game, { type: 'bye', from: id });
  });
});

server.listen(PORT, () => {
  console.log(`\n🎳 Phone Bowling running on port ${PORT}\n`);
  console.log(`  On this PC:     http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  On your Wi-Fi:  http://${a.address}:${PORT}`);
    }
  }
  console.log(`\n  Phones need HTTPS for motion sensors. In a second terminal run:`);
  console.log(`    cloudflared tunnel --url http://localhost:${PORT}`);
  console.log(`  then open the https://....trycloudflare.com address on this PC.\n`);
});
