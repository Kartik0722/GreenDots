import { PublicRoomSummary } from '../types/game';

type RoomListListener = (rooms: PublicRoomSummary[]) => void;

class GlobalRoomDirectory {
  private rooms: Map<string, PublicRoomSummary & { lastSeen: number }> = new Map();
  private listeners: Set<RoomListListener> = new Set();
  private ws: WebSocket | null = null;
  private activeRoomToAnnounce: PublicRoomSummary | null = null;
  private announceInterval: any = null;
  private pruneInterval: any = null;
  private isConnecting: boolean = false;

  // Public open realtime MQTT WebSocket signaling endpoint for zero-backend global room discovery
  private brokerUrl = 'wss://broker.emqx.io:8084/mqtt';
  private topic = 'chain_reaction_v2/global_rooms';

  constructor() {
    this.initPruneTimer();
  }

  public subscribe(listener: RoomListListener): () => void {
    this.listeners.add(listener);
    // Immediately emit current known rooms
    listener(this.getActiveRooms());

    // Connect to global directory when first listener attaches
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.connectWebSocket();
    }

    return () => {
      this.listeners.delete(listener);
    };
  }

  public announceRoom(summary: PublicRoomSummary) {
    this.activeRoomToAnnounce = summary;
    this.addOrUpdateRoom(summary);

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.connectWebSocket();
    } else {
      this.sendRoomAnnouncement(summary);
    }

    // Start repeating heartbeat announcement every 3 seconds
    if (!this.announceInterval) {
      this.announceInterval = setInterval(() => {
        if (this.activeRoomToAnnounce) {
          this.sendRoomAnnouncement(this.activeRoomToAnnounce);
        }
      }, 3000);
    }
  }

  public removeRoom(roomCode: string) {
    if (this.activeRoomToAnnounce?.roomCode === roomCode) {
      this.activeRoomToAnnounce = null;
    }
    if (this.announceInterval) {
      clearInterval(this.announceInterval);
      this.announceInterval = null;
    }

    this.rooms.delete(roomCode);
    this.broadcastToListeners();

    // Broadcast removal packet
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendPacket({
        type: 'ROOM_CLOSED',
        roomCode,
      });
    }
  }

  public getActiveRooms(): PublicRoomSummary[] {
    const now = Date.now();
    const active: PublicRoomSummary[] = [];

    this.rooms.forEach((entry, code) => {
      // Room is considered active if announced within last 10 seconds
      if (now - entry.lastSeen < 10000) {
        active.push({
          roomCode: entry.roomCode,
          hostName: entry.hostName,
          playerCount: entry.playerCount,
          maxPlayers: entry.maxPlayers,
          boardPreset: entry.boardPreset,
          themeId: entry.themeId,
          confirmMoves: entry.confirmMoves,
          isGameInProgress: entry.isGameInProgress,
          createdAt: entry.createdAt,
        });
      } else {
        this.rooms.delete(code);
      }
    });

    return active.sort((a, b) => b.createdAt - a.createdAt);
  }

  private addOrUpdateRoom(summary: PublicRoomSummary) {
    this.rooms.set(summary.roomCode, {
      ...summary,
      lastSeen: Date.now(),
    });
    this.broadcastToListeners();
  }

  private broadcastToListeners() {
    const list = this.getActiveRooms();
    this.listeners.forEach((listener) => {
      try {
        listener(list);
      } catch (err) {
        console.error('Error in room listener:', err);
      }
    });
  }

  private connectWebSocket() {
    if (this.isConnecting || (this.ws && this.ws.readyState === WebSocket.OPEN)) return;
    this.isConnecting = true;

    try {
      // Connect to open MQTT broker with MQTT 3.1.1 protocol over WSS
      this.ws = new WebSocket(this.brokerUrl, ['mqtt']);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.isConnecting = false;
        this.sendMqttConnect();
      };

      this.ws.onmessage = (event) => {
        this.handleMqttMessage(event.data);
      };

      this.ws.onerror = () => {
        this.isConnecting = false;
      };

      this.ws.onclose = () => {
        this.isConnecting = false;
        this.ws = null;
        // Reconnect after 4s if still has active listeners or announced room
        if (this.listeners.size > 0 || this.activeRoomToAnnounce) {
          setTimeout(() => this.connectWebSocket(), 4000);
        }
      };
    } catch {
      this.isConnecting = false;
    }
  }

  // --- MQTT 3.1.1 Binary Protocol Helpers over WebSockets ---
  private sendMqttConnect() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const clientId = 'cr_' + Math.random().toString(36).substring(2, 10);
    const clientIdBytes = new TextEncoder().encode(clientId);

    // MQTT CONNECT Packet
    const protocolName = new TextEncoder().encode('MQTT');
    const variableHeader = [
      0x00, protocolName.length, ...protocolName,
      0x04, // Protocol Level (4 = 3.1.1)
      0x02, // Clean Session flag
      0x00, 0x3c, // Keepalive 60s
    ];

    const payload = [
      0x00, clientIdBytes.length, ...clientIdBytes,
    ];

    const remainingLength = variableHeader.length + payload.length;
    const packet = new Uint8Array([0x10, remainingLength, ...variableHeader, ...payload]);
    this.ws.send(packet);

    // Subscribe to topic immediately after connect
    setTimeout(() => {
      this.sendMqttSubscribe();
      if (this.activeRoomToAnnounce) {
        this.sendRoomAnnouncement(this.activeRoomToAnnounce);
      }
    }, 100);
  }

  private sendMqttSubscribe() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const topicBytes = new TextEncoder().encode(this.topic);
    const packetId = 1;

    const variableHeader = [0x00, packetId];
    const payload = [0x00, topicBytes.length, ...topicBytes, 0x00]; // QoS 0

    const remainingLength = variableHeader.length + payload.length;
    const packet = new Uint8Array([0x82, remainingLength, ...variableHeader, ...payload]);
    this.ws.send(packet);
  }

  private sendRoomAnnouncement(summary: PublicRoomSummary) {
    this.sendPacket({
      type: 'ROOM_ANNOUNCE',
      room: summary,
    });
  }

  private sendPacket(data: any) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    try {
      const jsonStr = JSON.stringify(data);
      const payloadBytes = new TextEncoder().encode(jsonStr);
      const topicBytes = new TextEncoder().encode(this.topic);

      const variableHeader = [0x00, topicBytes.length, ...topicBytes];
      const remainingLength = variableHeader.length + payloadBytes.length;

      // MQTT PUBLISH packet (QoS 0)
      const packet = new Uint8Array([0x30, remainingLength, ...variableHeader, ...payloadBytes]);
      this.ws.send(packet);
    } catch {}
  }

  private handleMqttMessage(data: ArrayBuffer | string) {
    try {
      if (typeof data === 'string') return;
      const bytes = new Uint8Array(data);
      const packetType = bytes[0] >> 4;

      // Type 3 = PUBLISH
      if (packetType === 3) {
        let offset = 1;
        // Skip remaining length bytes
        while (bytes[offset] & 0x80) offset++;
        offset++;

        const topicLen = (bytes[offset] << 8) | bytes[offset + 1];
        offset += 2 + topicLen;

        const payloadBytes = bytes.subarray(offset);
        const jsonStr = new TextDecoder().decode(payloadBytes);
        const msg = JSON.parse(jsonStr);

        if (msg?.type === 'ROOM_ANNOUNCE' && msg.room) {
          this.addOrUpdateRoom(msg.room);
        } else if (msg?.type === 'ROOM_CLOSED' && msg.roomCode) {
          this.rooms.delete(msg.roomCode);
          this.broadcastToListeners();
        }
      }
    } catch {}
  }

  private initPruneTimer() {
    this.pruneInterval = setInterval(() => {
      const beforeCount = this.rooms.size;
      this.getActiveRooms(); // Cleans expired rooms
      if (this.rooms.size !== beforeCount) {
        this.broadcastToListeners();
      }
    }, 2500);
  }
}

export const globalRoomDirectory = new GlobalRoomDirectory();
