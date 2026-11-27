import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import Board from './Board';
import PieceTray from './PieceTray';
import OpponentMini from './OpponentMini';
import {
  GRID_SIZE,
  createEmptyGrid,
  canPlace,
  placePiece,
  clearLines,
  getClearPreview,
  hasAnyValidMove,
  addGarbageBlocks,
} from '../engine/gridLogic';
import { createRNG, generateTray } from '../engine/rng';
import {
  calculateMoveScore,
  getHighScore,
  saveHighScore,
} from '../engine/scoring';
import {
  isSoundMuted,
  toggleSoundMute,
  playPick,
  playPlace,
  playClear,
  playAttack,
  playGarbage,
  playGameOver,
} from '../engine/sound';

const RUSH_DURATION = 120; // 2 minutes
const SHARED_TURN_SECONDS = 10;

function formatTime(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function GameScreen({
  match,
  playerId,
  sendEvent,
  registerEventHandler,
  onExit,
}) {
  const { mode, seed, players } = match;
  const isSolo = mode === 'solo';
  const opponent = players.find((p) => p.id !== playerId) || {
    id: 'rival',
    name: 'Rival',
  };
  const hostPlayer = players.find((p) => p.isHost) || players[0];

  const boardRef = useRef(null);
  const rngRef = useRef(null);

  // Initialize deterministic RNG & opening tray once per match
  const [grid, setGrid] = useState(() => createEmptyGrid());
  const [tray, setTray] = useState(() => {
    const rng = createRNG(seed);
    rngRef.current = rng;
    return generateTray(rng, createEmptyGrid());
  });

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => getHighScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [combo, setCombo] = useState(0);
  const [muted, setMuted] = useState(() => isSoundMuted());

  // Animations & visual feedback
  const [flashing, setFlashing] = useState({ rows: [], cols: [] });
  const [justPlaced, setJustPlaced] = useState([]);
  const [shaking, setShaking] = useState(false);
  const [popup, setPopup] = useState(null);

  // Multiplayer state
  const [opponentScore, setOpponentScore] = useState(0);
  const [opponentGrid, setOpponentGrid] = useState(() => createEmptyGrid());
  const [incomingGarbage, setIncomingGarbage] = useState(0);
  const [rushTimeLeft, setRushTimeLeft] = useState(RUSH_DURATION);
  const [activeTurnId, setActiveTurnId] = useState(
    hostPlayer ? hostPlayer.id : playerId
  );
  const [turnTimeLeft, setTurnTimeLeft] = useState(SHARED_TURN_SECONDS);
  const [matchResult, setMatchResult] = useState(null);

  // Active drag state
  const [drag, setDrag] = useState(null);

  // Refs to keep latest values inside pointer & network listeners
  const stateRef = useRef({});
  useEffect(() => {
    stateRef.current = {
      grid,
      tray,
      score,
      combo,
      drag,
      opponentScore,
      incomingGarbage,
      activeTurnId,
      matchResult,
    };
  }, [
    grid,
    tray,
    score,
    combo,
    drag,
    opponentScore,
    incomingGarbage,
    activeTurnId,
    matchResult,
  ]);

  const isMyTurn = mode !== 'shared' || activeTurnId === playerId;

  const triggerShake = useCallback(() => {
    setShaking(true);
    setTimeout(() => setShaking(false), 260);
  }, []);

  const showPopup = useCallback((label, sublabel, color = '#facc15') => {
    const id = Date.now() + Math.random();
    setPopup({ id, label, sublabel, color });
    setTimeout(() => {
      setPopup((prev) => (prev && prev.id === id ? null : prev));
    }, 900);
  }, []);

  // Handle incoming multiplayer events from opponent
  useEffect(() => {
    if (isSolo || !registerEventHandler) return;

    registerEventHandler((payload) => {
      if (!payload || payload.senderId === playerId) return;

      if (payload.type === 'attack_update') {
        if (payload.grid) setOpponentGrid(payload.grid);
        if (typeof payload.score === 'number') setOpponentScore(payload.score);
        if (payload.attack > 0) {
          setIncomingGarbage((g) => g + payload.attack);
          playGarbage();
          triggerShake();
          showPopup(
            `+${payload.attack} INCOMING!`,
            'CLEAR LINES TO COUNTER',
            '#f87171'
          );
        }
      }

      if (payload.type === 'rush_score') {
        if (typeof payload.score === 'number') setOpponentScore(payload.score);
      }

      if (payload.type === 'shared_move') {
        setGrid(payload.grid);
        setTray(payload.tray);
        setOpponentScore(payload.score);
        setActiveTurnId(payload.nextTurnId);
        setTurnTimeLeft(SHARED_TURN_SECONDS);
        playPlace();

        if (payload.gameOver) {
          const myScore = stateRef.current.score;
          const oppScore = payload.score;
          const outcome =
            myScore > oppScore ? 'win' : myScore < oppScore ? 'lose' : 'draw';
          setMatchResult({
            outcome,
            reason: 'No moves left on the shared board!',
          });
        }
      }

      if (payload.type === 'turn_timeout') {
        setOpponentScore(payload.score);
        setActiveTurnId(payload.nextTurnId);
        setTurnTimeLeft(SHARED_TURN_SECONDS);
        showPopup('YOUR TURN!', 'OPPONENT TIMED OUT', '#38bdf8');
      }

      if (payload.type === 'player_lost') {
        if (typeof payload.score === 'number') setOpponentScore(payload.score);
        setMatchResult({
          outcome: 'win',
          reason: `${opponent.name} ran out of moves!`,
        });
      }
    });

    return () => registerEventHandler(null);
  }, [
    isSolo,
    opponent.name,
    playerId,
    registerEventHandler,
    showPopup,
    triggerShake,
  ]);

  // 2-Minute Countdown Timer for Score Rush
  useEffect(() => {
    if (mode !== 'rush' || matchResult) return;

    const timer = setInterval(() => {
      setRushTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          const { score: myS, opponentScore: oppS } = stateRef.current;
          const outcome = myS > oppS ? 'win' : myS < oppS ? 'lose' : 'draw';
          setMatchResult({ outcome, reason: "Time's up!" });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, matchResult]);

  // 10-Second Turn Timer for Shared Board
  useEffect(() => {
    if (mode !== 'shared' || matchResult) return;

    const timer = setInterval(() => {
      setTurnTimeLeft((prev) => {
        if (prev <= 1) {
          if (stateRef.current.activeTurnId === playerId) {
            const penalized = Math.max(0, stateRef.current.score - 50);
            setScore(penalized);
            setActiveTurnId(opponent.id);
            setDrag(null);
            playGarbage();
            showPopup('TIME UP!', '-50 PTS', '#f87171');
            sendEvent({
              type: 'turn_timeout',
              nextTurnId: opponent.id,
              score: penalized,
            });
          }
          return SHARED_TURN_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, matchResult, opponent.id, playerId, sendEvent, showPopup]);

  function getPlacementFromPointer(clientX, clientY, shape, liftY) {
    const boardEl = boardRef.current;
    if (!boardEl) return { row: -1, col: -1, cellSize: 42, valid: false };

    const rect = boardEl.getBoundingClientRect();
    const padding = 6;
    const cellSize = (rect.width - padding * 2) / GRID_SIZE;

    const visualX = clientX;
    const visualY = clientY - liftY;

    const pieceWidth = shape[0].length * cellSize;
    const pieceHeight = shape.length * cellSize;

    const pieceLeft = visualX - pieceWidth / 2;
    const pieceTop = visualY - pieceHeight / 2;

    const col = Math.round((pieceLeft - (rect.left + padding)) / cellSize);
    const row = Math.round((pieceTop - (rect.top + padding)) / cellSize);

    const valid = canPlace(stateRef.current.grid, shape, row, col);
    return { row, col, cellSize, valid };
  }

  function handlePickPiece(piece, index, e) {
    if (matchResult || !isMyTurn) return;
    playPick();

    const liftY = e.pointerType === 'touch' ? 74 : 16;
    const placement = getPlacementFromPointer(
      e.clientX,
      e.clientY,
      piece.shape,
      liftY
    );

    setDrag({
      piece,
      index,
      x: e.clientX,
      y: e.clientY,
      liftY,
      ...placement,
    });
  }

  // Global Pointer Move & Drop
  useEffect(() => {
    function handlePointerMove(e) {
      const current = stateRef.current.drag;
      if (!current) return;

      const placement = getPlacementFromPointer(
        e.clientX,
        e.clientY,
        current.piece.shape,
        current.liftY
      );

      setDrag({
        ...current,
        x: e.clientX,
        y: e.clientY,
        ...placement,
      });
    }

    function handlePointerUp() {
      const {
        drag: current,
        grid: curGrid,
        tray: curTray,
        score: curScore,
        combo: curCombo,
        incomingGarbage: curGarbage,
        opponentScore: curOppScore,
      } = stateRef.current;

      if (!current) return;

      if (!current.valid) {
        setDrag(null);
        return;
      }

      // 1. Place piece and collect placed coordinates for pop animation
      const { newGrid: placedGrid, blocksPlaced } = placePiece(
        curGrid,
        current.piece.shape,
        current.row,
        current.col,
        current.piece.color
      );

      const placedKeys = [];
      for (let r = 0; r < current.piece.shape.length; r++) {
        for (let c = 0; c < current.piece.shape[0].length; c++) {
          if (current.piece.shape[r][c] === 1) {
            placedKeys.push(`${current.row + r}-${current.col + c}`);
          }
        }
      }
      setJustPlaced(placedKeys);
      setTimeout(() => setJustPlaced([]), 220);

      // 2. Check and clear full rows & columns
      const {
        newGrid: clearedGrid,
        clearedCount,
        fullRows,
        fullCols,
      } = clearLines(placedGrid);

      // 3. Calculate combo scoring & sound
      const { pointsAdded, nextCombo, label, sublabel } = calculateMoveScore({
        blocksPlaced,
        clearedCount,
        currentCombo: curCombo,
      });

      const nextScore = curScore + pointsAdded;
      setScore(nextScore);
      setCombo(nextCombo);

      if (isSolo) {
        const best = saveHighScore(nextScore);
        setHighScore(best.highScore);
        if (best.isNewBest) setIsNewBest(true);
      }

      if (clearedCount > 0) {
        playClear(clearedCount, nextCombo);
        setFlashing({ rows: fullRows, cols: fullCols });
        setTimeout(() => setFlashing({ rows: [], cols: [] }), 280);
        if (clearedCount >= 2 || nextCombo >= 2) {
          triggerShake();
        }
        showPopup(label, sublabel, clearedCount >= 2 ? '#38bdf8' : '#facc15');
      } else {
        playPlace();
      }

      // 4. Handle 1v1 Attack counter & incoming garbage
      let finalGrid = clearedGrid;
      let attackToSend = 0;

      if (mode === 'attack') {
        const rawAttack =
          clearedCount >= 2 || nextCombo >= 2
            ? Math.min(5, clearedCount + (nextCombo >= 2 ? 1 : 0))
            : 0;

        if (rawAttack > 0 && curGarbage > 0) {
          const canceled = Math.min(rawAttack, curGarbage);
          attackToSend = rawAttack - canceled;
          const remaining = curGarbage - canceled;
          setIncomingGarbage(0);
          if (remaining > 0) {
            finalGrid = addGarbageBlocks(finalGrid, remaining, rngRef.current);
            playGarbage();
            triggerShake();
          }
        } else if (curGarbage > 0) {
          finalGrid = addGarbageBlocks(finalGrid, curGarbage, rngRef.current);
          setIncomingGarbage(0);
          playGarbage();
          triggerShake();
        } else {
          attackToSend = rawAttack;
        }

        if (attackToSend > 0) {
          playAttack();
          showPopup(
            `ATTACK +${attackToSend}!`,
            sublabel || 'GARBAGE SENT',
            '#f87171'
          );
        }
      }

      setGrid(finalGrid);

      // 5. Update tray using Smart Solvable Spawner when all 3 pieces are used
      const nextTray = curTray.map((p, i) => (i === current.index ? null : p));
      const finalTray = nextTray.every((p) => p === null)
        ? generateTray(rngRef.current, finalGrid)
        : nextTray;
      setTray(finalTray);

      // 6. Check Game Over
      const canContinue = hasAnyValidMove(finalGrid, finalTray);

      // 7. Broadcast multiplayer updates
      if (mode === 'attack') {
        sendEvent({
          type: 'attack_update',
          grid: finalGrid,
          score: nextScore,
          attack: attackToSend,
        });
        if (!canContinue) {
          playGameOver();
          sendEvent({ type: 'player_lost', score: nextScore });
          setMatchResult({ outcome: 'lose', reason: 'No moves left!' });
        }
      } else if (mode === 'rush') {
        sendEvent({ type: 'rush_score', score: nextScore });
        if (!canContinue) {
          playGameOver();
          sendEvent({ type: 'player_lost', score: nextScore });
          setMatchResult({ outcome: 'lose', reason: 'No moves left!' });
        }
      } else if (mode === 'shared') {
        setActiveTurnId(opponent.id);
        setTurnTimeLeft(SHARED_TURN_SECONDS);
        sendEvent({
          type: 'shared_move',
          grid: finalGrid,
          tray: finalTray,
          score: nextScore,
          nextTurnId: opponent.id,
          gameOver: !canContinue,
        });
        if (!canContinue) {
          playGameOver();
          const outcome =
            nextScore > curOppScore
              ? 'win'
              : nextScore < curOppScore
              ? 'lose'
              : 'draw';
          setMatchResult({
            outcome,
            reason: 'No moves left on the shared board!',
          });
        }
      } else if (!canContinue) {
        playGameOver();
        setMatchResult({ outcome: 'solo_over', reason: 'No moves left!' });
      }

      setDrag(null);
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isSolo, mode, opponent.id, sendEvent, showPopup, triggerShake]);

  function resetSolo() {
    const newRng = createRNG(Date.now());
    rngRef.current = newRng;
    const empty = createEmptyGrid();
    setGrid(empty);
    setTray(generateTray(newRng, empty));
    setScore(0);
    setCombo(0);
    setIsNewBest(false);
    setMatchResult(null);
    setDrag(null);
  }

  function handleToggleMute() {
    setMuted(toggleSoundMute());
  }

  const ghost =
    drag && drag.valid
      ? {
          shape: drag.piece.shape,
          color: drag.piece.color,
          row: drag.row,
          col: drag.col,
          valid: true,
        }
      : null;

  const clearPreview = ghost
    ? getClearPreview(grid, ghost.shape, ghost.row, ghost.col)
    : { rows: [], cols: [] };

  // Tug-of-war ratio for Score Rush bar
  const totalRush = score + opponentScore;
  const myBarPercent =
    totalRush === 0 ? 50 : Math.min(88, Math.max(12, (score / totalRush) * 100));

  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 12px 20px',
        position: 'relative',
      }}
    >
      {/* TOP UTILITY ROW */}
      <div
        style={{
          width: 'min(92vw, 376px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <button
          onClick={onExit}
          style={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            color: '#e2e8f0',
            borderRadius: '10px',
            padding: '8px 10px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          <ArrowLeft size={16} /> {isSolo ? 'Lobby' : 'Room'}
        </button>

        <div
          style={{
            fontSize: '12px',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: '#94a3b8',
            textTransform: 'uppercase',
          }}
        >
          {mode === 'solo' && 'SOLO PRACTICE'}
          {mode === 'attack' && '1V1 ATTACK'}
          {mode === 'shared' && 'SHARED BOARD'}
          {mode === 'rush' && 'SCORE RUSH'}
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={handleToggleMute}
            title={muted ? 'Unmute' : 'Mute'}
            style={{
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              color: muted ? '#64748b' : '#38bdf8',
              borderRadius: '10px',
              padding: '8px',
              cursor: 'pointer',
              display: 'flex',
            }}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          {isSolo && (
            <button
              onClick={resetSolo}
              title="Restart"
              style={{
                backgroundColor: '#1e293b',
                border: '1px solid #334155',
                color: '#f8fafc',
                borderRadius: '10px',
                padding: '8px',
                cursor: 'pointer',
                display: 'flex',
              }}
            >
              <RotateCcw size={16} />
            </button>
          )}
        </div>
      </div>

      {/* MODE-SPECIFIC HUD */}
      <div style={{ width: 'min(92vw, 376px)' }}>
        {/* SOLO HUD */}
        {mode === 'solo' && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '12px',
              padding: '10px 14px',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>
                SCORE
              </div>
              <div style={{ fontSize: '26px', fontWeight: 900, color: '#38bdf8' }}>
                {score.toLocaleString()}
              </div>
            </div>

            {combo >= 2 && (
              <div
                style={{
                  backgroundColor: '#f59e0b',
                  color: '#0f172a',
                  fontWeight: 900,
                  fontSize: '12px',
                  padding: '5px 10px',
                  borderRadius: '999px',
                }}
              >
                COMBO ×{combo}
              </div>
            )}

            <div style={{ textAlign: 'right' }}>
              <div
                style={{
                  fontSize: '11px',
                  color: '#facc15',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '4px',
                }}
              >
                <Trophy size={12} /> BEST
              </div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#f8fafc' }}>
                {highScore.toLocaleString()}
              </div>
            </div>
          </div>
        )}

        {/* 1v1 ATTACK HUD */}
        {mode === 'attack' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>
                YOUR SCORE
              </div>
              <div style={{ fontSize: '26px', fontWeight: 900, color: '#38bdf8' }}>
                {score.toLocaleString()}
              </div>

              <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                {combo >= 2 && (
                  <span
                    style={{
                      backgroundColor: '#f59e0b',
                      color: '#0f172a',
                      fontWeight: 900,
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '999px',
                    }}
                  >
                    COMBO ×{combo}
                  </span>
                )}
                {incomingGarbage > 0 && (
                  <span
                    style={{
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      fontWeight: 900,
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <AlertTriangle size={12} /> +{incomingGarbage} INCOMING
                  </span>
                )}
              </div>
            </div>

            <OpponentMini
              grid={opponentGrid}
              name={opponent.name}
              score={opponentScore}
            />
          </div>
        )}

        {/* SCORE RUSH HUD */}
        {mode === 'rush' && (
          <div
            style={{
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '12px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 800 }}>
                  YOU
                </div>
                <div style={{ fontSize: '20px', fontWeight: 900 }}>
                  {score.toLocaleString()}
                </div>
              </div>

              <div
                style={{
                  fontSize: '24px',
                  fontWeight: 900,
                  color: rushTimeLeft <= 15 ? '#f87171' : '#facc15',
                  backgroundColor: '#0f172a',
                  padding: '4px 12px',
                  borderRadius: '10px',
                }}
              >
                {formatTime(rushTimeLeft)}
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '10px', color: '#fb923c', fontWeight: 800 }}>
                  {opponent.name.toUpperCase()}
                </div>
                <div style={{ fontSize: '20px', fontWeight: 900 }}>
                  {opponentScore.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Live Tug-of-War Bar */}
            <div
              style={{
                height: '8px',
                width: '100%',
                backgroundColor: '#fb923c',
                borderRadius: '999px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${myBarPercent}%`,
                  backgroundColor: '#38bdf8',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
          </div>
        )}

        {/* SHARED BOARD HUD */}
        {mode === 'shared' && (
          <div
            style={{
              backgroundColor: '#1e293b',
              border: `2px solid ${isMyTurn ? '#38bdf8' : '#f87171'}`,
              borderRadius: '12px',
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 800 }}>
                YOU
              </div>
              <div style={{ fontSize: '20px', fontWeight: 900 }}>
                {score.toLocaleString()}
              </div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 900,
                  color: isMyTurn ? '#38bdf8' : '#f87171',
                  marginBottom: '2px',
                }}
              >
                {isMyTurn ? 'YOUR TURN' : `${opponent.name.toUpperCase()}'S TURN`}
              </div>
              <div
                style={{
                  fontSize: '22px',
                  fontWeight: 900,
                  color: turnTimeLeft <= 3 ? '#f87171' : '#f8fafc',
                }}
              >
                0:{String(turnTimeLeft).padStart(2, '0')}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '10px', color: '#f87171', fontWeight: 800 }}>
                {opponent.name.toUpperCase()}
              </div>
              <div style={{ fontSize: '20px', fontWeight: 900 }}>
                {opponentScore.toLocaleString()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MAIN 8x8 BOARD */}
      <Board
        grid={grid}
        boardRef={boardRef}
        ghost={ghost}
        clearPreview={clearPreview}
        flashing={flashing}
        justPlaced={justPlaced}
        shaking={shaking}
        popup={popup}
      />

      {/* 3-PIECE TRAY */}
      <PieceTray
        tray={tray}
        draggingIndex={drag ? drag.index : null}
        disabled={Boolean(matchResult) || !isMyTurn}
        onPickPiece={handlePickPiece}
      />

      {/* FLOATING DRAGGED PIECE */}
      {drag && (
        <div
          style={{
            position: 'fixed',
            left: drag.x,
            top: drag.y - drag.liftY,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 1000,
            display: 'grid',
            gridTemplateColumns: `repeat(${drag.piece.shape[0].length}, ${drag.cellSize - 4}px)`,
            gridTemplateRows: `repeat(${drag.piece.shape.length}, ${drag.cellSize - 4}px)`,
            gap: '4px',
            filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.6))',
          }}
        >
          {drag.piece.shape.flatMap((row, r) =>
            row.map((val, c) => (
              <div
                key={`${r}-${c}`}
                style={{
                  borderRadius: '6px',
                  backgroundColor: val ? drag.piece.color : 'transparent',
                  boxShadow: val
                    ? 'inset 0 3px 0 rgba(255,255,255,0.4), inset 0 -3px 0 rgba(0,0,0,0.3)'
                    : 'none',
                }}
              />
            ))
          )}
        </div>
      )}

      {/* MATCH OVER / GAME OVER OVERLAY */}
      {matchResult && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.88)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px',
            padding: '20px',
            textAlign: 'center',
            zIndex: 1100,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: '34px',
              fontWeight: 900,
              color:
                matchResult.outcome === 'win'
                  ? '#4ade80'
                  : matchResult.outcome === 'draw'
                  ? '#facc15'
                  : '#f87171',
            }}
          >
            {matchResult.outcome === 'win' && 'VICTORY!'}
            {matchResult.outcome === 'lose' && 'DEFEAT'}
            {matchResult.outcome === 'draw' && 'DRAW!'}
            {matchResult.outcome === 'solo_over' && 'NO MOVES LEFT'}
          </h2>

          <div style={{ color: '#94a3b8', fontSize: '14px' }}>
            {matchResult.reason}
          </div>

          <div style={{ fontSize: '20px', color: '#f8fafc' }}>
            Your Score: <strong>{score.toLocaleString()}</strong>
          </div>

          {!isSolo && (
            <div style={{ fontSize: '16px', color: '#cbd5e1' }}>
              {opponent.name}: <strong>{opponentScore.toLocaleString()}</strong>
            </div>
          )}

          {isSolo && isNewBest && (
            <div
              style={{
                backgroundColor: '#facc15',
                color: '#0f172a',
                fontWeight: 900,
                fontSize: '13px',
                padding: '4px 12px',
                borderRadius: '999px',
              }}
            >
              NEW HIGH SCORE!
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            {isSolo && (
              <button
                onClick={resetSolo}
                style={{
                  backgroundColor: '#38bdf8',
                  color: '#0f172a',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '12px 24px',
                  fontSize: '15px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Play Again
              </button>
            )}
            <button
              onClick={onExit}
              style={{
                backgroundColor: isSolo ? '#334155' : '#38bdf8',
                color: isSolo ? '#f8fafc' : '#0f172a',
                border: 'none',
                borderRadius: '12px',
                padding: '12px 24px',
                fontSize: '15px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isSolo ? 'Back to Lobby' : 'Back to Room'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}