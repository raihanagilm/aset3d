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
/* Daun satuan instanced untuk Kelapa, Pisang, dan Bambu               */
/* ------------------------------------------------------------------ */
interface LeafInstance {
  pos: V3;
  scale: V3;
  quaternion: THREE.Quaternion;
  color: THREE.Color;
}

function leafInstance(
  pos: V3,
  tipDirection: V3,
  roll: number,
  width: number,
  length: number,
  color: string,
  lightness = 0,
): LeafInstance {
  const tip = new THREE.Vector3(...tipDirection).normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    tip,
  );
  quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(tip, roll));
  return {
    pos,
    scale: [width, length, 1],
    quaternion,
    color: new THREE.Color(color).offsetHSL(0, 0.03, lightness),
  };
}

const LeafInstances: React.FC<{ leaves: LeafInstance[] }> = ({ leaves }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => leafGeometry(), []);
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

/* ------------------------------------------------------------------ */
/* 3. Kelapa — batang melengkung beruas, pelepah berlapis menyirip rapat */
/* ------------------------------------------------------------------ */
export const CoconutTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const bark = useBark('#8a7355', '#5d4a33', '#b39a72');
  const crown: V3 = [0.52, 3.78, 0];

  const fronds = useMemo(() => {
    const layers = [
      { count: 4, lift: 0.62, droop: 0.55, length: 2.05, offset: 0.2 },
      { count: 5, lift: 0.34, droop: 0.95, length: 2.3, offset: 0.75 },
      { count: 4, lift: 0.05, droop: 1.35, length: 2.15, offset: 0.45 },
    ];
    const out: Array<{ points: V3[]; angle: number; length: number }> = [];
    layers.forEach((layer) => {
      for (let i = 0; i < layer.count; i++) {
        const angle = (i / layer.count) * Math.PI * 2 + layer.offset;
        const dir: V3 = [Math.cos(angle), 0, Math.sin(angle)];
        const points: V3[] = [];
        for (let s = 0; s <= 4; s++) {
          const t = s / 4;
          points.push([
            crown[0] + dir[0] * layer.length * t,
            crown[1] + layer.lift * Math.sin(t * Math.PI * 0.72) - layer.droop * t * t,
            crown[2] + dir[2] * layer.length * t,
          ]);
        }
        out.push({ points, angle, length: layer.length });
      }
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leaflets = useMemo(() => {
    const out: LeafInstance[] = [];
    fronds.forEach((frond, fi) => {
      const dir: V3 = [Math.cos(frond.angle), 0, Math.sin(frond.angle)];
      const side: V3 = [-Math.sin(frond.angle), 0, Math.cos(frond.angle)];
      for (let k = 2; k <= 15; k++) {
        const t = k / 15;
        // titik di kurva pelepah (interpolasi antar titik tulang pelepah)
        const seg = Math.min(3, Math.floor(t * 4));
        const local = t * 4 - seg;
        const a = frond.points[seg];
        const b = frond.points[seg + 1];
        const base: V3 = [
          a[0] + (b[0] - a[0]) * local,
          a[1] + (b[1] - a[1]) * local,
          a[2] + (b[2] - a[2]) * local,
        ];
        [-1, 1].forEach((s) => {
          const len = 0.62 * (1 - t * 0.38);
          out.push(
            leafInstance(
              [
                base[0] + side[0] * s * len * 0.32,
                base[1] - 0.04 - t * 0.08,
                base[2] + side[2] * s * len * 0.32,
              ],
              [
                dir[0] * 0.62 + side[0] * s * 0.95,
                -0.32 - t * 0.42,
                dir[2] * 0.62 + side[2] * s * 0.95,
              ],
              s * 0.5,
              0.15,
              len,
              (k + fi) % 3 === 0 ? '#2f9e44' : (k + fi) % 3 === 1 ? '#37b24d' : '#40c057',
              ((k % 4) - 1.5) * 0.016,
            ),
          );
        });
      }
      // ujung pelepah
      const tipPoint = frond.points[4];
      out.push(
        leafInstance(
          tipPoint,
          [dir[0], -0.75, dir[2]],
          0,
          0.14,
          0.5,
          '#40c057',
        ),
      );
    });
    // daun tombak tegak di tengah mahkota
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.5;
      out.push(
        leafInstance(
          [crown[0] + Math.cos(a) * 0.16, crown[1] + 0.42, crown[2] + Math.sin(a) * 0.16],
          [Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42],
          a,
          0.3,
          0.95,
          '#69db7c',
          0.03,
        ),
      );
    }
    return out;
  }, [fronds]);

  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {/* pangkal melebar */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.34, 0.34, 12]} />
        <meshStandardMaterial map={bark} roughness={0.95} />
      </mesh>
      {/* batang melengkung beruas */}
      {Array.from({ length: 8 }, (_, i) => {
        const t0 = i / 8;
        const t1 = (i + 1) / 8;
        const bend = (t: number) => Math.sin(t * 1.25) * 0.55;
        return (
          <group key={i}>
            <Branch
              from={[bend(t0), t0 * 3.7, 0]}
              to={[bend(t1), t1 * 3.7, 0]}
              radiusFrom={0.2 - t0 * 0.075}
              radiusTo={0.2 - t1 * 0.075}
              map={bark}
            />
            <mesh position={[bend(t1), t1 * 3.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.195 - t1 * 0.075, 0.022, 7, 16]} />
              <meshStandardMaterial color="#6d5940" roughness={0.95} />
            </mesh>
          </group>
        );
      })}
      {/* tulang pelepah */}
      {fronds.map((frond, fi) => (
        <group key={fi}>
          {frond.points.slice(0, 4).map((point, s) => (
            <Branch
              key={s}
              from={point}
              to={frond.points[s + 1]}
              radiusFrom={0.045 - s * 0.009}
              radiusTo={0.036 - s * 0.009}
              color="#5c8a3a"
            />
          ))}
        </group>
      ))}
      <LeafInstances leaves={leaflets} />
      {showFruit &&
        [
          [-0.2, -0.24, 0.14],
          [0.16, -0.28, 0.1],
          [0, -0.34, -0.16],
          [-0.08, -0.18, -0.2],
          [0.24, -0.16, -0.08],
        ].map((p, i) => (
          <mesh
            key={i}
            position={[crown[0] + p[0], crown[1] + p[1], crown[2] + p[2]]}
            castShadow
          >
            <sphereGeometry args={[0.17, 14, 12]} />
            <meshStandardMaterial color={i % 2 ? '#6a994e' : '#588157'} roughness={0.7} />
          </mesh>
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 4. Pisang — tangkai daun, helaian lebar melengkung menjuntai berurat */
/* ------------------------------------------------------------------ */
let bananaLeafCache: THREE.BufferGeometry | null = null;
function bananaLeafGeometry(): THREE.BufferGeometry {
  if (bananaLeafCache) return bananaLeafCache;
  const geo = new THREE.PlaneGeometry(2.2, 0.92, 20, 6);
  geo.rotateX(-Math.PI / 2); // x = panjang daun, z = lebar daun, y = tinggi
  geo.translate(1.1, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = x / 2.2;
    let z = pos.getZ(i);
    // helaian sempit di pangkal, lebar di tengah, meruncing di ujung
    const widthProfile = Math.sin(Math.min(1, 0.1 + t * 0.96) * Math.PI) ** 0.5;
    z *= Math.max(0.08, widthProfile);
    // naik melengkung lalu ujungnya menjuntai, lipatan V, tepi bergelombang
    const y =
      Math.sin(t * Math.PI * 0.78) * 0.58 -
      t * t * 1.02 -
      Math.abs(z) * 0.34 +
      Math.sin(x * 7) * 0.028 * (Math.abs(z) / 0.46);
    pos.setZ(i, z);
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  bananaLeafCache = geo;
  return geo;
}

const BananaLeaf: React.FC<{
  angle: number;
  pitch: number;
  roll: number;
  color: string;
  length?: number;
}> = ({ angle, pitch, roll, color, length = 1 }) => {
  const geometry = useMemo(() => bananaLeafGeometry(), []);
  const bladeY = (x: number) => {
    const t = x / 2.2;
    return Math.sin(t * Math.PI * 0.78) * 0.58 - t * t * 1.02 + 0.014;
  };
  return (
    <group rotation={[0, angle, 0]}>
      <group rotation={[roll, 0, pitch]} scale={[length, length, length]}>
        {/* tangkai daun tebal dari mahkota ke helaian */}
        <Branch from={[0, 0, 0]} to={[0.34, 0.16, 0]} radiusFrom={0.055} radiusTo={0.045} color="#7fae35" />
        <Branch from={[0.34, 0.16, 0]} to={[0.62, 0.24, 0]} radiusFrom={0.045} radiusTo={0.034} color="#8fbc42" />
        {/* helaian daun */}
        <mesh geometry={geometry} position={[0.58, 0.24, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={0.74} side={THREE.DoubleSide} />
        </mesh>
        {/* tulang daun tengah mengikuti lengkung helaian */}
        {[0, 0.55, 1.1, 1.65].map((x, i) => (
          <Branch
            key={i}
            from={[0.58 + x, 0.24 + bladeY(x), 0]}
            to={[0.58 + x + 0.57, 0.24 + bladeY(x + 0.57), 0]}
            radiusFrom={0.032 - i * 0.006}
            radiusTo={0.026 - i * 0.006}
            color="#9cc653"
          />
        ))}
        {/* urat menyamping ke tepi helaian */}
        {[0.35, 0.7, 1.05, 1.4, 1.75].map((x, i) =>
          [-1, 1].map((side) => (
            <Branch
              key={`${i}-${side}`}
              from={[0.58 + x, 0.24 + bladeY(x), 0]}
              to={[0.58 + x + 0.2, 0.24 + bladeY(x + 0.2) - 0.12, side * 0.36]}
              radiusFrom={0.01}
              radiusTo={0.005}
              color="#b5d96b"
            />
          )),
        )}
      </group>
    </group>
  );
};

export const BananaTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0, showFruit = false }) => {
  const leaves: Array<{ angle: number; pitch: number; roll: number; color: string; length: number }> = [
    { angle: 0.15, pitch: 0.52, roll: 0.1, color: '#5cbf3f', length: 1.0 },
    { angle: 1.05, pitch: 0.22, roll: -0.14, color: '#4cae35', length: 1.06 },
    { angle: 1.95, pitch: 0.66, roll: 0.06, color: '#6cc74a', length: 0.94 },
    { angle: 2.85, pitch: 0.12, roll: 0.16, color: '#55b83a', length: 1.08 },
    { angle: 3.8, pitch: 0.44, roll: -0.1, color: '#5cbf3f', length: 0.98 },
    { angle: 4.7, pitch: 0.28, roll: 0.12, color: '#4cae35', length: 1.04 },
    { angle: 5.6, pitch: 0.76, roll: -0.05, color: '#74cc52', length: 0.9 },
  ];
  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {/* gundukan tanah dan bonggol akar di pangkal */}
      <mesh position={[0, 0.045, 0]} receiveShadow>
        <cylinderGeometry args={[0.52, 0.62, 0.09, 16]} />
        <meshStandardMaterial color="#7a5a3a" roughness={1} />
      </mesh>
      <mesh position={[0, 0.16, 0]} scale={[1, 0.62, 1]} castShadow receiveShadow>
        <sphereGeometry args={[0.38, 16, 12]} />
        <meshStandardMaterial color="#6d9a35" roughness={0.92} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.35;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.36, 0.09, Math.sin(a) * 0.36]}
            scale={[1.25, 0.55, 0.8]}
            rotation={[0, -a, 0]}
            castShadow
          >
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color="#7a9a3a" roughness={0.95} />
          </mesh>
        );
      })}
      {/* inti batang semu, sedikit menggembung di tengah */}
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.29, 0.36, 0.85, 15]} />
        <meshStandardMaterial color="#7fae35" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.225, 0.295, 0.78, 15]} />
        <meshStandardMaterial color="#86b83e" roughness={0.86} />
      </mesh>
      <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.235, 0.34, 15]} />
        <meshStandardMaterial color="#8fbc42" roughness={0.84} />
      </mesh>
      {/* pelepah membungkus berlapis: panel melengkung tumpang tindih,
          tinggi dan warna beda-beda, jahitan vertikalnya terbaca */}
      {[
        { a: 0.3, h: 1.86, r: 0.265, c: '#9cc653' },
        { a: 1.35, h: 1.62, r: 0.285, c: '#74a12e' },
        { a: 2.4, h: 1.78, r: 0.272, c: '#a9c94c' },
        { a: 3.45, h: 1.5, r: 0.3, c: '#86b83e' },
        { a: 4.5, h: 1.82, r: 0.268, c: '#7fae35' },
        { a: 5.55, h: 1.58, r: 0.29, c: '#b5cc6b' },
      ].map((panel, i) => (
        <group key={i}>
          <mesh
            position={[0, 0.18 + panel.h / 2, 0]}
            rotation={[0, panel.a, 0]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry
              args={[panel.r - 0.055, panel.r + 0.045, panel.h, 12, 1, true, 0, 1.72]}
            />
            <meshStandardMaterial color={panel.c} roughness={0.86} side={THREE.DoubleSide} />
          </mesh>
          {/* tepi pelepah yang menonjol sebagai jahitan vertikal */}
          <Branch
            from={[
              Math.sin(panel.a) * (panel.r + 0.05),
              0.22,
              Math.cos(panel.a) * (panel.r + 0.05),
            ]}
            to={[
              Math.sin(panel.a) * (panel.r - 0.045),
              0.18 + panel.h,
              Math.cos(panel.a) * (panel.r - 0.045),
            ]}
            radiusFrom={0.02}
            radiusTo={0.014}
            color="#5d8a2e"
          />
        </group>
      ))}
      {/* bekas pelepah tua melingkar di batang */}
      {[
        { y: 0.58, r: 0.345 },
        { y: 1.02, r: 0.305 },
        { y: 1.44, r: 0.268 },
      ].map((ring, i) => (
        <mesh key={i} position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[ring.r, 0.016, 7, 24]} />
          <meshStandardMaterial color="#c2d97a" roughness={0.9} />
        </mesh>
      ))}
      {/* pelepah tua kering mengelupas di bagian bawah */}
      {[
        { a: 0.9, tilt: 0.5 },
        { a: 3.9, tilt: 0.42 },
      ].map((peel, i) => (
        <mesh
          key={i}
          position={[Math.sin(peel.a) * 0.34, 0.42, Math.cos(peel.a) * 0.34]}
          rotation={[Math.cos(peel.a) * peel.tilt, peel.a, -Math.sin(peel.a) * peel.tilt]}
          castShadow
        >
          <cylinderGeometry args={[0.2, 0.26, 0.62, 9, 1, true, 0, 1.5]} />
          <meshStandardMaterial color="#b59a5a" roughness={0.96} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* leher mahkota tempat tangkai daun keluar */}
      <mesh position={[0, 1.96, 0]} scale={[1, 0.72, 1]} castShadow>
        <sphereGeometry args={[0.24, 15, 12]} />
        <meshStandardMaterial color="#9cc653" roughness={0.82} />
      </mesh>
      {leaves.map((leaf, i) => (
        <mesh
          key={i}
          position={[
            Math.cos(leaf.angle) * 0.17,
            i < 4 ? 1.94 : 2.06,
            -Math.sin(leaf.angle) * 0.17,
          ]}
          rotation={[Math.sin(leaf.angle) * 0.7, 0, -Math.cos(leaf.angle) * 0.7]}
          castShadow
        >
          <capsuleGeometry args={[0.055, 0.16, 4, 9]} />
          <meshStandardMaterial color="#a9c94c" roughness={0.8} />
        </mesh>
      ))}
      {/* mahkota daun dua lapis ketinggian */}
      <group position={[0, 1.9, 0]}>
        {leaves.slice(0, 4).map((leaf, i) => (
          <BananaLeaf key={i} {...leaf} />
        ))}
      </group>
      <group position={[0, 2.04, 0]}>
        {leaves.slice(4).map((leaf, i) => (
          <BananaLeaf key={i} {...leaf} />
        ))}
        {/* daun muda masih menggulung tegak di tengah */}
        <mesh position={[0.05, 0.42, 0]} rotation={[0, 0, -0.16]} castShadow>
          <capsuleGeometry args={[0.075, 0.72, 5, 10]} />
          <meshStandardMaterial color="#7ed957" roughness={0.7} />
        </mesh>
        <BananaLeaf angle={0.65} pitch={0.92} roll={0} color="#7ed957" length={0.68} />
      </group>
      {showFruit && (
        <group position={[0.46, 1.78, 0.32]}>
          <Branch from={[-0.46, 0.26, -0.32]} to={[0, 0, 0]} radiusFrom={0.05} radiusTo={0.04} color="#7a9a2e" />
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
      <group position={[-0.78, 0, 0.48]} scale={0.52}>
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.15, 0.24, 1.25, 11]} />
          <meshStandardMaterial color="#86b83e" roughness={0.85} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.64, 0]} rotation={[0, i * 2.1, 0]} castShadow>
            <cylinderGeometry args={[0.19, 0.26, 1.18, 9, 1, true, 0, 1.9]} />
            <meshStandardMaterial
              color={['#9cc653', '#7fae35', '#8fbc42'][i]}
              roughness={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
        {[0.45, 0.85].map((y, i) => (
          <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.225 - i * 0.025, 0.018, 7, 18]} />
            <meshStandardMaterial color="#c2d97a" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, 1.28, 0]} scale={[1, 0.72, 1]} castShadow>
          <sphereGeometry args={[0.2, 13, 10]} />
          <meshStandardMaterial color="#9cc653" roughness={0.82} />
        </mesh>
        <group position={[0, 1.26, 0]}>
          <BananaLeaf angle={0.4} pitch={0.55} roll={0.08} color="#69c24a" length={0.92} />
          <BananaLeaf angle={2.2} pitch={0.28} roll={-0.12} color="#55bb3a" length={1.0} />
          <BananaLeaf angle={4.1} pitch={0.48} roll={0.05} color="#74cc52" length={0.88} />
          <BananaLeaf angle={5.5} pitch={0.85} roll={0} color="#7ed957" length={0.66} />
        </group>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Rumpun Bambu — batang rapat beruas, cabang berdaun menjuntai      */
/* ------------------------------------------------------------------ */
export const BambooTree: React.FC<TreeProps> = ({ position, scale = 1, rotationY = 0 }) => {
  const culms = useMemo(
    () =>
      [
        { x: 0, z: 0, h: 4.6, lean: 0.02, r: 0.1, c: '#5da244' },
        { x: -0.42, z: 0.2, h: 4.2, lean: -0.08, r: 0.09, c: '#6cb04c' },
        { x: 0.44, z: 0.16, h: 4.4, lean: 0.09, r: 0.095, c: '#4f9440' },
        { x: -0.28, z: -0.36, h: 3.9, lean: -0.05, r: 0.085, c: '#7ab648' },
        { x: 0.34, z: -0.38, h: 4.05, lean: 0.06, r: 0.088, c: '#8fbc4a' },
        { x: 0.02, z: 0.52, h: 3.55, lean: 0.11, r: 0.08, c: '#a8c256' },
        { x: -0.66, z: -0.12, h: 3.4, lean: -0.13, r: 0.078, c: '#5da244' },
        { x: 0.68, z: -0.08, h: 3.65, lean: 0.14, r: 0.08, c: '#69b455' },
        { x: -0.14, z: 0.34, h: 4.35, lean: -0.03, r: 0.09, c: '#64a848' },
        { x: 0.18, z: -0.2, h: 4.5, lean: 0.04, r: 0.092, c: '#57a047' },
        { x: -0.52, z: 0.44, h: 3.15, lean: -0.1, r: 0.072, c: '#7ab648' },
      ] as const,
    [],
  );

  const leaves = useMemo(() => {
    const out: LeafInstance[] = [];
    culms.forEach((culm, ci) => {
      const topX = culm.x + Math.sin(culm.lean) * culm.h;
      [0.52, 0.66, 0.8, 0.92, 1].forEach((t, level) => {
        const y = culm.h * t;
        const cx = culm.x + Math.sin(culm.lean) * y;
        const count = level === 4 ? 9 : 13;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + ci * 0.9 + level * 0.7;
          const reach = 0.34 + ((i * 29 + level * 11) % 10) / 26;
          out.push(
            leafInstance(
              [
                cx + Math.cos(a) * reach,
                y + 0.08 - ((i * 17) % 10) / 42,
                culm.z + Math.sin(a) * reach,
              ],
              [Math.cos(a) * 0.9, -0.55 - level * 0.08, Math.sin(a) * 0.9],
              a,
              0.13,
              0.52 + ((i * 23) % 10) / 55,
              (i + level) % 3 === 0 ? '#4e9a47' : (i + level) % 3 === 1 ? '#5da854' : '#74bd5e',
              ((i % 4) - 1.5) * 0.018,
            ),
          );
        }
      });
      // pucuk daun tegak
      out.push(
        leafInstance(
          [topX, culm.h + 0.16, culm.z],
          [culm.lean * 2, 1, 0],
          ci,
          0.16,
          0.55,
          '#84c96a',
          0.03,
        ),
      );
    });
    return out;
  }, [culms]);

  return (
    <group position={position} scale={scale} rotation={[0, rotationY, 0]}>
      {culms.map((culm, ci) => (
        <group key={ci} position={[culm.x, 0, culm.z]} rotation={[0, 0, -culm.lean]}>
          <mesh position={[0, culm.h / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[culm.r * 0.72, culm.r, culm.h, 11]} />
            <meshStandardMaterial color={culm.c} roughness={0.58} />
          </mesh>
          {Array.from({ length: Math.floor(culm.h / 0.56) }, (_, i) => (
            <mesh key={i} position={[0, 0.56 * (i + 1), 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[culm.r * (1 - (i + 1) * 0.035), 0.02, 7, 15]} />
              <meshStandardMaterial color="#e3edaa" roughness={0.72} />
            </mesh>
          ))}
          {/* cabang kecil di ruas atas */}
          {[0.66, 0.8, 0.92].map((t, bi) => {
            const a = ci * 1.3 + bi * 2.2;
            return (
              <Branch
                key={bi}
                from={[0, culm.h * t, 0]}
                to={[Math.cos(a) * 0.42, culm.h * t + 0.16, Math.sin(a) * 0.42]}
                radiusFrom={0.026}
                radiusTo={0.012}
                color="#6d9a44"
              />
            );
          })}
        </group>
      ))}
      <LeafInstances leaves={leaves} />
      {/* rebung muda berlapis seludang */}
      {[
        { x: 0.86, z: 0.5, h: 0.72, r: 0.17 },
        { x: -0.92, z: 0.46, h: 0.52, r: 0.14 },
        { x: 0.3, z: 0.78, h: 0.42, r: 0.12 },
      ].map((shoot, i) => (
        <group key={i} position={[shoot.x, 0, shoot.z]}>
          <mesh position={[0, shoot.h / 2, 0]} castShadow>
            <coneGeometry args={[shoot.r, shoot.h, 11]} />
            <meshStandardMaterial color="#b5cc6b" roughness={0.8} />
          </mesh>
          {[0.3, 0.55, 0.78].map((t, ri) => (
            <mesh key={ri} position={[0, shoot.h * t, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[shoot.r * (1 - t * 0.72), 0.018, 7, 14]} />
              <meshStandardMaterial color="#8a6a42" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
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
  { id: 'kelapa', name: 'Kelapa', note: 'Pelepah berlapis menyirip rapat, batang beruas', Component: CoconutTree, scale: 0.8 },
  { id: 'pisang', name: 'Pisang', note: 'Daun lebar melengkung berurat, ada anakan', Component: BananaTree, scale: 0.88 },
  { id: 'bambu', name: 'Rumpun Bambu', note: 'Rumpun rapat beruas, daun menjuntai, ada rebung', Component: BambooTree, scale: 0.8 },
  { id: 'ketapang', name: 'Ketapang', note: 'Daun payung bertingkat, tepi berumpun detail', Component: KetapangTree, scale: 0.8 },
  { id: 'pinus', name: 'Pinus', note: 'Tajuk kerucut lebar, jarum berlapis rapat', Component: PineTree, scale: 0.74 },
  { id: 'beringin', name: 'Beringin', note: 'Akar gantung, kanopi sangat lebar berdaun detail', Component: BanyanTree, scale: 0.72 },
  { id: 'jambu-air', name: 'Jambu Air', note: 'Kanopi lebar, daun mengilap berumpun detail', Component: WaterAppleTree, scale: 0.82 },
  { id: 'flamboyan', name: 'Flamboyan', note: 'Payung sangat lebar, bunga oranye-merah berumpun', Component: FlamboyantTree, scale: 0.76 },
] as const;
