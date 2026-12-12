import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * 10 aset pohon 3D buatan baru untuk Kebun Raka Baru.
 * Bukan dari aset asli Raihan: tidak mengimpor dan tidak menyalin ParkTree.
 * Setiap pohon adalah komponen React Three Fiber yang berdiri sendiri,
 * dengan siluet, batang, daun, dan buah yang berbeda.
 */

export interface TreeProps {
  position?: [number, number, number];
  scale?: number;
  rotationY?: number;
  showFruit?: boolean;
}

type V3 = [number, number, number];

const barkCache = new Map<string, THREE.CanvasTexture>();

function barkTexture(base: string, dark: string, light: string): THREE.CanvasTexture {
  const key = `${base}|${dark}|${light}`;
  const cached = barkCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 192, 192);
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 46; i++) {
      const x = rand() * 192;
      const w = 2 + rand() * 5;
      ctx.fillStyle = i % 3 === 0 ? light : dark;
      ctx.globalAlpha = 0.16 + rand() * 0.24;
      ctx.beginPath();
      ctx.moveTo(x, -8);
      ctx.bezierCurveTo(x + 8 - rand() * 16, 55, x - 8 + rand() * 16, 125, x + 5 - rand() * 10, 200);
      ctx.lineTo(x + w, 200);
      ctx.bezierCurveTo(x + w + 5, 120, x + w - 6, 55, x + w, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  barkCache.set(key, tex);
  return tex;
}

function useBark(base = '#7c4a21', dark = '#4a2a10', light = '#a9743a') {
  return useMemo(() => barkTexture(base, dark, light), [base, dark, light]);
}

const Branch: React.FC<{
  from: V3;
  to: V3;
  radiusFrom?: number;
  radiusTo?: number;
  color?: string;
  map?: THREE.Texture;
  roughness?: number;
}> = ({ from, to, radiusFrom = 0.09, radiusTo = 0.045, color = '#ffffff', map, roughness = 0.92 }) => {
  const { mid, length, quaternion } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    return { mid: a.clone().add(b).multiplyScalar(0.5), length: len, quaternion: q };
  }, [from, to]);
  return (
    <mesh position={mid} quaternion={quaternion} castShadow receiveShadow>
      <cylinderGeometry args={[radiusTo, radiusFrom, length, 9]} />
      <meshStandardMaterial color={color} map={map} roughness={roughness} />
    </mesh>
  );
};

type ClusterItem = [number, number, number, number, string];

/**
 * Detail daun: tiap gugusan kanopi ditutupi ratusan daun satuan berbentuk
 * daun sungguhan (ujung runcing, melengkung, ada lipatan tengah), bukan
 * gumpalan bulat. Daun di-instanced jadi tetap ringan, disusun spiral merata
 * menghadap keluar dan sedikit menjuntai, gradasi terang di atas, gelap di bawah.
 */
let leafGeometryCache: THREE.BufferGeometry | null = null;
function leafGeometry(): THREE.BufferGeometry {
  if (leafGeometryCache) return leafGeometryCache;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.quadraticCurveTo(0.34, -0.2, 0.16, 0.18);
  shape.quadraticCurveTo(0.07, 0.38, 0, 0.52);
  shape.quadraticCurveTo(-0.07, 0.38, -0.16, 0.18);
  shape.quadraticCurveTo(-0.34, -0.2, 0, -0.5);
  const geo = new THREE.ShapeGeometry(shape, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // lengkung memanjang + lipatan V di tulang daun tengah
    pos.setZ(i, Math.sin((y + 0.5) * Math.PI) * 0.1 - Math.abs(x) * 0.42);
  }
  geo.computeVertexNormals();
  leafGeometryCache = geo;
  return geo;
}

const LeafPuffs: React.FC<{ items: ClusterItem[]; squash: V3 }> = ({ items, squash }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => leafGeometry(), []);
  const leaves = useMemo(() => {
    const out: Array<{
      pos: V3;
      scale: V3;
      quaternion: THREE.Quaternion;
      color: THREE.Color;
    }> = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    const up = new THREE.Vector3(0, 1, 0);
    items.forEach(([x, y, z, r, c], ci) => {
      const base = new THREE.Color(c);
      const count = 84;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const yy = 1 - t * 1.86;
        const ring = Math.sqrt(Math.max(0, 1 - yy * yy));
        const theta = golden * i + ci * 1.37;
        const dir = new THREE.Vector3(Math.cos(theta) * ring, yy, Math.sin(theta) * ring);
        const wobble = 0.92 + ((i * 37 + ci * 17) % 10) / 62;
        const pos: V3 = [
          x + dir.x * r * squash[0] * 0.9 * wobble,
          y + dir.y * r * squash[1] * 0.9 * wobble,
          z + dir.z * r * squash[2] * 0.9 * wobble,
        ];
        // ujung daun menghadap keluar dan sedikit menjuntai ke bawah
        const tip = dir.clone();
        tip.y -= 0.38;
        tip.normalize();
        const quaternion = new THREE.Quaternion().setFromUnitVectors(up, tip);
        const roll = new THREE.Quaternion().setFromAxisAngle(
          tip,
          ((i * 53 + ci * 29) % 100) / 100 * Math.PI * 2,
        );
        quaternion.premultiply(roll);
        const size = 0.85 + ((i * 31 + ci * 13) % 10) / 28;
        out.push({
          pos,
          scale: [r * 0.52 * size, r * 0.66 * size, 1],
          quaternion,
          color: base.clone().offsetHSL(
            ((i % 7) - 3) * 0.007,
            0.05,
            dir.y * 0.06 + ((i % 5) - 2) * 0.02,
          ),
        });
      }
    });
    return out;
  }, [items, squash]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    leaves.forEach((leaf, i) => {
      dummy.position.set(...leaf.pos);
      dummy.quaternion.copy(leaf.quaternion);
      dummy.scale.set(...leaf.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, leaf.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [leaves]);

  return (
    <instancedMesh
      ref={ref}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      args={[geometry, undefined as any, leaves.length]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial roughness={0.82} side={THREE.DoubleSide} />
    </instancedMesh>
  );
};

const ClusterCore: React.FC<{ item: ClusterItem; squash: V3 }> = ({ item, squash }) => {
  const [x, y, z, r, c] = item;
  const dark = useMemo(() => new THREE.Color(c).multiplyScalar(0.58).getStyle(), [c]);
  return (
    <mesh position={[x, y, z]} scale={squash} castShadow receiveShadow>
      <sphereGeometry args={[r * 0.8, 16, 12]} />
      <meshStandardMaterial color={dark} roughness={0.9} />
    </mesh>
  );
};

const Cluster: React.FC<{
  position: V3;
  radius: number;
  color: string;
  squash?: V3;
}> = ({ position, radius, color, squash = [1, 0.86, 1] }) => {
  const item: ClusterItem = [position[0], position[1], position[2], radius, color];
  return (
    <group>
      <ClusterCore item={item} squash={squash} />
      <LeafPuffs items={[item]} squash={squash} />
    </group>
  );
};

const Clusters: React.FC<{
  items: ClusterItem[];
  squash?: V3;
  wide?: boolean;
}> = ({ items, squash = [1, 0.86, 1], wide = true }) => (
  <group scale={wide ? [1.26, 1, 1.14] : [1, 1, 1]}>
    {items.map((item, i) => (
      <ClusterCore key={i} item={item} squash={squash} />
    ))}
    <LeafPuffs items={items} squash={squash} />
  </group>
);

function seeded(seedStart: number) {
  let seed = seedStart;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Titik buah di permukaan kanopi, dibias ke sisi depan agar terbaca dari kamera. */
function canopyPoints(
  count: number,
  center: V3,
  radii: V3,
  seedStart: number,
): V3[] {
  const rand = seeded(seedStart);
  const points: V3[] = [];
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const y = -0.55 + rand() * 1.25;
    const ring = Math.sqrt(Math.max(0.05, 1 - y * y * 0.55));
    const frontBias = 0.35 + rand() * 0.65;
    points.push([
      center[0] + Math.cos(theta) * ring * radii[0] * 1.14,
      center[1] + y * radii[1],
      center[2] + (0.35 + Math.abs(Math.sin(theta)) * ring * radii[2] * frontBias),
    ]);
  }
  return points;
}

const Roots: React.FC<{ color?: string; map?: THREE.Texture; spread?: number; count?: number }> = ({
  color = '#ffffff',
  map,
  spread = 0.42,
  count = 5,
}) => (
  <group>
    {Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + 0.35;
      return (
        <Branch
          key={i}
          from={[Math.cos(a) * 0.1, 0.34, Math.sin(a) * 0.1]}
          to={[Math.cos(a) * spread, 0.02, Math.sin(a) * spread]}
          radiusFrom={0.11}
          radiusTo={0.035}
          color={color}
          map={map}
        />
      );
    })}
  </group>
);

const Trunk: React.FC<{
  height?: number;
  radiusBottom?: number;
  radiusTop?: number;
  color?: string;
  map?: THREE.Texture;
  lean?: number;
}> = ({ height = 2.2, radiusBottom = 0.24, radiusTop = 0.15, color = '#ffffff', map, lean = 0 }) => (
  <mesh position={[lean * height * 0.5, height / 2, 0]} rotation={[0, 0, -lean]} castShadow receiveShadow>
    <cylinderGeometry args={[radiusTop, radiusBottom, height, 13]} />
    <meshStandardMaterial color={color} map={map} roughness={0.94} />
  </mesh>
);

/* ------------------------------------------------------------------ */
/* 1. Rambutan Raksasa — batang besar berlekuk, kanopi padat, buah merah berambut */
/* ------------------------------------------------------------------ */
export const RambutanTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#6e3d18', '#3d2008', '#9a6530');
  const fruit = useMemo(() => canopyPoints(26, [0, 3.25, 0], [1.42, 0.82, 1.05], 777), []);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <Roots map={bark} spread={0.58} count={6} />
      <Trunk height={2.15} radiusBottom={0.38} radiusTop={0.24} map={bark} />
      <Branch from={[0, 1.75, 0]} to={[-1.3, 2.85, 0.28]} radiusFrom={0.17} radiusTo={0.07} map={bark} />
      <Branch from={[0, 1.9, 0]} to={[1.34, 2.95, -0.2]} radiusFrom={0.16} radiusTo={0.07} map={bark} />
      <Branch from={[0, 2.05, 0]} to={[0.18, 3.35, 0.55]} radiusFrom={0.14} radiusTo={0.06} map={bark} />
      <Branch from={[0, 1.65, 0]} to={[-0.35, 2.8, -0.85]} radiusFrom={0.13} radiusTo={0.06} map={bark} />
      <Clusters
        squash={[1.12, 0.88, 1.05]}
        items={[
          [0, 3.45, 0, 1.08, '#1d6b35'],
          [-1.08, 3.18, 0.28, 0.78, '#278544'],
          [1.1, 3.25, -0.15, 0.8, '#1d6b35'],
          [0.28, 3.15, 0.85, 0.72, '#319653'],
          [-0.42, 3.2, -0.82, 0.7, '#175c2c'],
          [-0.58, 4.05, 0.2, 0.72, '#319653'],
          [0.62, 4.1, -0.1, 0.7, '#3fae5f'],
          [0, 4.45, 0.12, 0.62, '#4cbb6b'],
        ]}
      />
      {showFruit &&
        fruit.map((p, i) => (
          <group key={i} position={p}>
            <mesh castShadow>
              <icosahedronGeometry args={[0.145, 0]} />
              <meshStandardMaterial color={i % 4 === 0 ? '#e4572e' : '#c81e2b'} roughness={0.62} flatShading />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <sphereGeometry args={[0.035, 8, 6]} />
              <meshStandardMaterial color="#7fb069" roughness={0.8} />
            </mesh>
          </group>
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 2. Mangga — kanopi oval lebar, daun gelap, buah menggantung kuning-hijau */
/* ------------------------------------------------------------------ */
export const MangoTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#5f4630', '#38271a', '#8a6a48');
  const fruit = useMemo(() => canopyPoints(18, [0, 3.05, 0], [1.34, 0.68, 0.98], 4242), []);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <Roots map={bark} spread={0.46} />
      <Trunk height={2.0} radiusBottom={0.3} radiusTop={0.19} map={bark} />
      <Branch from={[0, 1.6, 0]} to={[-1.26, 2.55, 0.17]} radiusFrom={0.14} radiusTo={0.06} map={bark} />
      <Branch from={[0, 1.7, 0]} to={[1.28, 2.62, -0.11]} radiusFrom={0.14} radiusTo={0.06} map={bark} />
      <Branch from={[0, 1.85, 0]} to={[0.05, 3.0, 0.62]} radiusFrom={0.12} radiusTo={0.05} map={bark} />
      <Clusters
        squash={[1.22, 0.78, 1.08]}
        items={[
          [0, 3.35, 0, 1.02, '#14532d'],
          [-1.05, 3.05, 0.22, 0.76, '#1b6b3a'],
          [1.06, 3.1, -0.12, 0.78, '#14532d'],
          [0.2, 3.0, 0.82, 0.7, '#227a42'],
          [-0.35, 3.05, -0.8, 0.68, '#0f4426'],
          [-0.5, 3.88, 0.12, 0.68, '#227a42'],
          [0.55, 3.9, -0.05, 0.66, '#2c8a4c'],
          [0, 4.18, 0.05, 0.56, '#35995a'],
        ]}
      />
      {showFruit &&
        fruit.map((p, i) => (
          <group key={i} position={[p[0], p[1] - 0.16, p[2]]}>
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.22, 5]} />
              <meshStandardMaterial color="#4a6741" roughness={0.9} />
            </mesh>
            <mesh scale={[0.82, 1.18, 0.82]} castShadow>
              <sphereGeometry args={[0.165, 14, 12]} />
              <meshStandardMaterial color={i % 3 === 0 ? '#f2c14e' : i % 3 === 1 ? '#e9a13b' : '#b7c94c'} roughness={0.55} />
            </mesh>
          </group>
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Kelapa — batang melengkung beruas, pelepah melengkung, buah di mahkota */
/* ------------------------------------------------------------------ */
export const CoconutTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#8a7355', '#5d4a33', '#b39a72');
  const fronds = Array.from({ length: 9 }, (_, i) => (i / 9) * Math.PI * 2);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {/* batang melengkung dari segmen-segmen */}
      {Array.from({ length: 7 }, (_, i) => {
        const t0 = i / 7;
        const t1 = (i + 1) / 7;
        const bend = (t: number) => Math.sin(t * 1.25) * 0.55;
        return (
          <Branch
            key={i}
            from={[bend(t0), t0 * 3.7, 0]}
            to={[bend(t1), t1 * 3.7, 0]}
            radiusFrom={0.19 - t0 * 0.07}
            radiusTo={0.19 - t1 * 0.07}
            map={bark}
          />
        );
      })}
      <group position={[0.52, 3.78, 0]}>
        {showFruit &&
          [
            [-0.2, -0.24, 0.14],
            [0.16, -0.28, 0.1],
            [0, -0.34, -0.16],
            [-0.08, -0.18, -0.2],
            [0.24, -0.16, -0.08],
          ].map((p, i) => (
            <mesh key={i} position={p as V3} castShadow>
              <sphereGeometry args={[0.17, 14, 12]} />
              <meshStandardMaterial color={i % 2 ? '#6a994e' : '#588157'} roughness={0.7} />
            </mesh>
          ))}
        {fronds.map((a, i) => (
          <group key={i} rotation={[0, a, 0]}>
            {[0, 1, 2].map((s) => (
              <mesh
                key={s}
                position={[0.64 + s * 0.62, 0.34 - s * s * 0.17, 0]}
                rotation={[0, 0, -0.28 - s * 0.34]}
                scale={[1.8, 0.13, 0.34 - s * 0.06]}
                castShadow
              >
                <sphereGeometry args={[0.42, 14, 10]} />
                <meshStandardMaterial color={s === 0 ? '#2f9e44' : s === 1 ? '#37b24d' : '#40c057'} roughness={0.8} />
              </mesh>
            ))}
            {/* anak daun menyirip */}
            {Array.from({ length: 10 }, (_, k) =>
              [-1, 1].map((side) => (
                <mesh
                  key={`${k}-${side}`}
                  position={[0.36 + k * 0.24, 0.46 - k * k * 0.02, side * 0.26]}
                  rotation={[side * 0.5, side * 0.75, -0.35 - k * 0.09]}
                  scale={[1.45, 0.05, 0.13]}
                  castShadow
                >
                  <sphereGeometry args={[0.3, 10, 7]} />
                  <meshStandardMaterial color={k % 2 ? '#37b24d' : '#2f9e44'} roughness={0.82} />
                </mesh>
              )),
            )}
          </group>
        ))}
        <mesh position={[0, 0.28, 0]} castShadow>
          <coneGeometry args={[0.2, 0.55, 10]} />
          <meshStandardMaterial color="#69db7c" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 4. Pisang — batang semu hijau berlapis, daun lebar, tandan + jantung ungu */
/* ------------------------------------------------------------------ */
export const BananaTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const leaves = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + 0.3);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.32, 1.7, 12]} />
        <meshStandardMaterial color="#74a12e" roughness={0.85} />
      </mesh>
      {[0.35, 0.8, 1.25].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.3 - i * 0.035, 0.035, 8, 18]} />
          <meshStandardMaterial color="#5c8a24" roughness={0.9} />
        </mesh>
      ))}
      <group position={[0, 1.78, 0]}>
        {leaves.map((a, i) => (
          <group key={i} rotation={[0, a, 0]}>
            <mesh
              position={[0.98, 0.42 - (i % 3) * 0.1, 0]}
              rotation={[0, 0, -0.42 - (i % 3) * 0.16]}
              scale={[1.9, 0.1, 0.62]}
              castShadow
            >
              <sphereGeometry args={[0.55, 16, 10]} />
              <meshStandardMaterial color={i % 2 ? '#43aa2f' : '#55bb3a'} roughness={0.78} />
            </mesh>
            <mesh
              position={[0.92, 0.5 - (i % 3) * 0.1, 0]}
              rotation={[0, 0, -0.38 - (i % 3) * 0.16]}
              scale={[1.65, 0.08, 0.48]}
              castShadow
            >
              <sphereGeometry args={[0.55, 16, 10]} />
              <meshStandardMaterial color={i % 2 ? '#55bb3a' : '#69c24a'} roughness={0.78} />
            </mesh>
            <Branch from={[0, 0, 0]} to={[0.72, 0.34 - (i % 3) * 0.08, 0]} radiusFrom={0.045} radiusTo={0.025} color="#8fce4e" />
            {/* urat daun */}
            {[0.55, 0.85, 1.15, 1.45].map((vx, vi) =>
              [-1, 1].map((side) => (
                <Branch
                  key={`${vi}-${side}`}
                  from={[vx, 0.3 - vi * 0.11 - (i % 3) * 0.07, 0]}
                  to={[vx + 0.2, 0.24 - vi * 0.11 - (i % 3) * 0.07, side * 0.3]}
                  radiusFrom={0.021}
                  radiusTo={0.012}
                  color="#a8d95e"
                />
              )),
            )}
          </group>
        ))}
        <mesh position={[0, 0.42, 0]} rotation={[0, 0, 0.12]} scale={[0.26, 1.02, 0.26]} castShadow>
          <sphereGeometry args={[0.5, 14, 10]} />
          <meshStandardMaterial color="#69c24a" roughness={0.78} />
        </mesh>
      </group>
      {showFruit && (
        <group position={[0.42, 1.62, 0.3]}>
          <Branch from={[-0.42, 0.2, -0.3]} to={[0, 0, 0]} radiusFrom={0.05} radiusTo={0.04} color="#7a9a2e" />
          {[0, 1, 2].map((row) => (
            <group key={row} position={[0, -row * 0.24, 0]}>
              {Array.from({ length: 6 }, (_, i) => {
                const a = (i / 6) * Math.PI * 2 + row * 0.5;
                return (
                  <mesh
                    key={i}
                    position={[Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17]}
                    rotation={[Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]}
                    castShadow
                  >
                    <capsuleGeometry args={[0.055, 0.2, 4, 8]} />
                    <meshStandardMaterial color={row === 2 ? '#a9c94c' : '#f4d35e'} roughness={0.6} />
                  </mesh>
                );
              })}
            </group>
          ))}
          <mesh position={[0, -0.88, 0]} rotation={[Math.PI, 0, 0]} castShadow>
            <coneGeometry args={[0.16, 0.42, 12]} />
            <meshStandardMaterial color="#7b2d5b" roughness={0.65} />
          </mesh>
        </group>
      )}
      {/* anakan di kaki pohon */}
      <group position={[-0.55, 0, 0.35]} scale={0.42}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.26, 1.4, 10]} />
          <meshStandardMaterial color="#7fae35" roughness={0.85} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            position={[Math.cos(i * 1.7) * 0.62, 1.72, Math.sin(i * 1.7) * 0.62]}
            rotation={[Math.sin(i * 1.7) * 0.7, -i * 1.7, -Math.cos(i * 1.7) * 0.7]}
            scale={[1.7, 0.1, 0.55]}
            castShadow
          >
            <sphereGeometry args={[0.5, 14, 10]} />
            <meshStandardMaterial color="#55bb3a" roughness={0.78} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Rumpun Bambu — batang beruas hijau-kuning, daun tipis menjuntai */
/* ------------------------------------------------------------------ */
export const BambooTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0 }) => {
  const culms: Array<{ x: number; z: number; h: number; lean: number; c: string }> = [
    { x: 0, z: 0, h: 4.5, lean: 0.03, c: '#5da244' },
    { x: -0.48, z: 0.2, h: 4.05, lean: -0.07, c: '#6cb04c' },
    { x: 0.5, z: 0.16, h: 4.25, lean: 0.08, c: '#4f9440' },
    { x: -0.3, z: -0.34, h: 3.65, lean: -0.04, c: '#7ab648' },
    { x: 0.36, z: -0.36, h: 3.85, lean: 0.05, c: '#8fbc4a' },
    { x: 0.02, z: 0.5, h: 3.35, lean: 0.1, c: '#a8c256' },
    { x: -0.68, z: -0.1, h: 3.1, lean: -0.11, c: '#5da244' },
  ];
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {culms.map((culm, ci) => (
        <group key={ci} position={[culm.x, 0, culm.z]} rotation={[0, 0, -culm.lean]}>
          <mesh position={[0, culm.h / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.055, 0.085, culm.h, 10]} />
            <meshStandardMaterial color={culm.c} roughness={0.62} />
          </mesh>
          {Array.from({ length: Math.floor(culm.h / 0.62) }, (_, i) => (
            <mesh key={i} position={[0, 0.62 * (i + 1), 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.078 - i * 0.004, 0.018, 7, 14]} />
              <meshStandardMaterial color="#d9e6a3" roughness={0.75} />
            </mesh>
          ))}
          {/* daun tipis di ruas atas */}
          {[0.5, 0.64, 0.78, 0.92].map((t, li) => (
            <group key={li} position={[0, culm.h * t, 0]}>
              {Array.from({ length: 9 }, (_, i) => {
                const a = (i / 9) * Math.PI * 2 + ci * 0.8 + li;
                return (
                  <mesh
                    key={i}
                    position={[Math.cos(a) * 0.48, 0.12 - li * 0.05, Math.sin(a) * 0.48]}
                    rotation={[Math.sin(a) * 0.85, -a, -Math.cos(a) * 0.85]}
                    scale={[1.65, 0.05, 0.15]}
                    castShadow
                  >
                    <sphereGeometry args={[0.34, 12, 8]} />
                    <meshStandardMaterial color={li >= 2 ? '#69b455' : '#4e9a47'} roughness={0.8} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      ))}
      {/* rebung muda */}
      <mesh position={[0.78, 0.32, 0.48]} castShadow>
        <coneGeometry args={[0.16, 0.64, 10]} />
        <meshStandardMaterial color="#b5cc6b" roughness={0.8} />
      </mesh>
      <mesh position={[-0.84, 0.22, 0.46]} castShadow>
        <coneGeometry args={[0.12, 0.44, 10]} />
        <meshStandardMaterial color="#9dbf5a" roughness={0.8} />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 6. Ketapang — cabang mendatar bertingkat, daun payung pipih berlapis */
/* ------------------------------------------------------------------ */
export const KetapangTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0 }) => {
  const bark = useBark('#6b4a2f', '#402a18', '#96714c');
  const tiers = [
    { y: 2.35, r: 1.85, c: '#2e7d46' },
    { y: 2.95, r: 1.55, c: '#379452' },
    { y: 3.5, r: 1.2, c: '#43a85e' },
    { y: 4.0, r: 0.84, c: '#55ba6e' },
  ];
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <Roots map={bark} spread={0.44} />
      <Trunk height={3.55} radiusBottom={0.24} radiusTop={0.11} map={bark} />
      {tiers.map((tier, ti) => (
        <group key={ti}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2 + ti * 0.55;
            return (
              <Branch
                key={i}
                from={[0, tier.y - 0.42, 0]}
                to={[Math.cos(a) * tier.r * 0.92, tier.y + 0.05, Math.sin(a) * tier.r * 0.92]}
                radiusFrom={0.07}
                radiusTo={0.03}
                map={bark}
              />
            );
          })}
          <mesh position={[0, tier.y + 0.14, 0]} scale={[1, 0.34, 1]} castShadow receiveShadow>
            <sphereGeometry args={[tier.r * 0.92, 22, 14]} />
            <meshStandardMaterial color={tier.c} roughness={0.84} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2 + ti * 0.4;
            return (
              <Cluster
                key={i}
                position={[Math.cos(a) * tier.r * 0.82, tier.y + 0.2, Math.sin(a) * tier.r * 0.82]}
                radius={tier.r * 0.4}
                color={i % 2 ? tier.c : '#2a6e3e'}
                squash={[1.2, 0.66, 1.2]}
              />
            );
          })}
        </group>
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 7. Pinus — batang lurus tinggi, tajuk kerucut berlapis, buah pinus cokelat */
/* ------------------------------------------------------------------ */
export const PineTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#5d3a1e', '#351e0c', '#85562c');
  const tiers = [
    { y: 1.85, r: 1.58, h: 1.25, c: '#17452e' },
    { y: 2.62, r: 1.32, h: 1.18, c: '#1d5c3a' },
    { y: 3.36, r: 1.02, h: 1.08, c: '#257347' },
    { y: 4.05, r: 0.72, h: 0.98, c: '#2f8a54' },
    { y: 4.68, r: 0.42, h: 0.8, c: '#3aa065' },
  ];
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <Roots map={bark} spread={0.4} count={5} />
      <Trunk height={2.5} radiusBottom={0.22} radiusTop={0.12} map={bark} />
      {tiers.map((tier, ti) => (
        <group key={ti}>
          <mesh position={[0, tier.y, 0]} castShadow receiveShadow>
            <coneGeometry args={[tier.r, tier.h, 24]} />
            <meshStandardMaterial color={tier.c} roughness={0.88} flatShading />
          </mesh>
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2 + ti * 0.45;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * tier.r * 0.66, tier.y - tier.h * 0.3, Math.sin(a) * tier.r * 0.66]}
                rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}
                castShadow
              >
                <coneGeometry args={[tier.r * 0.22, tier.h * 0.64, 8]} />
                <meshStandardMaterial color={i % 2 ? tier.c : '#143d28'} roughness={0.9} />
              </mesh>
            );
          })}
        </group>
      ))}
      {showFruit &&
        [
          [0.82, 1.55, 0.55],
          [-0.95, 1.72, 0.35],
          [0.62, 2.4, 0.62],
          [-0.55, 2.95, 0.55],
          [0.38, 3.55, 0.42],
        ].map((p, i) => (
          <mesh key={i} position={p as V3} scale={[0.75, 1.25, 0.75]} castShadow>
            <icosahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color="#8a5a2b" roughness={0.9} flatShading />
          </mesh>
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 8. Beringin — batang raksasa, akar papan + akar gantung, kanopi sangat lebar */
/* ------------------------------------------------------------------ */
export const BanyanTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0 }) => {
  const bark = useBark('#7a6a55', '#4c4033', '#a08b6d');
  const hanging = useMemo(() => canopyPoints(16, [0, 3.1, 0], [2.08, 0.25, 1.45], 9090), []);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {/* akar papan */}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.48, 0.42, Math.sin(a) * 0.48]}
            rotation={[0, -a, Math.cos(a) * 0.32]}
            scale={[1, 1, 0.32]}
            castShadow
            receiveShadow
          >
            <coneGeometry args={[0.34, 1.05, 8]} />
            <meshStandardMaterial map={bark} roughness={0.95} />
          </mesh>
        );
      })}
      <Trunk height={2.35} radiusBottom={0.52} radiusTop={0.34} map={bark} />
      <Branch from={[0, 1.95, 0]} to={[-1.92, 3.05, 0.4]} radiusFrom={0.24} radiusTo={0.09} map={bark} />
      <Branch from={[0, 2.1, 0]} to={[1.96, 3.15, -0.28]} radiusFrom={0.23} radiusTo={0.09} map={bark} />
      <Branch from={[0, 2.25, 0]} to={[0.25, 3.55, 0.85]} radiusFrom={0.19} radiusTo={0.08} map={bark} />
      <Branch from={[0, 2.0, 0]} to={[-0.55, 3.25, -0.95]} radiusFrom={0.18} radiusTo={0.08} map={bark} />
      <Clusters
        squash={[1.24, 0.72, 1.1]}
        items={[
          [0, 3.72, 0, 1.22, '#1e5c33'],
          [-1.55, 3.42, 0.35, 0.88, '#277544'],
          [1.58, 3.5, -0.22, 0.9, '#1e5c33'],
          [0.3, 3.42, 0.95, 0.8, '#2f8a4e'],
          [-0.55, 3.5, -0.95, 0.78, '#17492a'],
          [-0.72, 4.28, 0.18, 0.8, '#2f8a4e'],
          [0.78, 4.34, -0.08, 0.78, '#3a9c59'],
          [0, 4.68, 0.1, 0.68, '#47ad66'],
        ]}
      />
      {/* akar gantung */}
      {hanging.map((p, i) => (
        <Branch
          key={i}
          from={p}
          to={[p[0] + (i % 3 - 1) * 0.06, 1.15 + (i % 4) * 0.34, p[2]]}
          radiusFrom={0.04}
          radiusTo={0.026}
          color="#a68b64"
        />
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 9. Jambu Air — daun mengilap hijau tua, buah lonceng merah muda mengilap */
/* ------------------------------------------------------------------ */
export const WaterAppleTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#8a6a4a', '#5a4030', '#b08c62');
  const fruit = useMemo(() => canopyPoints(24, [0, 2.95, 0], [1.18, 0.72, 0.9], 31337), []);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <Roots map={bark} spread={0.42} />
      <Trunk height={1.85} radiusBottom={0.26} radiusTop={0.16} map={bark} lean={0.04} />
      <Branch from={[0.05, 1.45, 0]} to={[-1.1, 2.4, 0.23]} radiusFrom={0.12} radiusTo={0.05} map={bark} />
      <Branch from={[0.07, 1.55, 0]} to={[1.14, 2.5, -0.14]} radiusFrom={0.12} radiusTo={0.05} map={bark} />
      <Branch from={[0.08, 1.7, 0]} to={[0.12, 2.85, 0.55]} radiusFrom={0.1} radiusTo={0.045} map={bark} />
      <Clusters
        squash={[1.08, 0.92, 1.02]}
        items={[
          [0, 3.2, 0, 0.95, '#17603a'],
          [-0.9, 2.92, 0.24, 0.7, '#1f7a48'],
          [0.92, 3.0, -0.14, 0.72, '#17603a'],
          [0.18, 2.9, 0.78, 0.64, '#289155'],
          [-0.3, 2.95, -0.74, 0.62, '#12502f'],
          [-0.45, 3.78, 0.14, 0.62, '#289155'],
          [0.5, 3.82, -0.06, 0.6, '#33a364'],
          [0, 4.12, 0.06, 0.52, '#41b374'],
        ]}
      />
      {showFruit &&
        fruit.map((p, i) => (
          <group key={i} position={[p[0], p[1] - 0.14, p[2]]}>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.011, 0.011, 0.16, 5]} />
              <meshStandardMaterial color="#4a6741" roughness={0.9} />
            </mesh>
            <mesh rotation={[Math.PI, 0, 0]} castShadow>
              <coneGeometry args={[0.14, 0.32, 14]} />
              <meshStandardMaterial
                color={i % 3 === 0 ? '#f6a5b8' : i % 3 === 1 ? '#ef7d9b' : '#e75480'}
                roughness={0.32}
              />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <sphereGeometry args={[0.075, 12, 10]} />
              <meshStandardMaterial color="#f6a5b8" roughness={0.35} />
            </mesh>
          </group>
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 10. Flamboyan — payung lebar, bunga oranye-merah menyala, polong panjang */
/* ------------------------------------------------------------------ */
export const FlamboyantTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#6e5138', '#42301f', '#93714e');
  const pods = useMemo(() => canopyPoints(10, [0, 3.05, 0], [1.55, 0.3, 1.15], 60606), []);
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      <Roots map={bark} spread={0.5} />
      <Trunk height={2.05} radiusBottom={0.3} radiusTop={0.18} map={bark} />
      <Branch from={[0, 1.65, 0]} to={[-1.86, 2.8, 0.34]} radiusFrom={0.15} radiusTo={0.06} map={bark} />
      <Branch from={[0, 1.78, 0]} to={[1.88, 2.9, -0.23]} radiusFrom={0.15} radiusTo={0.06} map={bark} />
      <Branch from={[0, 1.9, 0]} to={[0.2, 3.15, 0.95]} radiusFrom={0.12} radiusTo={0.05} map={bark} />
      <Branch from={[0, 1.8, 0]} to={[-0.45, 3.05, -0.95]} radiusFrom={0.12} radiusTo={0.05} map={bark} />
      {/* lapisan daun hijau di bawah bunga */}
      <Clusters
        squash={[1.3, 0.52, 1.14]}
        items={[
          [0, 3.32, 0, 1.12, '#2c7a3f'],
          [-1.5, 3.08, 0.3, 0.8, '#35914c'],
          [1.52, 3.16, -0.2, 0.82, '#2c7a3f'],
          [0.22, 3.12, 0.98, 0.72, '#3fa35a'],
          [-0.45, 3.14, -0.95, 0.7, '#256b36'],
        ]}
      />
      {/* lapisan bunga oranye-merah di atasnya */}
      <Clusters
        squash={[1.28, 0.46, 1.12]}
        items={[
          [0, 3.66, 0, 1.02, '#e4572e'],
          [-1.42, 3.42, 0.3, 0.74, '#f0652f'],
          [1.44, 3.5, -0.18, 0.76, '#d94f26'],
          [0.22, 3.46, 0.92, 0.66, '#f2784b'],
          [-0.42, 3.48, -0.88, 0.64, '#e4572e'],
          [-0.55, 3.98, 0.12, 0.62, '#f2784b'],
          [0.6, 4.02, -0.05, 0.6, '#f0652f'],
          [0, 4.24, 0.05, 0.52, '#f58a5c'],
        ]}
      />
      {showFruit &&
        pods.map((p, i) => (
          <mesh
            key={i}
            position={[p[0], p[1] - 0.42, p[2] + 0.38]}
            rotation={[0.12, 0, (i % 3 - 1) * 0.16]}
            castShadow
          >
            <capsuleGeometry args={[0.055, 0.62, 4, 8]} />
            <meshStandardMaterial color="#5d4037" roughness={0.85} />
          </mesh>
        ))}
    </group>
  );
};

export const TREE_CATALOG = [
  { id: 'rambutan', name: 'Rambutan Raksasa', note: 'Batang besar, kanopi lebar berdaun detail', Component: RambutanTree, scale: 0.78 },
  { id: 'mangga', name: 'Mangga', note: 'Kanopi oval sangat lebar, daun berlapis detail', Component: MangoTree, scale: 0.82 },
  { id: 'kelapa', name: 'Kelapa', note: 'Pelepah menyirip detail, batang melengkung', Component: CoconutTree, scale: 0.84 },
  { id: 'pisang', name: 'Pisang', note: 'Daun lebar berurat, menyebar rapi, ada anakan', Component: BananaTree, scale: 1.05 },
  { id: 'bambu', name: 'Rumpun Bambu', note: 'Batang beruas, daun tipis berlapis, ada rebung', Component: BambooTree, scale: 0.8 },
  { id: 'ketapang', name: 'Ketapang', note: 'Daun payung bertingkat, tepi berumpun detail', Component: KetapangTree, scale: 0.8 },
  { id: 'pinus', name: 'Pinus', note: 'Tajuk kerucut lebar, jarum berlapis rapat', Component: PineTree, scale: 0.74 },
  { id: 'beringin', name: 'Beringin', note: 'Akar gantung, kanopi sangat lebar berdaun detail', Component: BanyanTree, scale: 0.72 },
  { id: 'jambu-air', name: 'Jambu Air', note: 'Kanopi lebar, daun mengilap berumpun detail', Component: WaterAppleTree, scale: 0.82 },
  { id: 'flamboyan', name: 'Flamboyan', note: 'Payung sangat lebar, bunga oranye-merah berumpun', Component: FlamboyantTree, scale: 0.76 },
] as const;
