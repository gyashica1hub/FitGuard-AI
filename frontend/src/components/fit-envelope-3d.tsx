"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";

import type { FitZoneItem } from "@/lib/fit-api";

function zoneColor(zone: FitZoneItem["zone"]): string {
  if (zone === "ideal") return "#10B981";
  if (zone === "tight") return "#F43F8C";
  if (zone === "relaxed") return "#F97316";
  return "#8A7B78";
}

function EnvelopeRings({ fitZones }: { fitZones: FitZoneItem[] }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.25;
      groupRef.current.position.y = Math.sin(state.clock.getElapsedTime() * 1.1) * 0.05;
    }
  });

  const yPositions = [0.95, 0.0, -0.95];

  return (
    <group ref={groupRef}>
      {/* Central axis */}
      <mesh>
        <cylinderGeometry args={[0.02, 0.02, 2.5, 16]} />
        <meshStandardMaterial color="#8A7B78" transparent opacity={0.3} />
      </mesh>

      {fitZones.map((fz, i) => {
        const garmentRadius = Math.max(0.65, Math.min(1.45, fz.garment_mid_cm / 82));
        const userRadius =
          fz.user_cm !== null
            ? Math.max(0.55, Math.min(1.55, fz.user_cm / 82))
            : garmentRadius * 0.94;
        const col = zoneColor(fz.zone);
        const y = yPositions[i] ?? 0;

        return (
          <group key={fz.dimension} position={[0, y, 0]}>
            {/* Garment spec translucent ring */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[garmentRadius, 0.045, 14, 72]} />
              <meshStandardMaterial
                color="#FB7185"
                emissive="#F97316"
                emissiveIntensity={0.45}
                transparent
                opacity={0.48}
              />
            </mesh>
            {/* Customer measurement ring */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[userRadius, 0.022, 12, 72]} />
              <meshStandardMaterial
                color={col}
                emissive={col}
                emissiveIntensity={1.25}
                transparent
                opacity={0.95}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function FitEnvelope3D({ fitZones }: { fitZones: FitZoneItem[] }) {
  return (
    <div className="h-[250px] w-full" aria-label="Interactive 3D garment fit envelope">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.0, 4.4], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.5} />
        <pointLight position={[3, 4, 3]} intensity={20} color="#FB7185" />
        <pointLight position={[-3, -2, 3]} intensity={18} color="#F97316" />
        <EnvelopeRings fitZones={fitZones} />
        <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={0.5} />
      </Canvas>
    </div>
  );
}
