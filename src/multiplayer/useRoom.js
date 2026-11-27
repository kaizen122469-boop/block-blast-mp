import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function useRoom(onGameEvent) {
  const playerId = useRef(
    'p-' + Math.random().toString(36).slice(2, 9)
  ).current;

  const channelRef = useRef(null);
  const onGameEventRef = useRef(onGameEvent);

  useEffect(() => {
    onGameEventRef.current = onGameEvent;
  }, [onGameEvent]);

  const [roomCode, setRoomCode] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [players, setPlayers] = useState([]);
  const [isHost, setIsHost] = useState(false);
  const [roomMode, setRoomMode] = useState('attack');

  const leaveRoom = useCallback(() => {
    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    setRoomCode(null);
    setStatus('idle');
    setError('');
    setPlayers([]);
    setIsHost(false);
  }, []);

  useEffect(() => {
    return () => {
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, []);

  const connectToChannel = useCallback(
    (code, playerName, hostFlag, selectedMode) => {
      if (!isSupabaseConfigured || !supabase) {
        setError('Missing VITE_SUPABASE_URL or VITE_SUPABASE_KEY in .env');
        setStatus('error');
        return;
      }

      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }

      const cleanCode = code.trim().toUpperCase();
      setRoomCode(cleanCode);
      setIsHost(hostFlag);
      if (hostFlag) setRoomMode(selectedMode);
      setStatus('connecting');
      setError('');

      const channel = supabase.channel(`room:${cleanCode}`, {
        config: {
          broadcast: { self: false },
          presence: { key: playerId },
        },
      });

      channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const list = [];
        Object.values(state).forEach((entries) => {
          if (entries && entries.length > 0) {
            list.push(entries[0]);
          }
        });

        list.sort((a, b) => Number(b.isHost) - Number(a.isHost));
        setPlayers(list);

        const hostPlayer = list.find((p) => p.isHost);
        if (hostPlayer && hostPlayer.mode) {
          setRoomMode(hostPlayer.mode);
        }
      });

      channel.on('broadcast', { event: 'game_event' }, ({ payload }) => {
        if (onGameEventRef.current) {
          onGameEventRef.current(payload);
        }
      });

      channel.subscribe(async (subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          await channel.track({
            id: playerId,
            name: playerName.trim() || 'Player',
            isHost: hostFlag,
            mode: hostFlag ? selectedMode : null,
          });
          setStatus('waiting');
        } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
          setError('Could not connect to room. Check your internet or .env keys.');
          setStatus('error');
        }
      });

      channelRef.current = channel;
    },
    [playerId]
  );

  const createRoom = useCallback(
    (playerName, selectedMode) => {
      const code = makeRoomCode();
      connectToChannel(code, playerName, true, selectedMode);
    },
    [connectToChannel]
  );

  const joinRoom = useCallback(
    (playerName, code) => {
      if (!code || code.trim().length < 4) {
        setError('Enter a 4-character room code.');
        return;
      }
      connectToChannel(code, playerName, false, 'attack');
    },
    [connectToChannel]
  );

  const sendEvent = useCallback(
    async (payload) => {
      if (!channelRef.current) return;
      await channelRef.current.send({
        type: 'broadcast',
        event: 'game_event',
        payload: { ...payload, senderId: playerId },
      });
    },
    [playerId]
  );

  return {
    playerId,
    roomCode,
    status,
    error,
    players,
    isHost,
    roomMode,
    createRoom,
    joinRoom,
    leaveRoom,
    sendEvent,
  };
}