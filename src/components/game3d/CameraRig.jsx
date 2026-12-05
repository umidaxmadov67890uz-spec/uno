import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * 3D CameraRig:
 * - Supports manual swipe/drag (left/right = yaw, up/down = pitch & distance)
 * - Supports Auto Camera (ON/OFF): smoothly looks toward active player or own hand
 * - Never fights manual user input: pauses auto-tracking briefly when user drags
 */
export default function CameraRig({
  autoCamera = true,
  sensitivity = 1.0,
  targetAngle = 0, // radians around table for active player
  isMyTurn = true,
  isMobile = false,
}) {
  const { camera, gl } = useThree();
  const yaw = useRef(0);
  const pitch = useRef(isMobile ? 0.68 : 0.58);
  const dist = useRef(isMobile ? 7.6 : 6.4);
  const dragging = useRef(false);
  const lastManualTime = useRef(0);
  const lastPtr = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e) => {
      // Only orbit if not clicking a card (cards stopPropagation)
      dragging.current = true;
      lastManualTime.current = performance.now();
      const pt = e.touches ? e.touches[0] : e;
      lastPtr.current = { x: pt.clientX, y: pt.clientY };
    };
    const onMove = (e) => {
      if (!dragging.current) return;
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - lastPtr.current.x;
      const dy = pt.clientY - lastPtr.current.y;
      lastPtr.current = { x: pt.clientX, y: pt.clientY };
      lastManualTime.current = performance.now();

      const sens = 0.0055 * sensitivity;
      yaw.current = THREE.MathUtils.clamp(yaw.current - dx * sens, -1.35, 1.35);
      pitch.current = THREE.MathUtils.clamp(pitch.current + dy * sens, 0.32, 1.18);
      // Upward swipe (dy < 0 -> pitch decreases -> zoom out slightly to see table)
      // Downward swipe (dy > 0 -> pitch increases -> zoom in closer to own cards)
      const baseDist = isMobile ? 7.6 : 6.4;
      dist.current = THREE.MathUtils.clamp(baseDist + (0.6 - pitch.current) * 2.2, 4.8, 9.2);
    };
    const onUp = () => {
      dragging.current = false;
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl, sensitivity, isMobile]);

  useFrame((_, delta) => {
    const now = performance.now();
    const recentlyDragged = dragging.current || now - lastManualTime.current < 2600;

    if (autoCamera && !recentlyDragged) {
      const goalYaw = isMyTurn ? 0 : THREE.MathUtils.clamp(targetAngle * 0.45, -0.9, 0.9);
      const goalPitch = isMyTurn ? (isMobile ? 0.72 : 0.62) : (isMobile ? 0.56 : 0.48);
      const goalDist = isMyTurn ? (isMobile ? 7.3 : 6.1) : (isMobile ? 8.1 : 7.0);

      yaw.current = THREE.MathUtils.lerp(yaw.current, goalYaw, Math.min(1, delta * 2.8));
      pitch.current = THREE.MathUtils.lerp(pitch.current, goalPitch, Math.min(1, delta * 2.8));
      dist.current = THREE.MathUtils.lerp(dist.current, goalDist, Math.min(1, delta * 2.8));
    }

    const x = Math.sin(yaw.current) * Math.cos(pitch.current) * dist.current;
    const y = Math.sin(pitch.current) * dist.current + 0.5;
    const z = Math.cos(yaw.current) * Math.cos(pitch.current) * dist.current;

    camera.position.set(x, y, z);
    camera.lookAt(0, isMyTurn ? -0.15 : 0.15, 0);
  });

  return null;
}
