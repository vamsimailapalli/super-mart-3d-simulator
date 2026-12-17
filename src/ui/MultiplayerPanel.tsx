import React, { useState } from 'react';
import { MessageSquare, Send, Users, Wifi, WifiOff, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { multiplayerClient } from '../game/MultiplayerClient';

const QUICK_CHATS = [
  'On my way to Dairy!',
  'Found a great festival discount!',
  'Meet at Billing Counter Lane 1!',
  'Can someone check Rice prices?',
];

export const MultiplayerPanel: React.FC = () => {
  const open = useGameStore((s) => s.multiplayerModalOpen);
  const setOpen = useGameStore((s) => s.setMultiplayerModalOpen);
  const connected = useGameStore((s) => s.multiplayerConnected);
  const status = useGameStore((s) => s.multiplayerStatus);
  const localPlayerName = useGameStore((s) => s.localPlayerName);
  const setLocalPlayerName = useGameStore((s) => s.setLocalPlayerName);
  const remotePlayers = useGameStore((s) => s.remotePlayers);
  const chatMessages = useGameStore((s) => s.chatMessages);

  const [chatText, setChatText] = useState('');

  if (!open) return null;

  const remoteList = Object.values(remotePlayers);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 52,
        background: 'rgba(5, 8, 15, 0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(480px, 95vw)',
          maxHeight: '88vh',
          overflowY: 'auto',
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Users size={20} color="#38bdf8" />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Multiplayer Shopping</h2>
              <div style={{ fontSize: 11.5, color: connected ? '#34d399' : '#fbbf24' }}>{status}</div>
            </div>
          </div>
          <button
            className="ios-btn ios-pill"
            onClick={() => setOpen(false)}
            style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.1)', color: '#fff' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Name & Connect Controls */}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={localPlayerName}
            onChange={(e) => setLocalPlayerName(e.target.value)}
            disabled={connected}
            placeholder="Your Shopper Name"
            style={{
              flex: 1,
              padding: '9px 13px',
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.18)',
              background: 'rgba(0,0,0,0.32)',
              color: '#fff',
              fontSize: 13,
            }}
          />
          {!connected ? (
            <button
              className="ios-btn ios-pill"
              onClick={() => multiplayerClient.connect(localPlayerName || 'Shopper')}
              style={{
                padding: '9px 16px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: '#fff',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Wifi size={15} />
              Join Store
            </button>
          ) : (
            <button
              className="ios-btn ios-pill"
              onClick={() => multiplayerClient.disconnect()}
              style={{
                padding: '9px 16px',
                background: 'rgba(239,68,68,0.8)',
                color: '#fff',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <WifiOff size={15} />
              Leave
            </button>
          )}
        </div>

        {/* Active Remote Players */}
        <div
          style={{
            padding: 12,
            borderRadius: 12,
            background: 'rgba(255,255,255,0.05)',
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            Online Shoppers in Session ({connected ? remoteList.length + 1 : 0})
          </div>
          {!connected ? (
            <div style={{ color: 'var(--text-secondary)' }}>
              Connect to the WebSocket server (<code>npm run multiplayer</code>) to shop in real time with another browser tab!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ color: '#34d399', fontWeight: 600 }}>• {localPlayerName} (You)</div>
              {remoteList.map((rp) => (
                <div key={rp.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    • <strong style={{ color: rp.color }}>{rp.name}</strong> ({rp.hasTrolley ? 'Pushing Trolley' : 'Walking'})
                  </span>
                  <span>{rp.cartCount} items</span>
                </div>
              ))}
              {remoteList.length === 0 && (
                <div style={{ color: 'var(--text-secondary)' }}>
                  Open a second tab and click Join Store to see each other in 3D!
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Multiplayer Chat */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700 }}>
            <MessageSquare size={14} color="#38bdf8" />
            Live Store Chat
          </div>
          <div
            style={{
              height: 120,
              overflowY: 'auto',
              padding: 10,
              borderRadius: 12,
              background: 'rgba(0,0,0,0.32)',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              fontSize: 12,
            }}
          >
            {chatMessages.length === 0 ? (
              <span style={{ color: 'var(--text-secondary)' }}>No messages yet...</span>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id}>
                  <strong style={{ color: '#38bdf8' }}>{m.senderName}: </strong>
                  <span>{m.text}</span>
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {QUICK_CHATS.map((qc) => (
              <button
                key={qc}
                className="ios-btn ios-pill"
                disabled={!connected}
                onClick={() => multiplayerClient.sendChat(qc)}
                style={{
                  padding: '4px 9px',
                  fontSize: 10.5,
                  background: 'rgba(255,255,255,0.08)',
                  color: connected ? '#e2e8f0' : 'rgba(255,255,255,0.3)',
                }}
              >
                {qc}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              multiplayerClient.sendChat(chatText);
              setChatText('');
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              disabled={!connected}
              placeholder={connected ? 'Send message to shoppers...' : 'Join store to chat...'}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.16)',
                background: 'rgba(0,0,0,0.3)',
                color: '#fff',
                fontSize: 12.5,
              }}
            />
            <button
              type="submit"
              disabled={!connected}
              className="ios-btn ios-pill"
              style={{
                width: 36,
                height: 36,
                background: connected ? '#10b981' : 'rgba(255,255,255,0.1)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
