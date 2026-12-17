import React, { useState } from 'react';
import { Bot, MapPin, Mic, Send, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { AssistantReply, queryAIAssistant } from '../game/AIAssistant';
import { MISSION_CATALOG } from '../game/MissionManager';
import { gameAudio } from '../game/GameAudio';

interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  items?: AssistantReply['matchedProducts'];
}

const SUGGESTIONS = [
  'Where can I find milk?',
  'Find products under ₹100',
  'Show active discounts',
  'Where is cooking oil?',
  'Explain my mission',
];

export const AIAssistantPanel: React.FC = () => {
  const open = useGameStore((s) => s.assistantModalOpen);
  const setOpen = useGameStore((s) => s.setAssistantModalOpen);
  const shelves = useGameStore((s) => s.shelves);
  const offerRules = useGameStore((s) => s.offerRules);
  const mode = useGameStore((s) => s.mode);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const setGuidedShelfId = useGameStore((s) => s.setGuidedShelfId);
  const pushToast = useGameStore((s) => s.pushToast);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'init',
      role: 'assistant',
      text: 'Namaste! I am your SUPER MART Shopping Assistant. Ask me where any product is, find discounts, or search within a ₹ budget!',
    },
  ]);

  if (!open) return null;

  const submitQuery = (textRaw: string) => {
    const q = textRaw.trim();
    if (!q) return;
    gameAudio.playUIClick();

    const missionDef = mode === 'mission' ? MISSION_CATALOG[activeMissionId] : undefined;
    const reply = queryAIAssistant(q, shelves, offerRules, missionDef);

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: q },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: reply.text,
        items: reply.matchedProducts,
      },
    ]);
    setInput('');
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      pushToast('Voice Input Unavailable', 'Type your question in the box or click a suggestion.', 'info');
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
      };
      rec.lang = 'en-IN';
      rec.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript;
        if (transcript) submitQuery(transcript);
      };
      rec.start();
    } catch {
      pushToast('Voice Input Unavailable', 'Please type your question below.', 'info');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 48,
        background: 'rgba(5, 8, 15, 0.42)',
        display: 'flex',
        justifyContent: 'flex-end',
        padding: 18,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(410px, 94vw)',
          height: '100%',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #38bdf8, #2563eb)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Bot size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>AI Shopping Assistant</div>
              <div style={{ fontSize: 11, color: '#93c5fd' }}>Live Store Inventory & Navigation</div>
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

        {/* Suggested Prompts */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              className="ios-btn ios-pill"
              onClick={() => submitQuery(s)}
              style={{
                padding: '5px 10px',
                fontSize: 11,
                background: 'rgba(56, 189, 248, 0.16)',
                color: '#bae6fd',
                border: '1px solid rgba(56, 189, 248, 0.3)',
              }}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Messages Feed */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            paddingRight: 4,
          }}
        >
          {messages.map((m) => (
            <div
              key={m.id}
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '90%',
                padding: '10px 13px',
                borderRadius: 14,
                background:
                  m.role === 'user' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255,255,255,0.1)',
                fontSize: 12.5,
                lineHeight: 1.45,
              }}
            >
              <div>{m.text}</div>
              {m.items && m.items.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {m.items.map((item) => (
                    <div
                      key={item.product.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 9px',
                        borderRadius: 10,
                        background: 'rgba(0, 0, 0, 0.25)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 12 }}>{item.product.name}</div>
                        <div style={{ fontSize: 11, color: '#34d399' }}>
                          ₹{item.effectivePrice} • {item.product.departmentLabel}
                          {item.offerBadge ? ` • ${item.offerBadge}` : ''}
                        </div>
                      </div>
                      {item.shelfId && (
                        <button
                          className="ios-btn ios-pill"
                          onClick={() => {
                            setGuidedShelfId(item.shelfId!);
                            pushToast(`Guiding to ${item.product.name}`, 'Look for the cyan marker on Map & Shelf.', 'info');
                            setOpen(false);
                          }}
                          style={{
                            padding: '5px 10px',
                            background: '#0ea5e9',
                            color: '#fff',
                            fontSize: 11,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            flexShrink: 0,
                          }}
                        >
                          <MapPin size={12} />
                          Guide Me
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(input);
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask where milk, oil, or deals are..."
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.18)',
              background: 'rgba(0,0,0,0.35)',
              color: '#fff',
              fontSize: 13,
              outline: 'none',
            }}
          />
          <button
            type="button"
            className="ios-btn ios-pill"
            onClick={handleVoiceInput}
            title="Voice Search"
            style={{
              width: 38,
              height: 38,
              background: 'rgba(255,255,255,0.12)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Mic size={16} />
          </button>
          <button
            type="submit"
            className="ios-btn ios-pill"
            style={{
              width: 38,
              height: 38,
              background: '#10b981',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
};
