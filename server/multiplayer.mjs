import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 8080;
const DIST_DIR = path.resolve('dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mpeg': 'audio/mpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const rooms = new Map();

function genRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? genRoomCode() : code;
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcast(room, msg, excludeId = null) {
  const payload = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.id !== excludeId && p.ws.readyState === 1) {
      p.ws.send(payload);
    }
  }
}

function roomRoster(room) {
  return [...room.players.values()].map((p) => ({
    id: p.id,
    name: p.name,
    riderIndex: p.riderIndex,
    vehicleId: p.vehicleId || 'motorcycle',
    isHost: p.id === room.hostId,
  }));
}

const server = http.createServer((req, res) => {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('MH 26 Rider Multiplayer Server running. Run `npm run build` for static bundle or use Vite dev server.');
    return;
  }
  const cleanUrl = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });
let nextPlayerId = 1;

wss.on('connection', (ws) => {
  const playerId = `p${nextPlayerId++}`;
  let currentRoom = null;

  const leaveCurrentRoom = () => {
    if (!currentRoom) return;
    currentRoom.players.delete(playerId);
    if (currentRoom.players.size === 0) {
      rooms.delete(currentRoom.code);
    } else {
      if (currentRoom.hostId === playerId) {
        currentRoom.hostId = [...currentRoom.players.keys()][0];
      }
      broadcast(currentRoom, {
        type: 'room_update',
        hostId: currentRoom.hostId,
        players: roomRoster(currentRoom),
        leftId: playerId,
      });
    }
    currentRoom = null;
  };

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'create_room') {
      leaveCurrentRoom();
      const code = genRoomCode();
      const room = {
        code,
        hostId: playerId,
        inGame: false,
        settings: msg.settings || {},
        players: new Map(),
      };
      room.players.set(playerId, {
        id: playerId,
        name: String(msg.name || 'MH26 Rider').slice(0, 20),
        riderIndex: Number(msg.riderIndex) || 0,
        vehicleId: String(msg.vehicleId || 'motorcycle'),
        ws,
      });
      rooms.set(code, room);
      currentRoom = room;
      send(ws, {
        type: 'room_created',
        code,
        playerId,
        hostId: room.hostId,
        players: roomRoster(room),
      });
    } else if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase().replace(/^MH26-/, '');
      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: 'room_error', error: `Room "${code}" not found.` });
        return;
      }
      if (room.players.size >= 8) {
        send(ws, { type: 'room_error', error: `Room "${code}" is full (max 8 riders).` });
        return;
      }
      leaveCurrentRoom();
      room.players.set(playerId, {
        id: playerId,
        name: String(msg.name || 'MH26 Friend').slice(0, 20),
        riderIndex: Number(msg.riderIndex) || 0,
        vehicleId: String(msg.vehicleId || 'motorcycle'),
        ws,
      });
      currentRoom = room;
      send(ws, {
        type: 'room_joined',
        code,
        playerId,
        hostId: room.hostId,
        players: roomRoster(room),
        settings: room.settings,
      });
      broadcast(room, {
        type: 'room_update',
        hostId: room.hostId,
        players: roomRoster(room),
        joinedName: String(msg.name || 'Friend'),
      }, playerId);
    } else if (msg.type === 'leave_room') {
      leaveCurrentRoom();
    } else if (msg.type === 'start_game' && currentRoom && currentRoom.hostId === playerId) {
      currentRoom.inGame = true;
      currentRoom.settings = msg.settings || currentRoom.settings;
      broadcast(currentRoom, {
        type: 'game_started',
        settings: currentRoom.settings,
        parcelLmId: msg.parcelLmId,
        dropLmId: msg.dropLmId,
      });
    } else if (msg.type === 'state' && currentRoom) {
      broadcast(currentRoom, {
        type: 'peer_state',
        id: playerId,
        vehicleId: msg.vehicleId || 'motorcycle',
        x: msg.x,
        z: msg.z,
        heading: msg.heading,
        speed: msg.speed,
        leanAngle: msg.leanAngle,
        steerAngle: msg.steerAngle,
        crashState: msg.crashState,
        hasParcel: msg.hasParcel,
        holdTime: msg.holdTime,
      }, playerId);
    } else if (msg.type === 'parcel_event' && currentRoom) {
      broadcast(currentRoom, {
        type: 'parcel_event',
        fromId: playerId,
        event: msg.event,
        carrierId: msg.carrierId || null,
        x: msg.x,
        z: msg.z,
        reason: msg.reason || '',
      }, playerId);
    } else if (msg.type === 'hit_player' && currentRoom) {
      const target = currentRoom.players.get(msg.targetId);
      if (target) {
        send(target.ws, {
          type: 'hit_received',
          fromId: playerId,
          fromName: msg.fromName || 'Friend',
          nx: msg.nx,
          nz: msg.nz,
        });
      }
    } else if (msg.type === 'horn' && currentRoom) {
      broadcast(currentRoom, { type: 'peer_horn', id: playerId }, playerId);
    }
  });

  ws.on('close', leaveCurrentRoom);
});

server.listen(PORT, () => {
  console.log(`MH 26 Rider Multiplayer Server listening on http://localhost:${PORT} (WS: /ws)`);
});
