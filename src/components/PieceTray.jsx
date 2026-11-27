export default function PieceTray({
  tray,
  draggingIndex,
  disabled = false,
  onPickPiece,
}) {
  return (
    <div
      style={{
        width: 'min(92vw, 376px)',
        height: '112px',
        backgroundColor: '#1e293b',
        border: '2px solid #334155',
        borderRadius: '14px',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        alignItems: 'center',
        justifyItems: 'center',
        padding: '8px',
        opacity: disabled ? 0.45 : 1,
        transition: 'opacity 0.2s ease',
      }}
    >
      {tray.map((piece, index) => {
        const isHidden = !piece || draggingIndex === index;

        return (
          <div
            key={piece ? piece.id : `empty-${index}`}
            onPointerDown={(e) => {
              if (disabled || !piece) return;
              e.preventDefault();
              onPickPiece(piece, index, e);
            }}
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: disabled || !piece ? 'default' : 'grab',
              touchAction: 'none',
            }}
          >
            {!isHidden && (
              <div
                className="tray-piece-enter"
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${piece.shape[0].length}, 18px)`,
                  gridTemplateRows: `repeat(${piece.shape.length}, 18px)`,
                  gap: '3px',
                  pointerEvents: 'none',
                }}
              >
                {piece.shape.flatMap((row, r) =>
                  row.map((val, c) => (
                    <div
                      key={`${r}-${c}`}
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '4px',
                        backgroundColor: val ? piece.color : 'transparent',
                        boxShadow: val
                          ? 'inset 0 2px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(0,0,0,0.28)'
                          : 'none',
                      }}
                    />
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}