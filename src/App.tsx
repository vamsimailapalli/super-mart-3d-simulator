import React, { Component, ErrorInfo, ReactNode, useEffect } from 'react';
import { GameScene } from './game/GameScene';
import { LoadingScreen } from './ui/LoadingScreen';
import { MainMenu } from './ui/MainMenu';
import { GameHUD } from './ui/GameHUD';
import { PauseMenu } from './ui/PauseMenu';
import { CheckoutPanel } from './ui/CheckoutPanel';
import { InvoiceScreen } from './ui/InvoiceScreen';
import { AIAssistantPanel } from './ui/AIAssistantPanel';
import { LoyaltyCardModal } from './ui/LoyaltyCardModal';
import { CCTVPanel } from './ui/CCTVPanel';
import { ManagementDashboard } from './ui/ManagementDashboard';
import { MultiplayerPanel } from './ui/MultiplayerPanel';
import { PerformanceMonitor } from './ui/PerformanceMonitor';
import { CinematicOverlay } from './ui/CinematicOverlay';
import { GameCompletedScreen } from './ui/GameCompletedScreen';
import { useGameStore } from './store/useGameStore';
import { gameRefs } from './game/gameRefs';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SUPER MART runtime error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#090e1a',
            color: '#fff',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div className="ios-glass ios-card" style={{ maxWidth: 460, padding: 28 }}>
            <h2 style={{ fontSize: 20, marginBottom: 10 }}>3D Graphics Initialization Issue</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 16 }}>
              {this.state.message || 'WebGL context could not be initialized.'}
            </p>
            <button
              className="ios-btn ios-pill"
              onClick={() => window.location.reload()}
              style={{ padding: '11px 22px', background: '#10b981', color: '#fff' }}
            >
              Reload SUPER MART
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__SUPERMART__ = {
      getTelemetry: () => {
        const s = useGameStore.getState();
        return {
          screen: s.screen,
          mode: s.mode,
          assetsReady: s.assetsReady,
          playerPos: gameRefs.playerPos.toArray(),
          playerYaw: gameRefs.playerYaw,
          playerAnim: gameRefs.playerAnim,
          playerSpeed: gameRefs.playerSpeed,
          leftFootY: gameRefs.leftFootY,
          rightFootY: gameRefs.rightFootY,
          grabbedTrolleyId: gameRefs.grabbedTrolleyId,
          handleGripWeight: gameRefs.handleGripWeight,
          handleLeftWorld: gameRefs.handleLeftWorld.toArray(),
          handleRightWorld: gameRefs.handleRightWorld.toArray(),
          leftHandWorld: gameRefs.leftHandWorld.toArray(),
          rightHandWorld: gameRefs.rightHandWorld.toArray(),
          trolleys: Object.fromEntries(
            Object.entries(gameRefs.trolleys).map(([id, t]) => [
              id,
              { pos: t.pos.toArray(), yaw: t.yaw, wheelAngle: t.wheelAngle },
            ])
          ),
          cart: s.cart,
          prompt: s.prompt,
          checkoutPhase: s.checkoutPhase,
          journeyStage: s.journeyStage,
          weather: s.weather,
          timeOfDay: s.timeOfDay,
          invoice: s.invoice,
        };
      },
      // Convenience inspection helper for automated E2E positioning tests
      getStore: () => useGameStore.getState(),
    };
  }, []);

  return (
    <SceneErrorBoundary>
      <GameScene />
      <LoadingScreen />
      <MainMenu />
      <GameHUD />
      <PauseMenu />
      <CheckoutPanel />
      <InvoiceScreen />
      <AIAssistantPanel />
      <LoyaltyCardModal />
      <CCTVPanel />
      <ManagementDashboard />
      <MultiplayerPanel />
      <PerformanceMonitor />
      <CinematicOverlay />
      <GameCompletedScreen />
    </SceneErrorBoundary>
  );
}

export default App;
