import { useCallback, useRef, useState } from 'react';
import Lobby from './components/Lobby';
import GameScreen from './components/GameScreen';
import { useRoom } from './multiplayer/useRoom';

export default function App() {
  const [match, setMatch] = useState(null);
  const gameEventHandlerRef = useRef(null);

  const registerEventHandler = useCallback((fn) => {
    gameEventHandlerRef.current = fn;
  }, []);

  const handleRoomEvent = useCallback((payload) => {
    if (payload.type === 'match_start') {
      setMatch({
        mode: payload.mode,
        seed: payload.seed,
        players: payload.players,
      });
      return;
    }

    if (gameEventHandlerRef.current) {
      gameEventHandlerRef.current(payload);
    }
  }, []);

  const room = useRoom(handleRoomEvent);

  async function handleStartMatch() {
    const payload = {
      type: 'match_start',
      mode: room.roomMode,
      seed: Math.floor(Math.random() * 1e9),
      players: room.players,
    };
    await room.sendEvent(payload);
    setMatch({
      mode: payload.mode,
      seed: payload.seed,
      players: payload.players,
    });
  }

  if (match) {
    return (
      <GameScreen
        key={`${match.mode}-${match.seed}`}
        match={match}
        playerId={room.playerId}
        sendEvent={room.sendEvent}
        registerEventHandler={registerEventHandler}
        onExit={() => setMatch(null)}
      />
    );
  }

  return (
    <Lobby
      room={room}
      onStartMatch={handleStartMatch}
      onPlaySolo={() =>
        setMatch({
          mode: 'solo',
          seed: Date.now(),
          players: [{ id: room.playerId, name: 'Solo', isHost: true }],
        })
      }
    />
  );
}