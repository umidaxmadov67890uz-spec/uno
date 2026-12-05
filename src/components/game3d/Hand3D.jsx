import { useMemo } from 'react';
import UnoCard3D from './UnoCard3D';

/**
 * 3D Curved Hand of cards for the local player.
 * Supports:
 * - Playable highlight
 * - Selected state
 * - Manual reorder mode (click-swap or left/right shift)
 */
export default function Hand3D({
  cards = [],
  playableFn,
  selectedId,
  sortMode = 'color',
  manualMoveId,
  onCardClick,
  isMobile = false,
}) {
  const layout = useMemo(() => {
    const n = cards.length;
    if (n === 0) return [];
    const maxArc = isMobile ? 0.72 : 0.92;
    const stepAngle = Math.min(0.14, maxArc / Math.max(1, n - 1));
    const radius = isMobile ? 3.2 : 3.6;

    return cards.map((c, i) => {
      const offset = i - (n - 1) / 2;
      const angle = offset * stepAngle;
      const x = Math.sin(angle) * radius;
      const z = 3.85 - (Math.cos(angle) * radius - radius) * 0.65;
      const y = 0.65 + (n - Math.abs(offset)) * 0.004;
      return {
        card: c,
        position: [x, y, z],
        rotation: [-0.52, -angle * 0.7, -angle * 0.25],
      };
    });
  }, [cards, isMobile]);

  return (
    <group>
      {layout.map(({ card, position, rotation }) => {
        const isPlayable = playableFn ? playableFn(card) : false;
        const isSelected = selectedId === card.id || manualMoveId === card.id;
        return (
          <UnoCard3D
            key={card.id}
            card={card}
            faceUp={true}
            position={position}
            rotation={rotation}
            scale={isMobile ? 0.88 : 0.95}
            playable={sortMode === 'manual' ? true : isPlayable}
            selected={isSelected}
            onClick={() => onCardClick?.(card)}
          />
        );
      })}
    </group>
  );
}
