import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getCardBackTexture, getCardFrontTexture } from './cardTexture';

export const CARD_W = 0.72;
export const CARD_H = 1.08;
export const CARD_D = 0.018;

export default function UnoCard3D({
  card,
  faceUp = true,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  playable = false,
  selected = false,
  onClick,
  onPointerDown,
}) {
  const meshRef = useRef();
  const [hovered, setHovered] = useState(false);

  const frontTex = useMemo(() => (faceUp && card ? getCardFrontTexture(card) : null), [faceUp, card]);
  const backTex = useMemo(() => getCardBackTexture(), []);

  const targetPos = useMemo(() => new THREE.Vector3(...position), [position]);
  const targetRot = useMemo(() => new THREE.Euler(...rotation), [rotation]);

  useFrame((_, delta) => {
    const m = meshRef.current;
    if (!m) return;
    const lift = selected ? 0.28 : hovered && playable ? 0.14 : 0;
    const goal = new THREE.Vector3(targetPos.x, targetPos.y + lift, targetPos.z);
    m.position.lerp(goal, Math.min(1, delta * 14));
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, targetRot.x, Math.min(1, delta * 14));
    m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, targetRot.y, Math.min(1, delta * 14));
    m.rotation.z = THREE.MathUtils.lerp(m.rotation.z, targetRot.z, Math.min(1, delta * 14));
  });

  const sideMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: playable ? '#fde047' : '#e2e8f0', roughness: 0.4 }),
    [playable]
  );

  return (
    <mesh
      ref={meshRef}
      position={position}
      rotation={rotation}
      scale={scale}
      castShadow
      receiveShadow
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick(e);
      }}
      onPointerDown={(e) => {
        if (!onPointerDown) return;
        e.stopPropagation();
        onPointerDown(e);
      }}
      onPointerOver={(e) => {
        if (!playable && !onClick) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <boxGeometry args={[CARD_W, CARD_H, CARD_D]} />
      <meshStandardMaterial attach="material-0" map={null} color={sideMat.color} roughness={0.4} />
      <meshStandardMaterial attach="material-1" map={null} color={sideMat.color} roughness={0.4} />
      <meshStandardMaterial attach="material-2" map={null} color={sideMat.color} roughness={0.4} />
      <meshStandardMaterial attach="material-3" map={null} color={sideMat.color} roughness={0.4} />
      <meshStandardMaterial
        attach="material-4"
        map={faceUp && frontTex ? frontTex : backTex}
        roughness={0.35}
        metalness={0.05}
        emissive={playable ? '#fef08a' : '#000000'}
        emissiveIntensity={playable ? (hovered || selected ? 0.25 : 0.08) : 0}
      />
      <meshStandardMaterial attach="material-5" map={backTex} roughness={0.35} metalness={0.05} />
    </mesh>
  );
}
