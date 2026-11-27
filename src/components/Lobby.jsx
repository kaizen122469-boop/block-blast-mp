import { useState } from 'react';
import { Copy, Check, Swords, Users, Timer, Play, LogOut } from 'lucide-react';

const MODES = [
  {
    id: 'attack',
    title: '1v1 Attack',
    desc: 'Combos drop gray garbage blocks on your rival',
    icon: Swords,
    color: '#f87171',
  },
  {
    id: 'shared',
    title: 'Shared Board',
    desc: '10s turns on one shared 8×8 grid & tray',
    icon: Users,
    color: '#c084fc',
  },
  {
    id: 'rush',
    title: 'Score Rush',
    desc: '2-minute sprint with identical block order',
    icon: Timer,
    color: '#38bdf8',
  },
];

export default function Lobby({ room, onStartMatch, onPlaySolo }) {
  const [name, setName] = useState('Player');
  const [selectedMode, setSelectedMode] = useState('attack');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  function copyCode() {
    if (!room.roomCode) return;
    navigator.clipboard?.writeText(room.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  // WAITING ROOM SCREEN (once inside a room)
  if (room.roomCode && room.status !== 'idle') {
    const modeInfo = MODES.find((m) => m.id === room.roomMode) || MODES[0];
    const readyToStart = room.players.length >= 2;

    return (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          gap: '18px',
        }}
      >
        <div
          style={{
            width: 'min(92vw, 380px)',
            backgroundColor: '#1e293b',
            border: '2px solid #334155',
            borderRadius: '18px',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: modeInfo.color,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              {modeInfo.title}
            </span>
            <button
              onClick={room.leaveRoom}
              style={{
                background: 'none',
                border: '1px solid #475569',
                color: '#cbd5e1',
                borderRadius: '8px',
                padding: '6px 10px',
                fontSize: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <LogOut size={14} /> Leave
            </button>
          </div>

          <div
            style={{
              backgroundColor: '#0f172a',
              borderRadius: '12px',
              padding: '14px',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>
              ROOM CODE (SHARE WITH FRIEND)
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
              }}
            >
              <span
                style={{
                  fontSize: '34px',
                  fontWeight: 900,
                  letterSpacing: '0.18em',
                  color: '#38bdf8',
                }}
              >
                {room.roomCode}
              </span>
              <button
                onClick={copyCode}
                style={{
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
                  color: '#f8fafc',
                  borderRadius: '8px',
                  padding: '8px',
                  cursor: 'pointer',
                }}
              >
                {copied ? <Check size={18} color="#4ade80" /> : <Copy size={18} />}
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '8px' }}>
              PLAYERS ({room.players.length}/2)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {room.players.map((p) => (
                <div
                  key={p.id}
                  style={{
                    backgroundColor: '#0f172a',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontWeight: 700 }}>
                    {p.name} {p.id === room.playerId ? '(You)' : ''}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: p.isHost ? '#facc15' : '#4ade80',
                    }}
                  >
                    {p.isHost ? 'HOST' : 'READY'}
                  </span>
                </div>
              ))}
              {room.players.length < 2 && (
                <div
                  style={{
                    border: '1px dashed #475569',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    color: '#64748b',
                    fontSize: '13px',
                    textAlign: 'center',
                  }}
                >
                  Waiting for opponent to join...
                </div>
              )}
            </div>
          </div>

          {room.isHost ? (
            <button
              disabled={!readyToStart}
              onClick={onStartMatch}
              style={{
                backgroundColor: readyToStart ? '#4ade80' : '#334155',
                color: readyToStart ? '#0f172a' : '#94a3b8',
                border: 'none',
                borderRadius: '12px',
                padding: '14px',
                fontSize: '16px',
                fontWeight: 800,
                cursor: readyToStart ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Play size={18} />
              {readyToStart ? 'Start Match' : 'Waiting for 2nd Player'}
            </button>
          ) : (
            <div style={{ textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>
              Waiting for host to start the match...
            </div>
          )}
        </div>
      </div>
    );
  }

  // MAIN LOBBY SCREEN
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          width: 'min(92vw, 380px)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '4px' }}>
          <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 900, color: '#38bdf8' }}>
            BLOCK BLAST MP
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94a3b8' }}>
            Choose a mode & play live with friends
          </p>
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={14}
          placeholder="Your nickname"
          style={{
            width: '100%',
            backgroundColor: '#1e293b',
            border: '2px solid #334155',
            borderRadius: '12px',
            padding: '12px 14px',
            color: '#f8fafc',
            fontSize: '15px',
            fontWeight: 600,
            outline: 'none',
          }}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedMode(m.id)}
                style={{
                  backgroundColor: active ? '#1e293b' : '#0f172a',
                  border: `2px solid ${active ? m.color : '#334155'}`,
                  borderRadius: '12px',
                  padding: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: '#f8fafc',
                }}
              >
                <div
                  style={{
                    backgroundColor: `${m.color}22`,
                    color: m.color,
                    borderRadius: '10px',
                    padding: '10px',
                    display: 'flex',
                  }}
                >
                  <Icon size={20} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '15px' }}>{m.title}</div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>{m.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => room.createRoom(name, selectedMode)}
          style={{
            backgroundColor: '#38bdf8',
            color: '#0f172a',
            border: 'none',
            borderRadius: '12px',
            padding: '14px',
            fontSize: '16px',
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          Create Room
        </button>

        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={4}
            placeholder="4-LETTER CODE"
            style={{
              flex: 1,
              backgroundColor: '#1e293b',
              border: '2px solid #334155',
              borderRadius: '12px',
              padding: '12px',
              color: '#f8fafc',
              fontSize: '15px',
              fontWeight: 800,
              letterSpacing: '0.12em',
              textAlign: 'center',
              outline: 'none',
            }}
          />
          <button
            onClick={() => room.joinRoom(name, joinCode)}
            style={{
              backgroundColor: '#334155',
              color: '#f8fafc',
              border: 'none',
              borderRadius: '12px',
              padding: '0 20px',
              fontSize: '15px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Join
          </button>
        </div>

        <button
          onClick={onPlaySolo}
          style={{
            background: 'none',
            border: '1px solid #334155',
            color: '#94a3b8',
            borderRadius: '12px',
            padding: '10px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Play Solo Practice
        </button>

        {room.error && (
          <div
            style={{
              color: '#f87171',
              fontSize: '13px',
              textAlign: 'center',
              fontWeight: 600,
            }}
          >
            {room.error}
          </div>
        )}
      </div>
    </div>
  );
}