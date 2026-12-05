import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import UnoCard3D from './UnoCard3D';

const COLOR_HEX = {
  red: '#e11d48',
  blue: '#2563eb',
  green: '#16a34a',
  yellow: '#eab308',
  wild: '#a855f7',
};

export default function Table3D({
  topCard,
  currentColor,
  direction = 1,
  drawCount = 0,
  canDraw = false,
  onDraw,
}) {
  const ringRef = useRef();
  const activeHex = COLOR_HEX[currentColor] || '#a855f7';

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.6 * direction;
    }
  });

  return (
    <group>
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#0b1120" roughness={0.9} />
      </mesh>

      {/* Table pedestal */}
      <mesh position={[0, -0.85, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.9, 1.5, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Table outer wooden rim */}
      <mesh position={[0, -0.08, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[4.45, 4.55, 0.22, 48]} />
        <meshStandardMaterial color="#451a03" roughness={0.45} metalness={0.15} />
      </mesh>

      {/* Table felt surface */}
      <mesh position={[0, 0.035, 0]} receiveShadow>
        <cylinderGeometry args={[4.15, 4.15, 0.04, 48]} />
        <meshStandardMaterial color="#064e3b" roughness={0.85} />
      </mesh>

      {/* Inner decorative ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[1.6, 1.68, 48]} />
        <meshStandardMaterial color="#047857" roughness={0.6} />
      </mesh>

      {/* Active color & direction glowing ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0.6, 0.065, 0]}>
        <ringGeometry args={[0.72, 0.84, 32, 1, 0, Math.PI * 1.65]} />
        <meshStandardMaterial
          color={activeHex}
          emissive={activeHex}
          emissiveIntensity={0.85}
          roughness={0.2}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Draw Pile */}
      <group position={[-0.75, 0.08, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <UnoCard3D
            key={i}
            faceUp={false}
            position={[0, i * 0.02, 0]}
            rotation={[-Math.PI / 2, 0, (i - 1.5) * 0.03]}
            playable={canDraw && i === 3}
            onClick={canDraw && i === 3 ? onDraw : undefined}
          />
        ))}
        {/* Subtle label or indicator */}
        {drawCount > 0 && (
          <mesh position={[0, 0.01, 0.72]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.7, 0.18]} />
            <meshBasicMaterial color="#0f172a" transparent opacity={0.75} />
          </mesh>
        )}
      </group>

      {/* Discard Pile */}
      <group position={[0.6, 0.08, 0]}>
        {/* Base shadow card */}
        <UnoCard3D
          faceUp={false}
          position={[0, 0, 0]}
          rotation={[-Math.PI / 2, 0, 0.12]}
        />
        {topCard && (
          <UnoCard3D
            card={topCard}
            faceUp={true}
            position={[0, 0.03, 0]}
            rotation={[-Math.PI / 2, 0, -0.06]}
          />
        )}
      </group>
    </group>
  );
}
