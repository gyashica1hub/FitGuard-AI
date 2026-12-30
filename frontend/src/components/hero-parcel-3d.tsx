"use client";

import { OrbitControls, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function ParcelAssembly({ protectedMode }: { protectedMode: boolean }) {
  const rootRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const primaryColor = protectedMode ? "#10B981" : "#F43F8C";
  const secondaryColor = protectedMode ? "#34D399" : "#FB923C";

  const cubeEdgesGeometry = useMemo(() => {
    const box = new THREE.BoxGeometry(2.18, 2.18, 2.18);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, []);

  useEffect(() => {
    return () => {
      cubeEdgesGeometry.dispose();
    };
  }, [cubeEdgesGeometry]);

  const particlePositions = useMemo(() => {
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = (i * 2.39996) % (Math.PI * 2);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const r = 2.05 + (i % 7) * 0.06;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return positions;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.rotation.y += delta * 0.22;
      rootRef.current.position.y = Math.sin(t * 1.1) * 0.09;
    }
    if (ringARef.current) {
      ringARef.current.rotation.z += delta * 0.35;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z -= delta * 0.24;
    }
    if (pointsRef.current) {
      pointsRef.current.rotation.y -= delta * 0.05;
    }
  });

  return (
    <group>
      <group ref={rootRef} rotation={[0.32, -0.55, 0.06]}>
        {/* Outer translucent smoked-glass containment cube */}
        <RoundedBox args={[2.15, 2.15, 2.15]} radius={0.14} smoothness={3}>
          <meshStandardMaterial
            color={protectedMode ? "#12241d" : "#241319"}
            transparent
            opacity={0.22}
            roughness={0.15}
            metalness={0.5}
          />
        </RoundedBox>
        <lineSegments geometry={cubeEdgesGeometry}>
          <lineBasicMaterial color={primaryColor} transparent opacity={0.42} />
        </lineSegments>

        {/* Core matte obsidian apparel parcel */}
        <RoundedBox args={[1.18, 1.05, 1.18]} radius={0.07} smoothness={3}>
          <meshStandardMaterial color="#181214" roughness={0.45} metalness={0.35} />
        </RoundedBox>

        {/* Glowing sealing ribbon crossing parcel */}
        <mesh position={[0, 0.535, 0]}>
          <boxGeometry args={[0.24, 0.025, 1.2]} />
          <meshStandardMaterial
            color={secondaryColor}
            emissive={secondaryColor}
            emissiveIntensity={1.15}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.01, 0.595]}>
          <boxGeometry args={[0.24, 1.07, 0.025]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={primaryColor}
            emissiveIntensity={1.1}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.01, -0.595]}>
          <boxGeometry args={[0.24, 1.07, 0.025]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={primaryColor}
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>

        {/* Inner floating verification core dot */}
        <mesh position={[0, 0.56, 0]}>
          <sphereGeometry args={[0.08, 20, 20]} />
          <meshStandardMaterial
            color={secondaryColor}
            emissive={secondaryColor}
            emissiveIntensity={2}
          />
        </mesh>

        {/* Orbital risk telemetry rings */}
        <mesh ref={ringARef} rotation={[Math.PI / 2.4, 0.25, 0]}>
          <torusGeometry args={[1.62, 0.018, 12, 96]} />
          <meshStandardMaterial
            color={primaryColor}
            emissive={primaryColor}
            emissiveIntensity={1.25}
            transparent
            opacity={0.85}
          />
        </mesh>
        <mesh ref={ringBRef} rotation={[Math.PI / 1.8, -0.45, 0.3]}>
          <torusGeometry args={[1.42, 0.012, 12, 96]} />
          <meshStandardMaterial
            color={secondaryColor}
            emissive={secondaryColor}
            emissiveIntensity={1.1}
            transparent
            opacity={0.68}
          />
        </mesh>
      </group>

      {/* Subtle halftone dot-matrix aura */}
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particlePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={primaryColor}
          size={0.035}
          transparent
          opacity={0.48}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

export default function HeroParcel3D({ protectedMode }: { protectedMode: boolean }) {
  const keyLight = protectedMode ? "#34D399" : "#FB7185";
  const rimLight = protectedMode ? "#10B981" : "#F97316";

  return (
    <div className="h-[310px] w-full sm:h-[360px]" aria-label="Interactive 3D FitGuard parcel cube">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.45, 5.4], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.45} />
        <pointLight position={[4, 3.5, 4]} intensity={26} color={keyLight} distance={14} />
        <pointLight position={[-4, -1.5, 3]} intensity={22} color={rimLight} distance={14} />
        <directionalLight position={[0, 5, -3]} intensity={1.1} color="#FFFFFF" />
        <ParcelAssembly protectedMode={protectedMode} />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          rotateSpeed={0.5}
          minPolarAngle={Math.PI / 3.2}
          maxPolarAngle={Math.PI / 1.7}
        />
      </Canvas>
    </div>
  );
}
