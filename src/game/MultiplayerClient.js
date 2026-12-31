export class MultiplayerClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.connected = false;
    this.playerId = null;
    this.roomCode = null;
    this.hostId = null;
    this.players = [];
    this.lastSendAt = 0;
  }

  get isHost() {
    return Boolean(this.roomCode && this.playerId && this.hostId === this.playerId);
  }

  get isInRoom() {
    return Boolean(this.roomCode && this.connected);
  }

  connect() {
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const customUrl = import.meta.env?.VITE_WS_URL;
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = customUrl || `${proto}//${location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = setTimeout(() => {
        if (!this.connected) {
          ws.close();
          reject(new Error('Multiplayer server unreachable. Start it with: npm run server'));
        }
      }, 3500);

      ws.onopen = () => {
        clearTimeout(timer);
        this.connected = true;
        resolve();
      };

      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === 'room_created' || msg.type === 'room_joined') {
          this.roomCode = msg.code;
          this.playerId = msg.playerId;
          this.hostId = msg.hostId;
          this.players = msg.players || [];
          this.handlers.onRoomChange?.(this);
        } else if (msg.type === 'room_update') {
          this.hostId = msg.hostId;
          this.players = msg.players || [];
          this.handlers.onRoomChange?.(this, msg);
        } else if (msg.type === 'room_error') {
          this.handlers.onError?.(msg.error);
        } else if (msg.type === 'game_started') {
          this.handlers.onGameStart?.(msg);
        } else if (msg.type === 'peer_state') {
          this.handlers.onPeerState?.(msg);
        } else if (msg.type === 'parcel_event') {
          this.handlers.onParcelEvent?.(msg);
        } else if (msg.type === 'hit_received') {
          this.handlers.onHitReceived?.(msg);
        } else if (msg.type === 'peer_horn') {
          this.handlers.onPeerHorn?.(msg);
        }
      };

      ws.onclose = () => {
        clearTimeout(timer);
        this.connected = false;
        this.roomCode = null;
        this.playerId = null;
        this.hostId = null;
        this.players = [];
        this.handlers.onRoomChange?.(this);
      };

      ws.onerror = () => {
        clearTimeout(timer);
      };
    });
  }

  send(payload) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  async createRoom(name, riderIndex, vehicleId = 'motorcycle', settings = {}) {
    await this.connect();
    this.send({ type: 'create_room', name, riderIndex, vehicleId, settings });
  }

  async joinRoom(code, name, riderIndex, vehicleId = 'motorcycle') {
    await this.connect();
    this.send({ type: 'join_room', code, name, riderIndex, vehicleId });
  }

  leaveRoom() {
    this.send({ type: 'leave_room' });
    this.roomCode = null;
    this.hostId = null;
    this.players = [];
    this.handlers.onRoomChange?.(this);
  }

  startGame(settings, parcelLmId, dropLmId) {
    this.send({ type: 'start_game', settings, parcelLmId, dropLmId });
  }

  sendState(now, player) {
    if (!this.isInRoom || now - this.lastSendAt < 50) return; // 20 Hz
    this.lastSendAt = now;
    this.send({
      type: 'state',
      vehicleId: player.vehicleSpec?.id || 'motorcycle',
      x: Math.round(player.x * 100) / 100,
      z: Math.round(player.z * 100) / 100,
      heading: Math.round(player.heading * 1000) / 1000,
      speed: Math.round(player.speed * 100) / 100,
      leanAngle: Math.round(player.leanAngle * 1000) / 1000,
      steerAngle: Math.round(player.steerAngle * 1000) / 1000,
      crashState: player.crashState,
      hasParcel: Boolean(player.hasParcel),
      holdTime: Math.round((player.holdTime || 0) * 10) / 10,
    });
  }

  sendParcelEvent(event, extra = {}) {
    if (!this.isInRoom) return;
    this.send({ type: 'parcel_event', event, ...extra });
  }

  sendHitPlayer(targetId, fromName, nx, nz) {
    if (!this.isInRoom) return;
    this.send({ type: 'hit_player', targetId, fromName, nx, nz });
  }

  sendHorn() {
    if (!this.isInRoom) return;
    this.send({ type: 'horn' });
  }
}
