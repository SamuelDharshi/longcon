"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const SIGNAL = "#ff5b3a";
const BONE = "#e8e9ea";
const INK = "#0e0d0c";

/** The logo's mask outline, extruded into a solid. Coordinates come from public/brand/logo.svg. */
function maskGeometry() {
  const f = (x: number, y: number) => new THREE.Vector2((x - 32) * 0.06, (32 - y) * 0.06);
  const s = new THREE.Shape();
  const p = (x: number, y: number) => f(x, y);
  s.moveTo(p(14, 20).x, p(14, 20).y);
  s.bezierCurveTo(p(20, 12).x, p(20, 12).y, p(44, 12).x, p(44, 12).y, p(50, 20).x, p(50, 20).y);
  s.bezierCurveTo(p(48, 34).x, p(48, 34).y, p(42, 46).x, p(42, 46).y, p(32, 52).x, p(32, 52).y);
  s.bezierCurveTo(p(22, 46).x, p(22, 46).y, p(16, 34).x, p(16, 34).y, p(14, 20).x, p(14, 20).y);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 6, curveSegments: 40 });
  g.center();
  return g;
}

function smileGeometry() {
  const f = (x: number, y: number) => new THREE.Vector3((x - 32) * 0.06, (32 - y) * 0.06 - 0.26, 0);
  const curve = new THREE.QuadraticBezierCurve3(f(24, 28), f(32, 35), f(40, 28));
  return new THREE.TubeGeometry(curve, 32, 0.045, 12, false);
}

function Mask() {
  const group = useRef<THREE.Group>(null);
  const geo = useMemo(maskGeometry, []);
  const smile = useMemo(smileGeometry, []);
  useFrame(({ pointer, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = reduce ? 0 : clock.elapsedTime;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, pointer.x * 0.7 + Math.sin(t * 0.6) * 0.18, 4, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -pointer.y * 0.4, 4, dt);
    g.position.set(0.9, Math.sin(t * 0.9) * 0.08, 0);
  });
  return (
    <group ref={group} scale={1.25} position={[0.9, 0, 0]}>
      <mesh geometry={geo}>
        <meshStandardMaterial color={BONE} roughness={0.32} metalness={0.05} />
      </mesh>
      <mesh geometry={smile} position={[0, 0, 0.23]}>
        <meshStandardMaterial color={INK} roughness={0.5} />
      </mesh>
    </group>
  );
}

const CARDS = [
  { pos: [-1.9, 1.5, -0.6], rot: [0.3, 0.5, 0.35], speed: 0.6 },
  { pos: [2.0, 1.6, -0.2], rot: [-0.2, -0.6, -0.3], speed: 0.8 },
  { pos: [1.9, -1.8, 0.5], rot: [0.4, -0.3, 0.5], speed: 0.5 },
  { pos: [-1.8, -1.7, 0.3], rot: [-0.3, 0.4, -0.4], speed: 0.7 },
] as const;

function Card({ pos, rot, speed, i }: { pos: readonly number[]; rot: readonly number[]; speed: number; i: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = reduce ? 0 : clock.elapsedTime * speed + i * 2;
    g.position.y = pos[1] + Math.sin(t) * 0.18;
    g.rotation.set(rot[0] + Math.sin(t * 0.7) * 0.12, rot[1] + t * 0.25, rot[2] + Math.cos(t * 0.5) * 0.1);
  });
  return (
    <group ref={ref} position={[pos[0], pos[1], pos[2]]}>
      <mesh>
        <boxGeometry args={[0.95, 1.35, 0.03]} />
        <meshStandardMaterial color={i % 2 ? SIGNAL : BONE} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[0.6, 0.95, 0.01]} />
        <meshStandardMaterial color={i % 2 ? BONE : INK} roughness={0.5} />
      </mesh>
    </group>
  );
}

export default function Hero3D() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 11], fov: 34 }} gl={{ antialias: true, alpha: true }} eventSource={document.body} eventPrefix="client">
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 4, 5]} intensity={1.7} />
      <directionalLight position={[-4, -2, 2]} intensity={0.8} color={SIGNAL} />
      <Mask />
      {CARDS.map((c, i) => (
        <Card key={i} i={i} {...c} />
      ))}
    </Canvas>
  );
}
