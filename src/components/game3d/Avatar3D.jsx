import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AVATAR_OPTIONS, DEFAULT_AVATAR_3D } from '../../constants/avatar3d';

function findHex(list, id, fallback) {
  return list.find((x) => x.id === id)?.hex || fallback;
}

export default function Avatar3D({
  config,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  isTurn = false,
  spin = false,
}) {
  const cfg = useMemo(() => ({ ...DEFAULT_AVATAR_3D, ...(config || {}) }), [config]);
  const groupRef = useRef();

  const skinHex = findHex(AVATAR_OPTIONS.skinColor, cfg.skinColor, '#f1c27d');
  const hairHex = findHex(AVATAR_OPTIONS.hairColor, cfg.hairColor, '#18181b');
  const outfitHex = findHex(AVATAR_OPTIONS.outfitColor, cfg.outfitColor, '#2563eb');

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (spin) {
      groupRef.current.rotation.y += delta * 0.6;
    } else if (isTurn) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 4) * 0.04;
    } else {
      groupRef.current.position.y = position[1];
    }
  });

  const headScale = useMemo(() => {
    switch (cfg.faceShape) {
      case 'round': return [1.06, 0.98, 1.04];
      case 'square': return [1.05, 1.0, 0.95];
      case 'heart': return [1.0, 1.05, 0.95];
      case 'diamond': return [0.95, 1.08, 0.98];
      default: return [0.98, 1.04, 1.0];
    }
  }, [cfg.faceShape]);

  const eyeScaleY = cfg.eyes === 'happy' ? 0.55 : cfg.eyes === 'cool' ? 0.65 : cfg.eyes === 'wide' ? 1.35 : 1.0;

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      {/* Torso / Outfit */}
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[cfg.gender === 'female' ? 0.28 : 0.34, 0.38, 0.72, 16]} />
        <meshStandardMaterial color={outfitHex} roughness={0.65} />
      </mesh>
      {/* Collar / Hoodie detail */}
      {(cfg.outfit === 'hoodie' || cfg.outfit === 'suit' || cfg.outfit === 'jacket') && (
        <mesh position={[0, 0.68, 0.05]} castShadow>
          <torusGeometry args={[0.22, 0.06, 8, 16]} />
          <meshStandardMaterial color={cfg.outfit === 'suit' ? '#ffffff' : outfitHex} roughness={0.6} />
        </mesh>
      )}

      {/* Neck */}
      <mesh position={[0, 0.76, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.16, 12]} />
        <meshStandardMaterial color={skinHex} roughness={0.6} />
      </mesh>

      {/* Head */}
      <group position={[0, 1.04, 0]} scale={headScale}>
        <mesh castShadow>
          <sphereGeometry args={[0.3, 24, 24]} />
          <meshStandardMaterial color={skinHex} roughness={0.55} />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.1, 0.04, 0.26]} scale={[1, eyeScaleY, 1]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.2} />
        </mesh>
        <mesh position={[0.1, 0.04, 0.26]} scale={[1, cfg.eyes === 'wink' ? 0.25 : eyeScaleY, 1]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.2} />
        </mesh>

        {/* Glasses */}
        {cfg.glasses !== 'none' && (
          <group position={[0, 0.04, 0.29]}>
            <mesh position={[-0.1, 0, 0]}>
              <torusGeometry args={[0.065, 0.012, 8, 16]} />
              <meshStandardMaterial color={cfg.glasses === 'cyber' ? '#38bdf8' : '#1e293b'} metalness={0.6} roughness={0.2} />
            </mesh>
            <mesh position={[0.1, 0, 0]}>
              <torusGeometry args={[0.065, 0.012, 8, 16]} />
              <meshStandardMaterial color={cfg.glasses === 'cyber' ? '#38bdf8' : '#1e293b'} metalness={0.6} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.08, 0.015, 0.015]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          </group>
        )}

        {/* Mustache */}
        {cfg.mustache !== 'none' && (
          <mesh position={[0, -0.07, 0.28]}>
            <boxGeometry args={[cfg.mustache === 'handlebar' ? 0.22 : 0.16, 0.035, 0.04]} />
            <meshStandardMaterial color={hairHex} roughness={0.7} />
          </mesh>
        )}

        {/* Beard */}
        {cfg.beard !== 'none' && (
          <mesh position={[0, -0.17, 0.2]}>
            <sphereGeometry args={[cfg.beard === 'full' ? 0.22 : 0.16, 16, 12, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6]} />
            <meshStandardMaterial color={hairHex} roughness={0.8} />
          </mesh>
        )}

        {/* Hair */}
        {cfg.hairStyle !== 'bald' && (
          <group>
            <mesh position={[0, 0.1, -0.02]} castShadow>
              <sphereGeometry args={[0.315, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color={hairHex} roughness={0.75} />
            </mesh>
            {cfg.hairStyle === 'spiky' && (
              <mesh position={[0, 0.34, 0]} castShadow>
                <coneGeometry args={[0.18, 0.22, 8]} />
                <meshStandardMaterial color={hairHex} roughness={0.75} />
              </mesh>
            )}
            {cfg.hairStyle === 'mohawk' && (
              <mesh position={[0, 0.32, 0]} castShadow>
                <boxGeometry args={[0.08, 0.22, 0.36]} />
                <meshStandardMaterial color={hairHex} roughness={0.75} />
              </mesh>
            )}
            {(cfg.hairStyle === 'long' || cfg.hairStyle === 'bob') && (
              <mesh position={[0, -0.06, -0.12]} castShadow>
                <boxGeometry args={[0.56, cfg.hairStyle === 'long' ? 0.46 : 0.28, 0.3]} />
                <meshStandardMaterial color={hairHex} roughness={0.75} />
              </mesh>
            )}
            {cfg.hairStyle === 'ponytail' && (
              <mesh position={[0, 0.05, -0.34]} rotation={[0.4, 0, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.05, 0.35, 10]} />
                <meshStandardMaterial color={hairHex} roughness={0.75} />
              </mesh>
            )}
          </group>
        )}
      </group>
    </group>
  );
}
