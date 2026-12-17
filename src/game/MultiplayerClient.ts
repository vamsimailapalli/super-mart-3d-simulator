import { RemotePlayerState } from '../state/gameTypes';
import { useGameStore } from '../store/useGameStore';
import { gameRefs } from './gameRefs';

class MultiplayerNetworkClient {
  private ws: WebSocket | null = null;
  private syncTimer: number | null = null;

  public connect(playerName: string) {
    this.disconnect();
    const store = useGameStore.getState();
    store.setLocalPlayerName(playerName);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    store.setMultiplayerConnection(false, 'Connecting to SUPER MART Lobby...');

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'join', name: playerName }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          const s = useGameStore.getState();

          if (msg.type === 'welcome') {
            const map: Record<string, RemotePlayerState> = {};
            for (const p of msg.players || []) {
              if (p.id !== msg.playerId) map[p.id] = p;
            }
            s.setRemotePlayers(map);
            s.setMultiplayerConnection(true, 'Connected (Live Session)', msg.playerId);
            s.pushToast('Multiplayer Connected', `Joined SUPER MART Lobby as ${playerName}`, 'success');
            this.startPoseBroadcast();
          } else if (msg.type === 'player_join' || msg.type === 'player_update') {
            const p = msg.player as RemotePlayerState;
            if (!p || p.id === s.localPlayerId) return;
            s.setRemotePlayers({ ...s.remotePlayers, [p.id]: p });
          } else if (msg.type === 'player_leave') {
            const next = { ...s.remotePlayers };
            delete next[msg.playerId];
            s.setRemotePlayers(next);
          } else if (msg.type === 'chat' && msg.message) {
            s.addChatMessage(msg.message);
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onerror = () => {
        const s = useGameStore.getState();
        s.setMultiplayerConnection(false, 'Server unreachable — run "npm run multiplayer"', null);
      };

      ws.onclose = () => {
        this.stopPoseBroadcast();
        const s = useGameStore.getState();
        if (s.multiplayerConnected) {
          s.setMultiplayerConnection(false, 'Disconnected', null);
          s.setRemotePlayers({});
        }
      };
    } catch {
      store.setMultiplayerConnection(false, 'WebSocket connection failed', null);
    }
  }

  private startPoseBroadcast() {
    this.stopPoseBroadcast();
    this.syncTimer = window.setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const s = useGameStore.getState();
      const cartCount = Object.values(s.cart).reduce((acc, e) => acc + e.quantity, 0);
      this.ws.send(
        JSON.stringify({
          type: 'pose',
          name: s.localPlayerName,
          position: [gameRefs.playerPos.x, gameRefs.playerPos.y, gameRefs.playerPos.z],
          rotationY: gameRefs.playerYaw,
          animState: gameRefs.playerAnim,
          hasTrolley: Boolean(gameRefs.grabbedTrolleyId),
          cartCount,
        })
      );
    }, 55);
  }

  private stopPoseBroadcast() {
    if (this.syncTimer !== null) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  public sendChat(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !text.trim()) return;
    this.ws.send(JSON.stringify({ type: 'chat', text: text.trim() }));
  }

  public disconnect() {
    this.stopPoseBroadcast();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    const s = useGameStore.getState();
    s.setMultiplayerConnection(false, 'Offline (Singleplayer)', null);
    s.setRemotePlayers({});
  }
}

export const multiplayerClient = new MultiplayerNetworkClient();
