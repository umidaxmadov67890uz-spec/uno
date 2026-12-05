import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import UnoCard3D from './UnoCard3D';

/**
 * Animates a stylized 3D hand + card for play & draw actions:
 * - type === 'play': hand reaches from player's hand -> picks card -> moves to discard [0.6, 0.25, 0] -> returns
 * - type === 'draw': hand reaches to draw pile [-0.75, 0.25, 0] -> picks card -> brings to player's hand -> returns
 */
export default function CardHandAnimation({ anim, onComplete }) {
  const groupRef = useRef();
  const handRef = useRef();
  const progress = useRef(0);

  useFrame((_, delta) => {
    if (!anim || !groupRef.current) return;
    progress.current += delta * 2.1; // ~0.48s total
    const t = Math.min(1, progress.current);

    const start = new THREE.Vector3(...anim.from);
    const end = new THREE.Vector3(...anim.to);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 0.85; // natural arc

    // Quadratic Bezier
    const p = new THREE.Vector3();
    const u = 1 - t;
    p.x = u * u * start.x + 2 * u * t * mid.x + t * t * end.x;
    p.y = u * u * start.y + 2 * u * t * mid.y + t * t * end.y;
    p.z = u * u * start.z + 2 * u * t * mid.z + t * t * end.z;

    groupRef.current.position.copy(p);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(-0.4, -Math.PI / 2, t);

    if (handRef.current) {
      // Hand gently lifts away at the end
      handRef.current.position.y = t > 0.8 ? (t - 0.8) * 2.5 : 0.12;
    }

    if (t >= 1) {
      progress.current = 0;
      onComplete?.();
    }
  });

  if (!anim) return null;

  return (
    <group ref={groupRef} position={anim.from}>
      <UnoCard3D card={anim.card} faceUp={anim.faceUp !== false} />
      {/* Stylized 3D Hand holding the card */}
      <group ref={handRef} position={[0, 0.12, 0.15]}>
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.1, 0.36]} />
          <meshStandardMaterial color={anim.skinColor || '#f1c27d'} roughness={0.6} />
        </mesh>
        {/* Thumb */}
        <mesh position={[-0.18, -0.02, 0.05]} rotation={[0, 0, 0.4]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.2]} />
          <meshStandardMaterial color={anim.skinColor || '#f1c27d'} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}
