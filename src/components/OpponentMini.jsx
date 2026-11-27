import { GRID_SIZE } from '../engine/gridLogic';

export default function OpponentMini({ grid, name, score }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        backgroundColor: '#1e293b',
        border: '1px solid #334155',
        borderRadius: '10px',
        padding: '6px',
      }}
    >
      <div
        style={{
          fontSize: '10px',
          fontWeight: 800,
          color: '#f87171',
          maxWidth: '72px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {name || 'RIVAL'}
      </div>

      <div
        style={{
          width: '68px',
          height: '68px',
          backgroundColor: '#0f172a',
          borderRadius: '6px',
          padding: '2px',
          display: 'grid',
          gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`, gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
          gap: '1px',
        }}
      >
        {grid.flatMap((row, r) =>
          row.map((cellColor, c) => (
            <div
              key={`${r}-${c}`}
              style={{
                borderRadius: '1.5px',
                backgroundColor: cellColor || '#1e293b',
              }}
            />
          ))
        )}
      </div>

      <div style={{ fontSize: '11px', fontWeight: 800, color: '#cbd5e1' }}>
        {score.toLocaleString()}
      </div>
    </div>
  );
}