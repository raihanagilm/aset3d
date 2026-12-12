import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { ANIMAL_CATALOG, AnimalVariant } from './assets/animals';

const VARIANTS: Array<{ variant: AnimalVariant; label: string; x: number; z: number }> = [
  { variant: 'jantan', label: 'Jantan', x: -1.9, z: 0.15 },
  { variant: 'betina', label: 'Betina', x: 0, z: -0.35 },
  { variant: 'anakan', label: 'Anakan', x: 1.85, z: 0.4 },
];

const AnimalCard: React.FC<{
  item: (typeof ANIMAL_CATALOG)[number];
  index: number;
}> = ({ item, index }) => {
  const { Component } = item;
  return (
    <section className="card">
      <div className="stage">
        <Canvas shadows dpr={[1, 2]} camera={{ position: [4.2, 3.1, 6.9], fov: 38 }}>
          <color attach="background" args={['#e9f4e4']} />
          <fog attach="fog" args={['#e9f4e4', 16, 30]} />
          <hemisphereLight args={['#ffffff', '#8fae7a', 1.05]} />
          <directionalLight
            position={[5, 8, 4]}
            intensity={2.1}
            castShadow
            shadow-mapSize={[1024, 1024]}
          />
          <Suspense fallback={null}>
            {/* padang rumput */}
            <mesh position={[0, -0.06, 0]} scale={[1.55, 1, 1]} receiveShadow>
              <cylinderGeometry args={[2.9, 3.1, 0.12, 40]} />
              <meshStandardMaterial color="#a8cc7e" roughness={1} />
            </mesh>
            {VARIANTS.map(({ variant, x, z }) => (
              <Component
                key={variant}
                variant={variant}
                position={[x, 0, z]}
                scale={item.scale}
                rotationY={0.55}
              />
            ))}
            <ContactShadows position={[0, 0.01, 0]} opacity={0.32} scale={10} blur={2.2} far={3} />
          </Suspense>
          <OrbitControls
            target={[0, 0.75, 0]}
            enablePan={false}
            minDistance={5}
            maxDistance={14}
            maxPolarAngle={Math.PI / 2.05}
          />
        </Canvas>
        <span className="number">{index + 1}</span>
      </div>
      <div className="label">
        <h2>{item.name}</h2>
        <p>{item.note}</p>
        <div className="legend">
          <span>Kiri: Jantan</span>
          <span>Tengah: Betina</span>
          <span>Kanan: Anakan</span>
        </div>
      </div>
    </section>
  );
};

export default function App() {
  return (
    <main>
      <header>
        <p className="kicker">Kebun Raka Baru · Tahap Aset</p>
        <h1>7 Hewan Buatan Baru</h1>
        <p className="sub">
          Sapi, kambing, domba, ayam, bebek, angsa, dan merpati. Tiap hewan ada
          jantan, betina, dan anakan, dibuat sedetail mungkin. Geser tiap kartu
          untuk memutarnya.
        </p>
      </header>
      <div className="grid">
        {ANIMAL_CATALOG.map((item, index) => (
          <AnimalCard key={item.name} item={item} index={index} />
        ))}
      </div>
    </main>
  );
}
