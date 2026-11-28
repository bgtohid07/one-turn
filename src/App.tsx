import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AchievementsModal } from './components/AchievementsModal';
import { GameHUD } from './components/GameHUD';
import { GameOverModal, type GlobalPublishStatus } from './components/GameOverModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  submitGlobalScore,
  subscribeGlobalLeaderboard,
} from './firebase';
import { GameEngine } from './game/GameEngine';
import { sanitizeArcadeTag } from './game/globalScoreValidation';
import { ACHIEVEMENTS } from './game/rules';
import {
  loadAchievementProgress,
  loadBestScore,
  loadLeaderboard,
  loadPlayerTag,
  loadSettings,
  recordLeaderboardScore,
  resetCustomLeaderboard,
  savePlayerTag,
  saveSettings,
} from './game/storage';
import type {
  GamePhase,
  GameSettings,
  HUDState,
  LeaderboardEntry,
  RunSummary,
} from './game/types';

type ActiveModal = null | 'howto' | 'leaderboard' | 'achievements' | 'settings';

const INITIAL_HUD: HUDState = {
  phase: 'title',
  score: 0,
  bestScore: 0,
  energy: 0,
  combo: 1,
  comboProgress: 0,
  timeSurvived: 0,
  shields: 3,
  maxShields: 3,
  lastHitAt: 0,
  dashCooldownRatio: 0,
  shiftKind: 'standard',
  shiftLabel: 'Standard',
  shiftHint: 'Collect energy · Survive the turns',
  shiftTimeLeft: 15,
  shiftWarning: false,
  gravityAngle: Math.PI * 0.5,
  shiftsSurvived: 0,
  turnToast: null,
  achievementToast: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HUDState>(() => ({
    ...INITIAL_HUD,
    bestScore: loadBestScore(),
  }));
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [scoreSaved, setScoreSaved] = useState(false);
  const [globalPublishStatus, setGlobalPublishStatus] = useState<GlobalPublishStatus>('idle');
  const [globalPublishError, setGlobalPublishError] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [globalLeaderboard, setGlobalLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [achievementProgress, setAchievementProgress] = useState(() => loadAchievementProgress());
  const [playerTag, setPlayerTag] = useState<string>(() => loadPlayerTag());
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // Refs for stable GameEngine callbacks without tearing down the canvas
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Track Firebase Google Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to real-time Firestore global scores when Leaderboard modal is open
  useEffect(() => {
    if (activeModal !== 'leaderboard' || !authReady) return;
    setGlobalLoading(true);
    setGlobalError(null);

    const unsub = subscribeGlobalLeaderboard(
      (entries) => {
        setGlobalLeaderboard(entries);
        setGlobalLoading(false);
        setGlobalError(null);
      },
      (friendlyError) => {
        setGlobalError(friendlyError);
        setGlobalLoading(false);
      }
    );

    return () => unsub();
  }, [activeModal, authReady]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      setIsTouchDevice(window.matchMedia('(pointer: coarse)').matches);
    }
  }, []);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const curr = settingsRef.current;
    const next: GameSettings = { ...curr, muted: !curr.muted };
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const toggleMuteRef = useRef(handleToggleMute);
  toggleMuteRef.current = handleToggleMute;

  // Mount persistent Canvas2D GameEngine exactly once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, settingsRef.current, {
      onHUDUpdate: (nextHud) => setHud(nextHud),
      onPhaseChange: (nextPhase) => {
        document.body.dataset.state = nextPhase;
        setPhase(nextPhase);
      },
      onGameOver: (summary) => {
        setRunSummary(summary);
        setScoreSaved(false);
        setGlobalPublishStatus('idle');
        setGlobalPublishError(null);
        setAchievementProgress(loadAchievementProgress());
      },
      onAchievementsUpdated: () => {
        setAchievementProgress(loadAchievementProgress());
      },
      onToggleMuteShortcut: () => {
        toggleMuteRef.current();
      },
    });

    engineRef.current = engine;

    // Support ?autostart=1 to boot straight into active play
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      document.body.dataset.state = 'playing';
      engine.startGame(false);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setActiveModal(null);
    setRunSummary(null);
    setScoreSaved(false);
    setGlobalPublishStatus('idle');
    setGlobalPublishError(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startGame();
    canvasRef.current?.focus();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.resumeGame();
    canvasRef.current?.focus();
  }, []);

  const handleMainMenu = useCallback(() => {
    setActiveModal(null);
    setRunSummary(null);
    setGlobalPublishStatus('idle');
    setGlobalPublishError(null);
    engineRef.current?.returnToTitle();
    setAchievementProgress(loadAchievementProgress());
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setGlobalPublishError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setGlobalPublishError('Google sign-in failed. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const publishRunToFirestore = useCallback(
    async (tag: string) => {
      if (!runSummary || globalPublishStatus === 'saving' || globalPublishStatus === 'saved') {
        return;
      }

      const cleanTag = savePlayerTag(sanitizeArcadeTag(tag));
      setPlayerTag(cleanTag);

      // Ensure local copy is saved too
      if (!scoreSaved) {
        const updated = recordLeaderboardScore({
          id: `run-${Date.now()}`,
          name: cleanTag,
          score: runSummary.score,
          energy: runSummary.energy,
          timeSurvived: runSummary.timeSurvived,
          difficulty: runSummary.difficulty,
          date: new Date().toISOString().slice(0, 10),
        });
        setLeaderboard(updated);
        setScoreSaved(true);
      }

      setGlobalPublishError(null);

      try {
        if (!auth.currentUser) {
          setAuthBusy(true);
          await signInWithGoogle();
          setAuthBusy(false);
        }
        setGlobalPublishStatus('saving');
        await submitGlobalScore({
          name: cleanTag,
          score: runSummary.score,
          energy: runSummary.energy,
          timeSurvived: runSummary.timeSurvived,
          difficulty: runSummary.difficulty,
        });
        setGlobalPublishStatus('saved');
      } catch (error) {
        setAuthBusy(false);
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('popup-closed-by-user')) {
          setGlobalPublishStatus('idle');
          return;
        }
        setGlobalPublishStatus('error');
        if (msg.includes('Quota exceeded')) {
          setGlobalPublishError('Daily Firestore quota reached. Saved locally.');
        } else {
          setGlobalPublishError('Could not publish globally. Score saved locally.');
        }
      }
    },
    [runSummary, globalPublishStatus, scoreSaved]
  );

  const handleSaveScore = useCallback(
    (tag: string) => {
      if (!runSummary || scoreSaved) return;
      const cleanTag = savePlayerTag(sanitizeArcadeTag(tag));
      setPlayerTag(cleanTag);
      const updated = recordLeaderboardScore({
        id: `run-${Date.now()}`,
        name: cleanTag,
        score: runSummary.score,
        energy: runSummary.energy,
        timeSurvived: runSummary.timeSurvived,
        difficulty: runSummary.difficulty,
        date: new Date().toISOString().slice(0, 10),
      });
      setLeaderboard(updated);
      setScoreSaved(true);

      // Automatically sync globally when already signed in with Google
      if (auth.currentUser) {
        void publishRunToFirestore(cleanTag);
      }
    },
    [runSummary, scoreSaved, publishRunToFirestore]
  );

  const handleResetCustomScores = useCallback(() => {
    setLeaderboard(resetCustomLeaderboard());
  }, []);

  // Keyboard shortcuts for Title / Game Over start handshake and Escape modal close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.code === 'Escape' && activeModal !== null) {
        e.preventDefault();
        setActiveModal(null);
        return;
      }

      if (inInput || activeModal !== null) return;

      if ((e.code === 'Enter' || e.code === 'Space') && (phase === 'title' || phase === 'gameover')) {
        e.preventDefault();
        handleStart();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, phase, handleStart]);

  const showTouchDash =
    settings.touchControls === 'always' ||
    (settings.touchControls === 'auto' && isTouchDevice);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090C14]">
      {/* Isolated Full-Bleed Canvas Viewport (Never Unmounts) */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label="ONE MORE TURN game arena"
        data-testid="game-canvas"
        className="block w-full h-full outline-none"
      />

      {/* Title Screen Overlay */}
      {phase === 'title' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          unlockedCount={Object.keys(achievementProgress.unlockedIds).length}
          totalAchievements={ACHIEVEMENTS.length}
          onStart={handleStart}
          onOpenHowToPlay={() => setActiveModal('howto')}
          onOpenLeaderboard={() => {
            setLeaderboard(loadLeaderboard());
            setActiveModal('leaderboard');
          }}
          onOpenAchievements={() => {
            setAchievementProgress(loadAchievementProgress());
            setActiveModal('achievements');
          }}
          onOpenSettings={() => setActiveModal('settings')}
        />
      )}

      {/* Active Gameplay Minimal HUD */}
      {(phase === 'playing' || phase === 'paused') && (
        <GameHUD
          hud={hud}
          muted={settings.muted}
          showTouchDash={showTouchDash}
          onPause={handlePause}
          onRestart={handleStart}
          onToggleMute={handleToggleMute}
          onTriggerDash={() => engineRef.current?.triggerDash()}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && activeModal === null && (
        <PauseModal
          score={hud.score}
          energy={hud.energy}
          timeSurvived={hud.timeSurvived}
          shiftLabel={hud.shiftLabel}
          onResume={handleResume}
          onRestart={handleStart}
          onOpenSettings={() => setActiveModal('settings')}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Game Over Modal */}
      {phase === 'gameover' && runSummary && activeModal === null && (
        <GameOverModal
          summary={runSummary}
          initialTag={playerTag}
          scoreSaved={scoreSaved}
          globalStatus={globalPublishStatus}
          globalError={globalPublishError}
          isSignedIn={Boolean(firebaseUser)}
          authBusy={authBusy}
          onSaveScore={handleSaveScore}
          onPublishGlobal={(tag) => {
            void publishRunToFirestore(tag);
          }}
          onPlayAgain={handleStart}
          onOpenLeaderboard={() => {
            setLeaderboard(loadLeaderboard());
            setActiveModal('leaderboard');
          }}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Secondary Modals */}
      {activeModal === 'howto' && (
        <HowToPlayModal
          onClose={() => setActiveModal(null)}
          onStart={phase === 'title' ? handleStart : undefined}
        />
      )}

      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          localEntries={leaderboard}
          globalEntries={globalLeaderboard}
          globalLoading={globalLoading}
          globalError={globalError}
          currentUid={firebaseUser?.uid ?? null}
          userEmail={firebaseUser?.email ?? null}
          authBusy={authBusy}
          onSignIn={() => {
            void handleGoogleSignIn();
          }}
          onSignOut={() => {
            void handleGoogleSignOut();
          }}
          onResetCustom={handleResetCustomScores}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'achievements' && (
        <AchievementsModal
          unlockedIds={achievementProgress.unlockedIds}
          totalRuns={achievementProgress.totalRuns}
          totalEnergy={achievementProgress.totalEnergy}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
