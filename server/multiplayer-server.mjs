import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const SERVE_DIST = process.env.SERVE_DIST === '1' || process.argv.includes('--serve-dist');
const PORT = Number(process.env.PORT || process.env.MULTIPLAYER_PORT || (SERVE_DIST ? 5188 : 5189));
const HOST = process.env.MULTIPLAYER_HOST || '127.0.0.1';

const AVATAR_COLORS = ['#ef4444', '#10b981', '#f59e0b', '#a855f7', '#06b6d4', '#ec4899'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', players: players.size }));
    return;
  }

  if (!SERVE_DIST) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const safeRel = path.normalize(urlPath === '/' ? 'index.html' : urlPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safeRel);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });

/** @type {Map<string, any>} */
const players = new Map();
/** @type {Map<import('ws').WebSocket, string>} */
const socketToId = new Map();
let seq = 0;

function broadcast(payload, excludeSocket = null) {
  const msg = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1 && client !== excludeSocket) {
      client.send(msg);
    }
  }
}

wss.on('connection', (ws) => {
  seq += 1;
  const playerId = `player-${seq}`;
  const color = AVATAR_COLORS[(seq - 1) % AVATAR_COLORS.length];

  const initialState = {
    id: playerId,
    name: `Shopper-${seq}`,
    color,
    position: [0, 0, 23.2],
    rotationY: 0,
    animState: 'idle',
    hasTrolley: false,
    cartCount: 0,
  };

  players.set(playerId, initialState);
  socketToId.set(ws, playerId);

  ws.send(
    JSON.stringify({
      type: 'welcome',
      playerId,
      color,
      players: Array.from(players.values()),
    })
  );

  broadcast({ type: 'player_join', player: initialState }, ws);

  ws.on('message', (raw) => {
    try {
      const data = JSON.parse(raw.toString());
      const current = players.get(playerId);
      if (!current) return;

      if (data.type === 'join') {
        current.name = String(data.name || current.name).slice(0, 24);
        broadcast({ type: 'player_update', player: current });
      } else if (data.type === 'pose') {
        if (Array.isArray(data.position) && data.position.length === 3) {
          current.position = data.position;
        }
        if (typeof data.rotationY === 'number') current.rotationY = data.rotationY;
        if (typeof data.animState === 'string') current.animState = data.animState;
        if (typeof data.hasTrolley === 'boolean') current.hasTrolley = data.hasTrolley;
        if (typeof data.cartCount === 'number') current.cartCount = data.cartCount;
        if (typeof data.name === 'string') current.name = data.name.slice(0, 24);

        broadcast({ type: 'player_update', player: current }, ws);
      } else if (data.type === 'chat') {
        const chatMsg = {
          id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderId: playerId,
          senderName: current.name,
          text: String(data.text || '').slice(0, 180),
          timestamp: Date.now(),
        };
        broadcast({ type: 'chat', message: chatMsg });
      }
    } catch {
      // Ignore malformed payloads
    }
  });

  ws.on('close', () => {
    socketToId.delete(ws);
    players.delete(playerId);
    broadcast({ type: 'player_leave', playerId });
  });
});

server.listen(PORT, HOST, () => {
  console.log(
    `[SUPER MART] ${SERVE_DIST ? `App + WebSocket server running at http://${HOST}:${PORT}` : `WebSocket server listening on ws://${HOST}:${PORT}/ws`}`
  );
});
