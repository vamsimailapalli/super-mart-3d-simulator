import React from 'react';
import { Maximize2, Minimize2, Volume2, VolumeX, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { QualitySetting } from '../state/gameTypes';
import { perfTelemetry } from '../game/DeviceCapabilities';
import { gameAudio } from '../game/GameAudio';
import { voiceAnnouncements } from '../game/VoiceAnnouncements';

export const SettingsMenu: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setQualityPreset = useGameStore((s) => s.setQualityPreset);

  const presets: QualitySetting[] = ['AUTO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA'];
  const currentSetting = settings.qualitySetting || settings.quality;

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      updateSettings({ isFullscreen: true });
    } else {
      document.exitFullscreen?.().catch(() => {});
      updateSettings({ isFullscreen: false });
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        background: 'rgba(5, 8, 15, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="ios-glass ios-card anim-spring-in"
        style={{
          width: 'min(480px, 94vw)',
          padding: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>Game Settings</h2>
          <button
            className="ios-btn ios-pill"
            onClick={() => {
              gameAudio.playUIClick();
              onClose();
            }}
            style={{ width: 32, height: 32, background: 'rgba(255,255,255,0.12)', color: '#fff' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Graphics Quality Preset */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
              GRAPHICS QUALITY
            </span>
            <span style={{ fontSize: 11, color: '#34d399', fontWeight: 600 }}>
              Active: {settings.quality} ({perfTelemetry.gpuRenderer.slice(0, 28)})
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
            {presets.map((p) => {
              const active = currentSetting === p;
              return (
                <button
                  key={p}
                  className="ios-btn ios-pill"
                  onClick={() => {
                    gameAudio.playUIClick();
                    setQualityPreset(p, perfTelemetry.recommendedPreset);
                  }}
                  style={{
                    padding: '9px 4px',
                    fontSize: 11.5,
                    background: active ? '#10b981' : 'rgba(255,255,255,0.08)',
                    color: '#fff',
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio & Volume */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Master Audio</span>
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                const next = !settings.soundEnabled;
                updateSettings({ soundEnabled: next });
                gameAudio.setSettings(
                  next,
                  settings.sfxVolume,
                  settings.musicVolume,
                  settings.environmentVolume
                );
                voiceAnnouncements.setEnabled(settings.voiceAnnouncementsEnabled, next);
              }}
              style={{
                padding: '6px 14px',
                background: settings.soundEnabled ? '#10b981' : 'rgba(255,255,255,0.1)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
              }}
            >
              {settings.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              {settings.soundEnabled ? 'On' : 'Muted'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>Auto Customer Exit Cinematic</span>
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                gameAudio.playUIClick();
                updateSettings({ autoExitCinematic: !settings.autoExitCinematic });
              }}
              style={{
                padding: '6px 14px',
                background: settings.autoExitCinematic ? '#10b981' : 'rgba(255,255,255,0.1)',
                color: '#fff',
                fontSize: 12,
              }}
            >
              {settings.autoExitCinematic ? 'Auto' : 'Manual (V)'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>PA Voice Announcements</span>
            <button
              className="ios-btn ios-pill"
              onClick={() => {
                const next = !settings.voiceAnnouncementsEnabled;
                updateSettings({ voiceAnnouncementsEnabled: next });
                voiceAnnouncements.setEnabled(next, settings.soundEnabled);
              }}
              style={{
                padding: '6px 14px',
                background: settings.voiceAnnouncementsEnabled ? '#10b981' : 'rgba(255,255,255,0.1)',
                color: '#fff',
                fontSize: 12,
              }}
            >
              {settings.voiceAnnouncementsEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Sound Effects Volume</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updateSettings({ sfxVolume: v });
                gameAudio.setSettings(
                  settings.soundEnabled,
                  v,
                  settings.musicVolume,
                  settings.environmentVolume
                );
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Store Environment & Crowd Ambience</span>
              <span>{Math.round(settings.environmentVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.environmentVolume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updateSettings({ environmentVolume: v });
                gameAudio.setSettings(
                  settings.soundEnabled,
                  settings.sfxVolume,
                  settings.musicVolume,
                  v
                );
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Background Music Volume</span>
              <span>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updateSettings({ musicVolume: v });
                gameAudio.setSettings(
                  settings.soundEnabled,
                  settings.sfxVolume,
                  v,
                  settings.environmentVolume
                );
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Mouse / Camera Sensitivity</span>
              <span>{settings.cameraSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => updateSettings({ cameraSensitivity: parseFloat(e.target.value) })}
            />
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>Display Mode</span>
          <button
            className="ios-btn ios-pill"
            onClick={toggleFullscreen}
            style={{
              padding: '8px 14px',
              background: 'rgba(255,255,255,0.12)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
            }}
          >
            {settings.isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {settings.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>
    </div>
  );
};
