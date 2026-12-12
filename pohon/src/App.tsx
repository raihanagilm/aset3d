import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { TREE_CATALOG } from './assets/trees/Trees';

const TreeCard: React.FC<(typeof TREE_CATALOG)[number] & { index: number }> = ({
  name,
  note,
  Component,
  scale,
  index,
}) => (
  <section className="card">
    <div className="stage">
      <Canvas shadows dpr={[1, 1.6]} camera={{ position: [6.8, 4.6, 9.8], fov: 38 }}>
        <color attach="background" args={['#dff2e4']} />
        <fog attach="fog" args={['#dff2e4', 14, 26]} />
        <hemisphereLight args={['#ffffff', '#7fae6d', 1.15]} />
        <directionalLight
          position={[5, 8, 4]}
          intensity={2.1}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={6}
          shadow-camera-bottom={-2}
        />
        <Suspense fallback={null}>
          <Component scale={scale} rotationY={0} showFruit={false} />
          <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[3.05, 40]} />
            <meshStandardMaterial color="#8fce6e" roughness={1} />
          </mesh>
          <mesh position={[0, -0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[3.85, 40]} />
            <meshStandardMaterial color="#b9e3a1" roughness={1} />
          </mesh>
        </Suspense>
        <OrbitControls
          target={[0, 2.05, 0]}
          enablePan={false}
          enableZoom={false}
          minPolarAngle={0.65}
          maxPolarAngle={1.48}
        />
      </Canvas>
      <span className="number">{index + 1}</span>
    </div>
    <div className="label">
      <h2>{name}</h2>
      <p>{note}</p>
    </div>
  </section>
);

export default function App() {
  return (
    <main>
      <header>
        <p className="kicker">Kebun Raka Baru · Tahap Aset</p>
        <h1>10 Pohon Buatan Baru</h1>
        <p className="sub">
          Bukan dari aset asli. Lebih lebar, lebih rapi, tanpa buah dulu.
          Geser tiap pohon untuk memutarnya.
        </p>
      </header>
      <div className="grid">
        {TREE_CATALOG.map((tree, i) => (
          <TreeCard key={tree.id} {...tree} index={i} />
        ))}
      </div>
    </main>
  );
}
