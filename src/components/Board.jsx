import { GRID_SIZE } from '../engine/gridLogic';

export default function Board({
  grid,
  boardRef,
  ghost = null,
  clearPreview = { rows: [], cols: [] },
  flashing = { rows: [], cols: [] },
  justPlaced = [],
  shaking = false,
  popup = null,
}) {
  const ghostCells = new Set();
  if (ghost && ghost.valid) {
    for (let r = 0; r < ghost.shape.length; r++) {
      for (let c = 0; c < ghost.shape[0].length; c++) {
        if (ghost.shape[r][c] === 1) {
          ghostCells.add(`${ghost.row + r}-${ghost.col + c}`);
        }
      }
    }
  }

  const placedSet = new Set(justPlaced);

  return (
    <div style={{ position: 'relative' }}>
      <div
        ref={boardRef}
        className={shaking ? 'board-shake' : ''}
        style={{
          width: 'min(92vw, 376px)',
          aspectRatio: '1 / 1',
          backgroundColor: '#1e293b',
          border: '2px solid #334155',
          borderRadius: '14px',
          padding: '6px',
          display: 'grid',
          gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
          gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
          gap: '4px',
          boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
        }}
      >
        {grid.map((row, r) =>
          row.map((cellColor, c) => {
            const key = `${r}-${c}`;
            const isGhost = ghostCells.has(key);
            const willClear =
              clearPreview.rows.includes(r) || clearPreview.cols.includes(c);
            const isFlashing =
              flashing.rows.includes(r) || flashing.cols.includes(c);
            const isNew = placedSet.has(key);

            let bg = '#0f172a';
            let boxShadow = 'inset 0 2px 4px rgba(0, 0, 0, 0.5)';
            let opacity = 1;

            if (cellColor) {
              bg = cellColor;
              boxShadow =
                'inset 0 3px 0 rgba(255,255,255,0.35), inset 0 -3px 0 rgba(0,0,0,0.28)';
            } else if (isGhost) {
              bg = ghost.color;
              opacity = 0.45;
              boxShadow = 'none';
            }

            if (willClear) {
              boxShadow =
                '0 0 12px rgba(255,255,255,0.9), inset 0 0 8px rgba(255,255,255,0.65)';
            }

            const classes = [
              isFlashing ? 'cell-flashing' : '',
              isNew && cellColor ? 'cell-pop' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={key}
                className={classes}
                style={{
                  borderRadius: '6px',
                  backgroundColor: bg,
                  opacity,
                  boxShadow,
                  transition: 'background-color 0.08s ease, transform 0.1s ease',
                }}
              />
            );
          })
        )}
      </div>

      {/* Floating Combo / Score Popup */}
      {popup && (
        <div
          key={popup.id}
          className="score-popup"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            pointerEvents: 'none',
            zIndex: 50,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            textShadow: '0 4px 16px rgba(0, 0, 0, 0.85)',
          }}
        >
          <div
            style={{
              fontSize: '30px',
              fontWeight: 900,
              color: popup.color || '#facc15',
              letterSpacing: '0.03em',
            }}
          >
            {popup.label}
          </div>
          {popup.sublabel && (
            <div
              style={{
                fontSize: '14px',
                fontWeight: 800,
                color: '#ffffff',
                backgroundColor: 'rgba(15, 23, 42, 0.78)',
                padding: '3px 10px',
                borderRadius: '999px',
                marginTop: '2px',
              }}
            >
              {popup.sublabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
}