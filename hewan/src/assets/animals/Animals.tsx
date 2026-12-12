import React, { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Aset hewan Kebun Raka Baru, buatan baru.
 * Tiap hewan punya 3 varian: jantan, betina, anakan.
 * Badan dan kepala dibentuk dengan loft penampang halus, leher/tanduk/ekor
 * dengan tabung meruncing mengikuti kurva, permukaan diberi tekstur
 * prosedural (corak kulit, serat bulu, ikal wol, sisik bulu unggas).
 * Hewan menghadap ke +X, kaki menapak di y=0.
 */
export type AnimalVariant = 'jantan' | 'betina' | 'anakan';

export interface AnimalProps {
  position?: [number, number, number];
  scale?: number;
  rotationY?: number;
  variant?: AnimalVariant;
}

type V3 = [number, number, number];

/* ------------------------------------------------------------------ */
/* Tekstur prosedural                                                  */
/* ------------------------------------------------------------------ */
function makeTexture(
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat: [number, number] = [2, 2],
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const rand = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

/** Kulit bercorak belang organik. */
function patchTexture(base: string, patch: string, seed = 7): THREE.CanvasTexture {
  return makeTexture((ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    const r = rand(seed);
    ctx.fillStyle = patch;
    for (let i = 0; i < 16; i++) {
      const cx = r() * size;
      const cy = r() * size;
      const radius = 45 + r() * 95;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.35) {
        const wobble = radius * (0.72 + r() * 0.5);
        const x = cx + Math.cos(a) * wobble;
        const y = cy + Math.sin(a) * wobble * 0.78;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    // serat bulu halus
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = '#000000';
    for (let i = 0; i < 2600; i++) {
      const x = r() * size;
      const y = r() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3, y + 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, [1.6, 1.2]);
}

/** Serat bulu memanjang. */
function furTexture(base: string, streak: string, seed = 11): THREE.CanvasTexture {
  return makeTexture((ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    const r = rand(seed);
    for (let i = 0; i < 5200; i++) {
      const x = r() * size;
      const y = r() * size;
      const len = 14 + r() * 30;
      ctx.globalAlpha = 0.1 + r() * 0.22;
      ctx.strokeStyle = r() > 0.45 ? streak : '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y + len / 2, x + (r() - 0.5) * 6, y + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, [2.4, 1.6]);
}

/** Ikal wol rapat. */
function woolTexture(base: string, shade: string): THREE.CanvasTexture {
  return makeTexture((ctx, size) => {
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
    const r = rand(23);
    for (let i = 0; i < 900; i++) {
      const x = r() * size;
      const y = r() * size;
      const radius = 9 + r() * 15;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = shade;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.62, r() * 3, r() * 3 + 3.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, [3, 2.2]);
}

/** Sisik bulu unggas berbaris. */
function featherTexture(base: string, edge: string, seed = 31): THREE.CanvasTexture {
  return makeTexture((ctx, size) => {
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, size, size);
    const r = rand(seed);
    const w = 58;
    const h = 44;
    for (let row = -1; row < size / h + 1; row++) {
      for (let col = -1; col < size / w + 1; col++) {
        const x = col * w + (row % 2) * w * 0.5;
        const y = row * h;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w * 0.54, h * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = edge;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w * 0.54, h * 0.62, 0, 0.25, Math.PI - 0.25);
        ctx.stroke();
        // garis tengah bulu
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y + 4);
        ctx.lineTo(x + w / 2 + (r() - 0.5) * 4, y + h - 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }, [1.7, 1.3]);
}

/* ------------------------------------------------------------------ */
/* Geometri loft dan tabung meruncing                                  */
/* ------------------------------------------------------------------ */
interface Section {
  x: number;
  y: number;
  z?: number;
  ry: number;
  rz: number;
}

/** Badan/kepala dari penampang elips yang menyambung halus sepanjang X. */
function loftGeometry(sections: Section[], radial = 26): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  sections.forEach((section, si) => {
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      positions.push(
        section.x,
        section.y + Math.cos(a) * section.ry,
        (section.z ?? 0) + Math.sin(a) * section.rz,
      );
      uvs.push(si / (sections.length - 1), i / radial);
    }
  });
  for (let si = 0; si < sections.length - 1; si++) {
    for (let i = 0; i < radial; i++) {
      const a = si * (radial + 1) + i;
      const b = a + radial + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const Loft: React.FC<{
  sections: Section[];
  color?: string;
  map?: THREE.Texture;
  roughness?: number;
}> = ({ sections, color = '#ffffff', map, roughness = 0.9 }) => {
  const geometry = useMemo(() => loftGeometry(sections), [sections]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={color} map={map} roughness={roughness} />
    </mesh>
  );
};

/** Tabung mengikuti kurva dengan jari-jari meruncing (leher, tanduk, ekor). */
function taperedTubeGeometry(
  points: V3[],
  radiusStart: number,
  radiusEnd: number,
  tubular = 22,
  radial = 13,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(tubular, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const point = curve.getPointAt(t);
    const radius = radiusStart + (radiusEnd - radiusStart) * t;
    const normal = frames.normals[Math.min(i, tubular)];
    const binormal = frames.binormals[Math.min(i, tubular)];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      positions.push(
        point.x + radius * (cos * normal.x + sin * binormal.x),
        point.y + radius * (cos * normal.y + sin * binormal.y),
        point.z + radius * (cos * normal.z + sin * binormal.z),
      );
      uvs.push(t, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const Tube: React.FC<{
  points: V3[];
  radiusStart: number;
  radiusEnd: number;
  color?: string;
  map?: THREE.Texture;
  roughness?: number;
}> = ({ points, radiusStart, radiusEnd, color = '#ffffff', map, roughness = 0.9 }) => {
  const geometry = useMemo(
    () => taperedTubeGeometry(points, radiusStart, radiusEnd),
    [points, radiusStart, radiusEnd],
  );
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={color} map={map} roughness={roughness} />
    </mesh>
  );
};

const Ball: React.FC<{
  position: V3;
  scale: V3;
  color?: string;
  map?: THREE.Texture;
  rotation?: V3;
  roughness?: number;
}> = ({ position, scale, color = '#ffffff', map, rotation, roughness = 0.88 }) => (
  <mesh position={position} scale={scale} rotation={rotation} castShadow receiveShadow>
    <sphereGeometry args={[1, 24, 18]} />
    <meshStandardMaterial color={color} map={map} roughness={roughness} />
  </mesh>
);

const Eye: React.FC<{ position: V3; size?: number; ring?: string; lid?: string }> = ({
  position,
  size = 0.045,
  ring,
  lid,
}) => (
  <group position={position}>
    {ring && (
      <Ball position={[0, 0, 0]} scale={[size * 1.6, size * 1.6, size * 1.6]} color={ring} roughness={0.7} />
    )}
    <Ball position={[size * 0.4, 0, 0]} scale={[size, size * 1.1, size]} color="#1d130c" roughness={0.28} />
    <Ball
      position={[size * 0.92, size * 0.48, size * 0.38]}
      scale={[size * 0.36, size * 0.36, size * 0.36]}
      color="#ffffff"
      roughness={0.2}
    />
    {lid && (
      <Ball
        position={[size * 0.25, size * 0.95, 0]}
        scale={[size * 1.25, size * 0.5, size * 1.25]}
        color={lid}
        rotation={[0, 0, -0.25]}
      />
    )}
  </group>
);

/** Bulu sehelai berbentuk daun berujung runcing dengan tulang tengah. */
let featherGeometryCache: THREE.BufferGeometry | null = null;
function featherGeometry(): THREE.BufferGeometry {
  if (featherGeometryCache) return featherGeometryCache;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.quadraticCurveTo(0.3, -0.22, 0.2, 0.16);
  shape.quadraticCurveTo(0.1, 0.4, 0, 0.54);
  shape.quadraticCurveTo(-0.1, 0.4, -0.2, 0.16);
  shape.quadraticCurveTo(-0.3, -0.22, 0, -0.5);
  const geo = new THREE.ShapeGeometry(shape, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin((y + 0.5) * Math.PI) * 0.07 - Math.abs(x) * 0.34);
  }
  geo.computeVertexNormals();
  featherGeometryCache = geo;
  return geo;
}

const Feather: React.FC<{
  position: V3;
  rotation: V3;
  length: number;
  width: number;
  color: string;
  shaft?: boolean;
}> = ({ position, rotation, length, width, color, shaft = true }) => {
  const geometry = useMemo(() => featherGeometry(), []);
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} scale={[width, length, 1]} castShadow>
        <meshStandardMaterial color={color} roughness={0.84} side={THREE.DoubleSide} />
      </mesh>
      {shaft && (
        <Tube
          points={[
            [0, -length * 0.48, 0.012],
            [0, 0, 0.03],
            [0, length * 0.5, 0.008],
          ]}
          radiusStart={0.006}
          radiusEnd={0.0025}
          color="#cbbfa5"
          roughness={0.7}
        />
      )}
    </group>
  );
};

/** Telinga berbentuk daun melengkung. */
const Ear: React.FC<{
  position: V3;
  rotation: V3;
  length: number;
  width: number;
  color: string;
  inner: string;
}> = ({ position, rotation, length, width, color, inner }) => {
  const geometry = useMemo(() => featherGeometry(), []);
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} scale={[width, length, 1]} castShadow>
        <meshStandardMaterial color={color} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometry} position={[0, -length * 0.04, 0.014]} scale={[width * 0.62, length * 0.78, 1]}>
        <meshStandardMaterial color={inner} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const HoofLeg: React.FC<{
  x: number;
  z: number;
  topY: number;
  radius: number;
  color?: string;
  map?: THREE.Texture;
  hoof: string;
  back?: boolean;
}> = ({ x, z, topY, radius, color = '#ffffff', map, hoof, back }) => (
  <group>
    {/* paha atas tebal menyatu ke badan */}
    <Ball
      position={[x, topY - radius * 0.4, z]}
      scale={[radius * (back ? 1.9 : 1.6), radius * 2.3, radius * 1.35]}
      color={color}
      map={map}
    />
    <Tube
      points={[
        [x, topY, z],
        [x + (back ? 0.05 : -0.02), topY * 0.55, z],
        [x, 0.12, z],
      ]}
      radiusStart={radius * 1.35}
      radiusEnd={radius * 0.78}
      color={color}
      map={map}
    />
    {[-1, 1].map((s) => (
      <mesh key={s} position={[x + 0.03, 0.055, z + s * radius * 0.55]} castShadow>
        <boxGeometry args={[radius * 2.3, 0.11, radius * 1.02]} />
        <meshStandardMaterial color={hoof} roughness={0.58} />
      </mesh>
    ))}
  </group>
);

const variantScale = (variant: AnimalVariant) =>
  variant === 'anakan' ? 0.55 : variant === 'jantan' ? 1.07 : 0.97;

/* ------------------------------------------------------------------ */
/* 1. Sapi — banteng berpunuk bercincin, induk berambing, pedet         */
/* ------------------------------------------------------------------ */
export const Cow: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const hide = useMemo(
    () =>
      male
        ? patchTexture('#9c6a44', '#75502f', 41)
        : patchTexture('#f3ede2', '#5a4230', 7),
    [male],
  );
  const headScale = young ? 1.3 : 1;
  const muzzle = '#df9a92';
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      {/* badan loft: dada, perut, pinggul */}
      <Loft
        map={hide}
        sections={[
          { x: -1.08, y: 1.12, ry: 0.3, rz: 0.27 },
          { x: -0.92, y: 1.1, ry: 0.52, rz: 0.46 },
          { x: -0.45, y: 1.04, ry: 0.58, rz: 0.5 },
          { x: 0.1, y: 1.03, ry: 0.57, rz: 0.49 },
          { x: 0.58, y: 1.08, ry: 0.55, rz: 0.46 },
          { x: 0.92, y: 1.16, ry: 0.44, rz: 0.38 },
          { x: 1.12, y: 1.24, ry: 0.3, rz: 0.28 },
        ]}
      />
      {/* punuk banteng */}
      {male && (
        <Ball position={[0.55, 1.56, 0]} scale={[0.36, 0.27, 0.3]} map={hide} />
      )}
      {/* leher dan gelambir */}
      <Tube
        points={[
          [0.85, 1.18, 0],
          [1.14, 1.32, 0],
          [1.34, 1.42, 0],
        ]}
        radiusStart={0.36}
        radiusEnd={0.27}
        map={hide}
      />
      <Loft
        color={male ? '#75502f' : '#e8dcc8'}
        sections={[
          { x: 0.72, y: 0.78, ry: 0.3, rz: 0.1 },
          { x: 0.95, y: 0.72, ry: 0.36, rz: 0.12 },
          { x: 1.18, y: 0.86, ry: 0.26, rz: 0.1 },
        ]}
      />
      {/* detail badan sapi: bahu, pinggul, rusuk, lipatan leher */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball position={[0.62, 1.02, side * 0.42]} scale={[0.3, 0.42, 0.14]} map={hide} />
          <Ball position={[-0.78, 1.06, side * 0.42]} scale={[0.28, 0.4, 0.14]} map={hide} />
          <Ball position={[-0.92, 1.42, side * 0.3]} scale={[0.14, 0.1, 0.1]} map={hide} />
        </group>
      ))}
      {[0.86, 1.0, 1.14].map((x, i) => (
        <mesh key={i} position={[x, 1.14 + i * 0.07, 0]} rotation={[0, Math.PI / 2, -0.45]} scale={[1, 1.08, 1]}>
          <torusGeometry args={[0.34 - i * 0.025, 0.016, 6, 26]} />
          <meshStandardMaterial color={male ? '#6d4a2c' : '#d8cdb8'} roughness={0.95} />
        </mesh>
      ))}
      {/* kepala loft menyempit ke moncong */}
      <group position={[1.42, 1.48, 0]} scale={headScale}>
        <Loft
          map={hide}
          sections={[
            { x: -0.3, y: 0.05, ry: 0.3, rz: 0.27 },
            { x: -0.05, y: 0.03, ry: 0.34, rz: 0.29 },
            { x: 0.18, y: -0.04, ry: 0.27, rz: 0.24 },
            { x: 0.38, y: -0.13, ry: 0.2, rz: 0.21 },
            { x: 0.52, y: -0.16, ry: 0.16, rz: 0.19 },
          ]}
        />
        {/* moncong dan lubang hidung */}
        <Ball position={[0.52, -0.17, 0]} scale={[0.13, 0.16, 0.2]} color={muzzle} roughness={0.58} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball position={[0.62, -0.12, side * 0.1]} scale={[0.045, 0.06, 0.055]} color="#7a3f3a" roughness={0.45} />
            <Eye position={[0.14, 0.1, side * 0.27]} size={young ? 0.06 : 0.05} lid={male ? '#65401f' : '#43301f'} />
            <Ear
              position={[-0.16, 0.14, side * 0.34]}
              rotation={[side * 1.25, 0, side * 0.35]}
              length={0.42}
              width={0.3}
              color={male ? '#8a5a3b' : '#f3ede2'}
              inner="#e8a7a0"
            />
            {/* tanduk tabung melengkung ke atas */}
            {!young && (
              <Tube
                points={[
                  [-0.08, 0.3, side * 0.2],
                  [-0.14, 0.44, side * (male ? 0.48 : 0.42)],
                  [-0.02, male ? 0.68 : 0.6, side * (male ? 0.58 : 0.5)],
                  [0.14, male ? 0.82 : 0.7, side * (male ? 0.54 : 0.46)],
                ]}
                radiusStart={0.062}
                radiusEnd={0.018}
                color="#d9c9a8"
                roughness={0.5}
              />
            )}
            {young && (
              <Tube
                points={[
                  [-0.08, 0.3, side * 0.18],
                  [-0.1, 0.42, side * 0.26],
                ]}
                radiusStart={0.05}
                radiusEnd={0.03}
                color="#d9c9a8"
                roughness={0.55}
              />
            )}
          </group>
        ))}
        <mesh position={[0.56, -0.3, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.13, 0.014, 6, 20, Math.PI]} />
          <meshStandardMaterial color="#8a4a44" roughness={0.6} />
        </mesh>
        <Ball position={[0.44, -0.34, 0]} scale={[0.14, 0.09, 0.15]} color="#df9a92" roughness={0.65} />
        {/* jambul dahi berbulu */}
        {[-0.13, -0.04, 0.05, 0.14].map((z, i) => (
          <Ball
            key={i}
            position={[0.02, 0.36, z]}
            scale={[0.16, 0.11, 0.1]}
            color={male ? '#4a2f1d' : '#43301f'}
            roughness={0.98}
          />
        ))}
        {male && (
          <mesh position={[0.6, -0.38, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.14, 0.024, 9, 22]} />
            <meshStandardMaterial color="#aab0b6" roughness={0.3} metalness={0.7} />
          </mesh>
        )}
      </group>
      <HoofLeg x={0.66} z={0.3} topY={0.84} radius={0.115} map={hide} hoof="#3d2c1c" />
      <HoofLeg x={0.66} z={-0.3} topY={0.84} radius={0.115} map={hide} hoof="#3d2c1c" />
      <HoofLeg x={-0.74} z={0.32} topY={0.88} radius={0.13} map={hide} hoof="#3d2c1c" back />
      <HoofLeg x={-0.74} z={-0.32} topY={0.88} radius={0.13} map={hide} hoof="#3d2c1c" back />
      {variant === 'betina' && (
        <group position={[-0.58, 0.5, 0]}>
          <Ball position={[0, 0, 0]} scale={[0.31, 0.25, 0.29]} color="#e3a49c" roughness={0.68} />
          {[
            [0.14, 0.13],
            [0.14, -0.13],
            [-0.14, 0.13],
            [-0.14, -0.13],
          ].map(([x, z], i) => (
            <Tube
              key={i}
              points={[
                [x, -0.16, z],
                [x, -0.34, z],
              ]}
              radiusStart={0.05}
              radiusEnd={0.036}
              color="#d98d84"
              roughness={0.68}
            />
          ))}
        </group>
      )}
      {/* ekor tabung berumbai */}
      <Tube
        points={[
          [-1.05, 1.34, 0],
          [-1.2, 0.95, 0.04],
          [-1.24, 0.55, 0.07],
          [-1.22, 0.36, 0.08],
        ]}
        radiusStart={0.055}
        radiusEnd={0.034}
        map={hide}
      />
      <Ball position={[-1.22, 0.24, 0.08]} scale={[0.09, 0.2, 0.09]} color="#3d2c1c" roughness={0.98} />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 2. Kambing — bandot berjanggut bertanduk besar, induk, cempe         */
/* ------------------------------------------------------------------ */
export const Goat: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const fur = useMemo(
    () => (male ? furTexture('#7a5c42', '#4a3520', 13) : furTexture('#e9e2d4', '#b8a88e', 17)),
    [male],
  );
  const dark = male ? '#4a3520' : '#b8a88e';
  const headScale = young ? 1.32 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <Loft
        map={fur}
        sections={[
          { x: -0.82, y: 0.96, ry: 0.24, rz: 0.22 },
          { x: -0.66, y: 0.94, ry: 0.42, rz: 0.36 },
          { x: -0.25, y: 0.9, ry: 0.45, rz: 0.38 },
          { x: 0.22, y: 0.92, ry: 0.44, rz: 0.37 },
          { x: 0.56, y: 1.0, ry: 0.4, rz: 0.34 },
          { x: 0.78, y: 1.1, ry: 0.29, rz: 0.26 },
        ]}
      />
      <Tube
        points={[
          [0.62, 1.04, 0],
          [0.86, 1.28, 0],
          [1.0, 1.44, 0],
        ]}
        radiusStart={0.25}
        radiusEnd={0.18}
        map={fur}
      />
      {/* kepala loft panjang */}
      <group position={[1.08, 1.52, 0]} scale={headScale}>
        <Loft
          map={fur}
          sections={[
            { x: -0.26, y: 0.04, ry: 0.26, rz: 0.21 },
            { x: -0.02, y: 0.02, ry: 0.28, rz: 0.22 },
            { x: 0.2, y: -0.06, ry: 0.21, rz: 0.18 },
            { x: 0.4, y: -0.14, ry: 0.15, rz: 0.15 },
            { x: 0.54, y: -0.18, ry: 0.11, rz: 0.12 },
          ]}
        />
        <Ball position={[0.55, -0.17, 0]} scale={[0.07, 0.08, 0.1]} color="#c98a8a" roughness={0.55} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Eye position={[0.12, 0.09, side * 0.2]} size={young ? 0.054 : 0.044} lid={dark} />
            <Ear
              position={[-0.18, 0.02, side * 0.26]}
              rotation={[side * 0.55, 0, Math.PI - 0.35]}
              length={0.46}
              width={0.24}
              color={dark}
              inner="#d9a49c"
            />
            {/* tanduk besar melengkung ke belakang beruas */}
            {!young && (
              <group>
                <Tube
                  points={[
                    [-0.1, 0.24, side * 0.12],
                    [-0.3, 0.52, side * 0.16],
                    [-0.62, male ? 0.62 : 0.52, side * 0.18],
                    [-0.88, male ? 0.42 : 0.36, side * 0.19],
                  ]}
                  radiusStart={male ? 0.07 : 0.052}
                  radiusEnd={0.016}
                  color="#a68b64"
                  roughness={0.55}
                />
                {[0.25, 0.45, 0.65, 0.85].map((t, ri) => {
                  const x = -0.1 - t * 0.72;
                  const y = 0.24 + Math.sin(t * Math.PI * 0.85) * (male ? 0.4 : 0.32);
                  return (
                    <mesh key={ri} position={[x, y, side * (0.12 + t * 0.07)]} rotation={[Math.PI / 2, 0, 0.5]}>
                      <torusGeometry args={[(male ? 0.07 : 0.052) * (1 - t * 0.45), 0.013, 6, 13]} />
                      <meshStandardMaterial color="#84683f" roughness={0.6} />
                    </mesh>
                  );
                })}
              </group>
            )}
            {young && (
              <Tube
                points={[
                  [-0.1, 0.24, side * 0.11],
                  [-0.2, 0.4, side * 0.14],
                ]}
                radiusStart={0.045}
                radiusEnd={0.024}
                color="#a68b64"
                roughness={0.55}
              />
            )}
            {!young && (
              <Tube
                points={[
                  [-0.22, -0.2, side * 0.13],
                  [-0.24, -0.42, side * 0.14],
                ]}
                radiusStart={0.045}
                radiusEnd={0.055}
                color={dark}
              />
            )}
          </group>
        ))}
        {/* janggut bandot berhelai */}
        {male &&
          [-0.07, -0.035, 0, 0.035, 0.07].map((z, i) => (
            <Feather
              key={i}
              position={[0.38, -0.44, z]}
              rotation={[z * 2, 0, Math.PI + (i - 2) * 0.09]}
              length={0.52}
              width={0.13}
              color="#33241a"
            />
          ))}
      </group>
      <HoofLeg x={0.48} z={0.22} topY={0.7} radius={0.082} map={fur} hoof="#33241a" />
      <HoofLeg x={0.48} z={-0.22} topY={0.7} radius={0.082} map={fur} hoof="#33241a" />
      <HoofLeg x={-0.54} z={0.24} topY={0.74} radius={0.09} map={fur} hoof="#33241a" back />
      <HoofLeg x={-0.54} z={-0.24} topY={0.74} radius={0.09} map={fur} hoof="#33241a" back />
      {variant === 'betina' && (
        <group position={[-0.44, 0.42, 0]}>
          <Ball position={[0, 0, 0]} scale={[0.21, 0.18, 0.2]} color="#e3a49c" roughness={0.7} />
          {[-1, 1].map((side) => (
            <Tube
              key={side}
              points={[
                [0.02, -0.13, side * 0.08],
                [0.02, -0.3, side * 0.08],
              ]}
              radiusStart={0.042}
              radiusEnd={0.03}
              color="#d98d84"
              roughness={0.7}
            />
          ))}
        </group>
      )}
      <Tube
        points={[
          [-0.8, 1.14, 0],
          [-0.98, 1.36, 0],
          [-1.02, 1.52, 0],
        ]}
        radiusStart={0.07}
        radiusEnd={0.04}
        color={dark}
      />
      <Ball position={[-1.03, 1.56, 0]} scale={[0.08, 0.13, 0.08]} color={dark} roughness={0.98} />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Domba — jantan bertanduk melingkar, induk berwol, anak domba       */
/* ------------------------------------------------------------------ */
export const Sheep: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const wool = useMemo(() => woolTexture(young ? '#faf4e6' : '#f4ecdc', '#cfc0a4'), [young]);
  const face = young ? '#c9a189' : '#54402f';
  const headScale = young ? 1.34 : 1;
  const puffs = useMemo(() => {
    const out: Array<{ p: V3; s: number }> = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 110; i++) {
      const t = i / 109;
      const yy = 1 - t * 1.8;
      const ring = Math.sqrt(Math.max(0, 1 - yy * yy));
      const theta = golden * i;
      out.push({
        p: [Math.cos(theta) * ring * 0.82, 0.98 + yy * 0.46, Math.sin(theta) * ring * 0.48],
        s: 0.13 + ((i * 29) % 10) / 110,
      });
    }
    return out;
  }, []);
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <Loft
        map={wool}
        sections={[
          { x: -0.88, y: 0.98, ry: 0.3, rz: 0.28 },
          { x: -0.68, y: 0.97, ry: 0.5, rz: 0.45 },
          { x: -0.2, y: 0.95, ry: 0.55, rz: 0.49 },
          { x: 0.3, y: 0.97, ry: 0.53, rz: 0.47 },
          { x: 0.68, y: 1.02, ry: 0.44, rz: 0.4 },
          { x: 0.88, y: 1.08, ry: 0.3, rz: 0.28 },
        ]}
      />
      {puffs.map((puff, i) => (
        <Ball
          key={i}
          position={puff.p}
          scale={[puff.s, puff.s * 0.9, puff.s]}
          map={wool}
          roughness={0.99}
        />
      ))}
      <group position={[1.0, 1.22, 0]} scale={headScale}>
        <Loft
          color={face}
          sections={[
            { x: -0.26, y: 0.03, ry: 0.26, rz: 0.21 },
            { x: 0, y: 0.01, ry: 0.28, rz: 0.22 },
            { x: 0.22, y: -0.07, ry: 0.2, rz: 0.17 },
            { x: 0.42, y: -0.14, ry: 0.14, rz: 0.14 },
            { x: 0.54, y: -0.17, ry: 0.1, rz: 0.11 },
          ]}
        />
        <Ball position={[0.55, -0.16, 0]} scale={[0.06, 0.07, 0.09]} color="#8a5f52" roughness={0.55} />
        {/* jambul wol dahi */}
        {[
          [0.04, 0.3, 0],
          [-0.1, 0.26, 0.11],
          [-0.1, 0.26, -0.11],
          [0.16, 0.26, 0.09],
          [0.16, 0.26, -0.09],
          [-0.2, 0.2, 0],
        ].map((p, i) => (
          <Ball key={i} position={p as V3} scale={[0.15, 0.13, 0.14]} map={wool} roughness={0.99} />
        ))}
        {[-1, 1].map((side) => (
          <group key={side}>
            <Eye position={[0.14, 0.07, side * 0.2]} size={young ? 0.054 : 0.044} lid={face} />
            <Ear
              position={[-0.18, 0.04, side * 0.26]}
              rotation={[side * 0.6, 0, Math.PI - 0.5]}
              length={0.38}
              width={0.2}
              color={face}
              inner="#c98a8a"
            />
            {/* tanduk melingkar penuh */}
            {male && (
              <group>
                <Tube
                  points={[
                    [-0.08, 0.22, side * 0.2],
                    [-0.34, 0.34, side * 0.3],
                    [-0.44, 0.02, side * 0.34],
                    [-0.26, -0.28, side * 0.34],
                    [0.04, -0.3, side * 0.32],
                    [0.16, -0.08, side * 0.3],
                  ]}
                  radiusStart={0.075}
                  radiusEnd={0.03}
                  color="#a68b64"
                  roughness={0.55}
                />
                {[0.2, 0.4, 0.6, 0.8].map((t, ri) => {
                  const a = t * Math.PI * 1.7;
                  return (
                    <mesh
                      key={ri}
                      position={[-0.14 + Math.cos(a + 2.2) * 0.3, 0.02 + Math.sin(a + 2.2) * 0.32, side * 0.33]}
                      rotation={[Math.PI / 2, 0, a]}
                    >
                      <torusGeometry args={[0.07 - t * 0.025, 0.014, 6, 13]} />
                      <meshStandardMaterial color="#84683f" roughness={0.6} />
                    </mesh>
                  );
                })}
              </group>
            )}
          </group>
        ))}
      </group>
      <HoofLeg x={0.5} z={0.24} topY={0.64} radius={0.078} color={face} hoof="#2e2118" />
      <HoofLeg x={0.5} z={-0.24} topY={0.64} radius={0.078} color={face} hoof="#2e2118" />
      <HoofLeg x={-0.56} z={0.26} topY={0.68} radius={0.085} color={face} hoof="#2e2118" back />
      <HoofLeg x={-0.56} z={-0.26} topY={0.68} radius={0.085} color={face} hoof="#2e2118" back />
      <Ball position={[-0.92, 1.0, 0]} scale={[0.18, 0.26, 0.18]} map={wool} roughness={0.99} />
      <Ball position={[-0.96, 0.76, 0]} scale={[0.14, 0.18, 0.14]} map={wool} roughness={0.99} />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Kaki dan paruh unggas                                               */
/* ------------------------------------------------------------------ */
const BirdLeg: React.FC<{ x: number; z: number; topY: number; color: string; webbed?: boolean }> = ({
  x,
  z,
  topY,
  color,
  webbed,
}) => (
  <group>
    <Tube
      points={[
        [x, topY, z],
        [x - 0.02, topY * 0.55, z],
        [x, 0.07, z],
      ]}
      radiusStart={0.042}
      radiusEnd={0.03}
      color={color}
      roughness={0.72}
    />
    {/* sisik kaki */}
    {[0.35, 0.55, 0.75].map((t, i) => (
      <mesh key={i} position={[x - 0.01, topY * t, z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.036, 0.009, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.72} />
      </mesh>
    ))}
    {webbed ? (
      <group position={[x + 0.1, 0.028, z]}>
        <mesh scale={[1.65, 0.26, 1.05]} castShadow>
          <sphereGeometry args={[0.12, 16, 11]} />
          <meshStandardMaterial color={color} roughness={0.68} />
        </mesh>
        {[-0.4, 0, 0.4].map((a, i) => (
          <Tube
            key={i}
            points={[
              [-0.05, 0.012, 0],
              [0.16, 0.012, Math.sin(a) * 0.13],
            ]}
            radiusStart={0.018}
            radiusEnd={0.01}
            color={color}
            roughness={0.68}
          />
        ))}
      </group>
    ) : (
      <group>
        {[-0.6, -0.2, 0.2, 0.6].map((a, i) => (
          <Tube
            key={i}
            points={[
              [x, 0.045, z],
              [x + Math.cos(a) * 0.1, 0.035, z + Math.sin(a) * 0.1],
              [x + Math.cos(a) * 0.19, 0.02, z + Math.sin(a) * 0.19],
            ]}
            radiusStart={0.024}
            radiusEnd={0.011}
            color={color}
            roughness={0.7}
          />
        ))}
        <Tube
          points={[
            [x, 0.045, z],
            [x - 0.12, 0.02, z],
          ]}
          radiusStart={0.022}
          radiusEnd={0.011}
          color={color}
          roughness={0.7}
        />
      </group>
    )}
  </group>
);

const Beak: React.FC<{ position: V3; size: number; color: string }> = ({ position, size, color }) => (
  <group position={position}>
    <Loft
      color={color}
      roughness={0.5}
      sections={[
        { x: -size * 0.5, y: size * 0.18, ry: size * 0.62, rz: size * 0.55 },
        { x: size * 0.4, y: size * 0.05, ry: size * 0.45, rz: size * 0.42 },
        { x: size * 1.25, y: -size * 0.22, ry: size * 0.16, rz: size * 0.2 },
        { x: size * 1.65, y: -size * 0.48, ry: size * 0.03, rz: size * 0.05 },
      ]}
    />
    <Loft
      color={color}
      roughness={0.58}
      sections={[
        { x: -size * 0.4, y: -size * 0.42, ry: size * 0.34, rz: size * 0.42 },
        { x: size * 0.45, y: -size * 0.5, ry: size * 0.24, rz: size * 0.3 },
        { x: size * 1.15, y: -size * 0.62, ry: size * 0.05, rz: size * 0.08 },
      ]}
    />
    {[-1, 1].map((side) => (
      <Ball
        key={side}
        position={[size * 0.05, size * 0.34, side * size * 0.42]}
        scale={[size * 0.22, size * 0.16, size * 0.14]}
        color="#6d4a2a"
        roughness={0.55}
      />
    ))}
  </group>
);

/** Sayap berbulu satuan berlapis tiga baris. */
const Wing: React.FC<{
  position: V3;
  side: number;
  colors: [string, string, string];
  length?: number;
}> = ({ position, side, colors, length = 1 }) => (
  <group position={position} rotation={[side * 0.14, 0, 0.44]} scale={length}>
    {[0, 1, 2].map((row) =>
      [0, 1, 2, 3, 4].map((col) => (
        <Feather
          key={`${row}-${col}`}
          position={[0.2 - col * 0.13, -row * 0.085, side * (row * 0.018 + col * 0.005)]}
          rotation={[side * 0.08, 0, 1.92 + col * 0.05 + row * 0.04]}
          length={0.38 + row * 0.08}
          width={0.26}
          color={colors[row]}
          shaft={false}
        />
      )),
    )}
  </group>
);


/** Badan unggas loft cincin superelips bernoise, teknik prosedural ala Lanternfall. */
const BirdBody: React.FC<{
  position: V3;
  rotationZ: number;
  length: number;
  height: number;
  width: number;
  map?: THREE.Texture;
  color?: string;
}> = ({ position, rotationZ, length, height, width, map, color }) => {
  const geometry = useMemo(() => {
    const rings = 26;
    const seg = 30;
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const spow = (v: number, e: number) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      const cx = (t - 0.5) * length;
      const cy = Math.sin(t * Math.PI) * 0.06 + (t - 0.5) * 0.1;
      const profile = Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * t)), 0.62);
      const taper = 1 - Math.max(0, t - 0.72) * 0.9;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const noise = 1 + 0.028 * Math.sin(a * 5 + t * 17) + 0.02 * Math.sin(a * 9 - t * 23);
        const y = spow(Math.sin(a), 0.95) * height * profile * taper * noise;
        const z = spow(Math.cos(a), 0.95) * width * profile * noise;
        pos.push(cx, cy + y, z);
        uv.push(i / seg * 2, t * 2);
        const shade = y > 0 ? 0.84 : 1.1;
        col.push(shade, shade, shade);
      }
    }
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i;
        const b = a + seg + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [length, height, width]);
  return (
    <mesh position={position} rotation={[0, 0, rotationZ]} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial map={map} color={color ?? '#ffffff'} vertexColors roughness={0.92} />
    </mesh>
  );
};

/* ------------------------------------------------------------------ */
/* 4. Ayam — jantan berjengger berekor panjang, induk, anak ayam        */
/* ------------------------------------------------------------------ */
export const Chicken: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const feathers = useMemo(
    () =>
      young
        ? featherTexture('#f7d154', '#d9a91f', 37)
        : male
          ? featherTexture('#b5502a', '#6d2c16', 41)
          : featherTexture('#c98d54', '#8f5f30', 43),
    [male, young],
  );
  const dark = young ? '#eebd3a' : male ? '#7a2f1d' : '#a06a38';
  const headScale = young ? 1.45 : 1.18;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <BirdBody position={[0, 0.78, 0]} rotationZ={0.34} length={1.16} height={0.54} width={0.44} map={feathers} />
      {[-1, 1].map((side) => (
        <Wing
          key={side}
          position={[-0.02, 0.82, side * 0.44]}
          side={side}
          colors={young ? ['#f7d154', '#eebd3a', '#d9a91f'] : male ? ['#d96f32', '#b5502a', '#7a2f1d'] : ['#dbab72', '#c98d54', '#a06a38']}
          length={young ? 0.66 : 0.95}
        />
      ))}
      {/* ekor */}
      {male ? (
        <group position={[-0.54, 0.96, 0]}>
          {[-0.42, -0.26, -0.1, 0.06, 0.22, 0.38].map((a, i) => (
            <Feather
              key={i}
              position={[-0.3, 0.38 - Math.abs(a) * 0.3, a * 0.62]}
              rotation={[a * 0.75, 0, 0.62 + Math.abs(a) * 0.55]}
              length={1.05 - Math.abs(a) * 0.35}
              width={0.4}
              color={i % 2 ? '#1f7a63' : '#22364f'}
            />
          ))}
          {[-0.24, 0, 0.24].map((a, i) => (
            <Feather
              key={`s${i}`}
              position={[-0.14, 0.18, a * 0.55]}
              rotation={[a, 0, 0.85]}
              length={0.68}
              width={0.3}
              color="#d96f32"
            />
          ))}
        </group>
      ) : (
        <group position={[-0.54, 0.92, 0]}>
          {[-0.34, -0.17, 0, 0.17, 0.34].map((a, i) => (
            <Feather
              key={i}
              position={[-0.16, 0.16 - Math.abs(a) * 0.16, a * 0.55]}
              rotation={[a * 0.7, 0, young ? 0.95 : 0.75]}
              length={young ? 0.34 : 0.58}
              width={0.3}
              color={dark}
            />
          ))}
        </group>
      )}
      {/* bulu leher jarum keemasan ayam jantan */}
      {male &&
        Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return (
            <Feather
              key={i}
              position={[0.54 + Math.cos(a) * 0.06, 1.08, Math.sin(a) * 0.24]}
              rotation={[Math.sin(a) * 0.55, 0, 2.75]}
              length={0.52}
              width={0.12}
              color="#e8a13a"
            />
          );
        })}
      <group position={[0.64, 1.3, 0]} scale={headScale}>
        <Loft
          map={feathers}
          sections={[
            { x: -0.2, y: 0, ry: 0.19, rz: 0.17 },
            { x: 0.02, y: 0.02, ry: 0.22, rz: 0.19 },
            { x: 0.2, y: -0.02, ry: 0.17, rz: 0.15 },
          ]}
        />
        <Ball position={[0, 0.01, 0]} scale={[0.23, 0.23, 0.2]} map={feathers} />
        <Beak position={[0.28, -0.02, 0]} size={young ? 0.09 : 0.12} color="#e8a13a" />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Eye position={[0.1, 0.07, side * 0.17]} size={young ? 0.055 : 0.044}  />

          </group>
        ))}
        {!young &&
          [0.16, 0.05, -0.06, -0.17].map((x, i) => (
            <Ball
              key={i}
              position={[x, 0.26 + Math.sin(i * 1.25) * 0.04, 0]}
              scale={[0.09, male ? 0.17 : 0.1, 0.045]}
              color="#c62f3b"
              roughness={0.58}
            />
          ))}
        {!young &&
          [-1, 1].map((side) => (
            <Ball
              key={side}
              position={[0.16, -0.3, side * 0.075]}
              scale={[0.08, male ? 0.18 : 0.11, 0.05]}
              color="#c62f3b"
              roughness={0.58}
            />
          ))}
      </group>
      {[-1, 1].map((side) => (
        <Ball key={side} position={[0.06, 0.42, side * 0.2]} scale={[0.2, 0.26, 0.15]} map={feathers} />
      ))}
      <BirdLeg x={0.08} z={0.18} topY={0.4} color="#e8a13a" />
      <BirdLeg x={0.08} z={-0.18} topY={0.4} color="#e8a13a" />
      {male &&
        [-1, 1].map((side) => (
          <Tube
            key={side}
            points={[
              [0.02, 0.18, side * 0.18],
              [-0.12, 0.14, side * 0.18],
              [-0.22, 0.18, side * 0.18],
            ]}
            radiusStart={0.03}
            radiusEnd={0.008}
            color="#d9c9a8"
            roughness={0.5}
          />
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Bebek — jantan berkepala hijau, induk cokelat, anak bebek         */
/* ------------------------------------------------------------------ */
export const Duck: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const feathers = useMemo(
    () =>
      young
        ? featherTexture('#f7d154', '#d9a91f', 47)
        : male
          ? featherTexture('#9aa3a8', '#626d73', 53)
          : featherTexture('#a97c50', '#6d4a2a', 59),
    [male, young],
  );
  const headScale = young ? 1.38 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <BirdBody position={[-0.02, 0.66, 0]} rotationZ={0.24} length={1.28} height={0.51} width={0.45} map={feathers} />
      {male && <Ball position={[0.44, 0.72, 0]} scale={[0.26, 0.32, 0.3]} color="#7a3b2e" roughness={0.88} />}
      {[-1, 1].map((side) => (
        <Wing
          key={side}
          position={[-0.12, 0.72, side * 0.42]}
          side={side}
          colors={
            young
              ? ['#f7d154', '#eebd3a', '#d9a91f']
              : male
                ? ['#9aa3a8', '#2e5f9e', '#4a4238']
                : ['#c09a68', '#2e5f9e', '#6d4a2a']
          }
          length={young ? 0.64 : 0.95}
        />
      ))}
      <group position={[-0.62, 0.78, 0]}>
        {[-0.24, 0, 0.24].map((a, i) => (
          <Feather
            key={i}
            position={[-0.16, 0.08, a * 0.5]}
            rotation={[a * 0.7, 0, 1.25]}
            length={0.46}
            width={0.2}
            color={young ? '#eebd3a' : male ? '#6d777d' : '#8f653c'}
          />
        ))}
      </group>
      {male && (
        <Tube
          points={[
            [-0.76, 0.8, 0],
            [-0.9, 0.96, 0],
            [-0.8, 1.06, 0],
            [-0.68, 1.0, 0],
          ]}
          radiusStart={0.032}
          radiusEnd={0.018}
          color="#2e2a26"
        />
      )}
      <Tube
        points={[
          [0.58, 0.82, 0],
          [0.78, 1.1, 0],
          [0.88, 1.3, 0],
        ]}
        radiusStart={0.24}
        radiusEnd={0.19}
        color={male ? '#1f7a4d' : young ? '#f7d154' : '#a97c50'}
        map={male ? undefined : feathers}
      />
      {male && (
        <mesh position={[0.74, 1.06, 0]} rotation={[0, 0, -0.5]} castShadow>
          <torusGeometry args={[0.175, 0.04, 9, 22]} />
          <meshStandardMaterial color="#ffffff" roughness={0.82} />
        </mesh>
      )}
      <group position={[0.88, 1.3, 0]} scale={headScale * 1.12}>
        <Loft
          color={male ? '#1f7a4d' : young ? '#f7d154' : '#a97c50'}
          map={male ? undefined : feathers}
          sections={[
            { x: -0.22, y: 0.02, ry: 0.21, rz: 0.19 },
            { x: 0.02, y: 0.03, ry: 0.24, rz: 0.21 },
            { x: 0.22, y: -0.02, ry: 0.19, rz: 0.17 },
          ]}
        />
        <Ball position={[-0.02, 0.02, 0]} scale={[0.26, 0.27, 0.24]} color={male ? '#1f7a4d' : young ? '#f7d154' : '#a97c50'} map={male ? undefined : feathers} />
        {/* paruh pipih lebar bergerigi halus */}
        <Loft
          color={young ? '#e8a13a' : male ? '#f2c230' : '#d98a3a'}
          roughness={0.52}
          sections={[
            { x: 0.16, y: -0.04, ry: 0.085, rz: 0.15 },
            { x: 0.42, y: -0.06, ry: 0.07, rz: 0.18 },
            { x: 0.62, y: -0.09, ry: 0.05, rz: 0.16 },
          ]}
        />
        <Loft
          color={male ? '#d9a91f' : '#c2742e'}
          roughness={0.58}
          sections={[
            { x: 0.18, y: -0.14, ry: 0.05, rz: 0.13 },
            { x: 0.44, y: -0.15, ry: 0.04, rz: 0.15 },
            { x: 0.6, y: -0.16, ry: 0.03, rz: 0.13 },
          ]}
        />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball position={[0.34, 0.02, side * 0.08]} scale={[0.04, 0.028, 0.035]} color="#8a5a1d" />
            <Eye position={[0.12, 0.09, side * 0.19]} size={young ? 0.055 : 0.044} />
            {!male && !young && (
              <Ball position={[0.0, 0.13, side * 0.2]} scale={[0.18, 0.045, 0.03]} color="#5d3d20" rotation={[0, side * 0.3, 0.12]} />
            )}
          </group>
        ))}
      </group>
      {[-1, 1].map((side) => (
        <Ball key={side} position={[0.04, 0.34, side * 0.22]} scale={[0.2, 0.22, 0.15]} map={feathers} />
      ))}
      <BirdLeg x={0.05} z={0.2} topY={0.3} color="#e07b2a" webbed />
      <BirdLeg x={0.05} z={-0.2} topY={0.3} color="#e07b2a" webbed />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 6. Angsa — jantan berbenjol berleher panjang, induk, anak angsa      */
/* ------------------------------------------------------------------ */
export const Goose: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const feathers = useMemo(
    () => (young ? featherTexture('#e8d98a', '#bfa94e', 61) : featherTexture('#f6f3ec', '#c9c0ac', 67)),
    [young],
  );
  const headScale = young ? 1.32 : 1;
  const neckTop = male ? 1.88 : 1.74;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <BirdBody position={[-0.05, 0.72, 0]} rotationZ={0.26} length={1.38} height={0.53} width={0.48} map={feathers} />
      {[-1, 1].map((side) => (
        <Wing
          key={side}
          position={[-0.14, 0.82, side * 0.48]}
          side={side}
          colors={young ? ['#e8d98a', '#d9c46a', '#bfa94e'] : ['#f6f3ec', '#e9e2d2', '#cfc4ae']}
          length={young ? 0.64 : 0.98}
        />
      ))}
      <group position={[-0.78, 0.82, 0]}>
        {[-0.24, 0, 0.24].map((a, i) => (
          <Feather
            key={i}
            position={[-0.17, 0.09, a * 0.5]}
            rotation={[a * 0.7, 0, 1.3]}
            length={0.5}
            width={0.22}
            color={young ? '#d9c46a' : '#ddd6c8'}
          />
        ))}
      </group>
      {/* leher panjang melengkung S, tabung meruncing */}
      <Tube
        points={[
          [0.62, 0.94, 0],
          [0.9, 1.28, 0],
          [0.86, neckTop - 0.3, 0],
          [0.98, neckTop, 0],
        ]}
        radiusStart={0.23}
        radiusEnd={0.145}
        map={feathers}
      />
      <group position={[1.08, neckTop + 0.05, 0]} scale={headScale}>
        <Loft
          map={feathers}
          sections={[
            { x: -0.24, y: 0.02, ry: 0.2, rz: 0.18 },
            { x: 0.02, y: 0.03, ry: 0.22, rz: 0.19 },
            { x: 0.24, y: -0.02, ry: 0.17, rz: 0.16 },
          ]}
        />
        <Ball position={[0, 0.03, 0]} scale={[0.27, 0.26, 0.23]} map={feathers} />
        <Loft
          color="#e07b2a"
          roughness={0.52}
          sections={[
            { x: 0.18, y: -0.04, ry: 0.1, rz: 0.14 },
            { x: 0.44, y: -0.07, ry: 0.075, rz: 0.16 },
            { x: 0.64, y: -0.11, ry: 0.045, rz: 0.13 },
          ]}
        />
        <Loft
          color="#c9661f"
          roughness={0.58}
          sections={[
            { x: 0.2, y: -0.15, ry: 0.055, rz: 0.12 },
            { x: 0.46, y: -0.16, ry: 0.04, rz: 0.13 },
            { x: 0.62, y: -0.17, ry: 0.03, rz: 0.11 },
          ]}
        />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball position={[0.38, 0.0, side * 0.07]} scale={[0.04, 0.028, 0.035]} color="#8a4a1d" />
            <Eye position={[0.12, 0.09, side * 0.17]} size={young ? 0.054 : 0.044} ring={young ? undefined : '#e8e0d0'} />
          </group>
        ))}
        {male && <Ball position={[0.18, 0.18, 0]} scale={[0.12, 0.13, 0.11]} color="#e07b2a" roughness={0.52} />}
        {!male && !young && <Ball position={[0.18, 0.14, 0]} scale={[0.075, 0.075, 0.075]} color="#e07b2a" roughness={0.52} />}
      </group>
      {[-1, 1].map((side) => (
        <Ball key={side} position={[0.06, 0.38, side * 0.24]} scale={[0.21, 0.24, 0.16]} map={feathers} />
      ))}
      <BirdLeg x={0.07} z={0.22} topY={0.34} color="#e07b2a" webbed />
      <BirdLeg x={0.07} z={-0.22} topY={0.34} color="#e07b2a" webbed />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 7. Merpati — jantan berleher mengkilap, betina, anak merpati         */
/* ------------------------------------------------------------------ */
export const Pigeon: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const feathers = useMemo(
    () =>
      young
        ? featherTexture('#b8b0a4', '#7d7568', 71)
        : male
          ? featherTexture('#8d99ae', '#4a5a75', 73)
          : featherTexture('#a8b0bc', '#626d7d', 79),
    [male, young],
  );
  const headScale = young ? 1.32 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <BirdBody position={[0, 0.72, 0]} rotationZ={0.44} length={1.12} height={0.53} width={0.44} map={feathers} />
      {[-1, 1].map((side) => (
        <Wing
          key={side}
          position={[-0.08, 0.76, side * 0.44]}
          side={side}
          colors={
            young
              ? ['#b8b0a4', '#9a9184', '#7d7568']
              : male
                ? ['#a8b4c6', '#7d8aa0', '#46536a']
                : ['#c3ccd8', '#8d99ae', '#626d7d']
          }
          length={young ? 0.66 : 0.95}
        />
      ))}
      {/* ekor kipas berbulu satuan bergaris ujung */}
      <group position={[-0.58, 0.56, 0]}>
        {[-0.36, -0.22, -0.08, 0.06, 0.2, 0.34].map((a, i) => (
          <Feather
            key={i}
            position={[-0.28, -0.06, a * 0.66]}
            rotation={[a * 0.85, 0, 1.82]}
            length={0.66}
            width={0.17}
            color={i % 2 ? '#46536a' : '#5d6b82'}
          />
        ))}
      </group>
      {/* leher mengkilap */}
      <Tube
        points={[
          [0.44, 0.9, 0],
          [0.62, 1.16, 0],
          [0.72, 1.3, 0],
        ]}
        radiusStart={male ? 0.24 : 0.21}
        radiusEnd={0.15}
        color={male ? '#1f8a6d' : '#7d8aa0'}
        roughness={male ? 0.32 : 0.85}
      />
      {male && (
        <mesh position={[0.6, 1.14, 0]} rotation={[0, 0, -0.55]} castShadow>
          <torusGeometry args={[0.175, 0.05, 9, 22]} />
          <meshStandardMaterial color="#6d3b8a" roughness={0.28} metalness={0.4} />
        </mesh>
      )}
      <group position={[0.72, 1.3, 0]} scale={headScale * 1.1}>
        <Loft
          color={male ? '#5d6b82' : young ? '#b8b0a4' : '#8d99ae'}
          map={male ? undefined : feathers}
          sections={[
            { x: -0.2, y: 0.01, ry: 0.19, rz: 0.17 },
            { x: 0.02, y: 0.03, ry: 0.21, rz: 0.18 },
            { x: 0.2, y: -0.01, ry: 0.16, rz: 0.15 },
          ]}
        />
        <Ball position={[0, 0.02, 0]} scale={[0.22, 0.22, 0.2]} color={male ? '#5d6b82' : young ? '#b8b0a4' : '#8d99ae'} map={male ? undefined : feathers} />
        <Beak position={[0.26, -0.03, 0]} size={young ? 0.08 : 0.095} color="#4a4038" />
        <Ball position={[0.19, 0.06, 0]} scale={[0.075, 0.06, 0.075]} color="#f0ebe2" roughness={0.72} />
        {[-1, 1].map((side) => (
          <Eye
            key={side}
            position={[0.1, 0.08, side * 0.16]}
            size={young ? 0.042 : 0.036}
            ring={young ? undefined : '#d96f32'}
          />
        ))}
      </group>
      {[-1, 1].map((side) => (
        <Ball key={side} position={[0.05, 0.36, side * 0.18]} scale={[0.18, 0.24, 0.14]} map={feathers} />
      ))}
      <BirdLeg x={0.07} z={0.16} topY={0.32} color="#c23b4e" />
      <BirdLeg x={0.07} z={-0.16} topY={0.32} color="#c23b4e" />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Katalog                                                             */
/* ------------------------------------------------------------------ */
export const ANIMAL_CATALOG = [
  { name: 'Sapi', note: 'Banteng berpunuk bercincin hidung, induk berambing, pedet berkepala besar', Component: Cow, scale: 0.72 },
  { name: 'Kambing', note: 'Bandot berjanggut bertanduk besar, induk berambing, cempe', Component: Goat, scale: 0.86 },
  { name: 'Domba', note: 'Domba jantan bertanduk melingkar, induk berwol tebal, anak domba', Component: Sheep, scale: 0.88 },
  { name: 'Ayam', note: 'Ayam jantan berjengger berekor panjang bertaji, induk, anak ayam kuning', Component: Chicken, scale: 1.02 },
  { name: 'Bebek', note: 'Bebek jantan berkepala hijau bercincin putih, induk cokelat, anak bebek', Component: Duck, scale: 1.0 },
  { name: 'Angsa', note: 'Angsa jantan berbenjol dan berleher panjang, induk, anak angsa', Component: Goose, scale: 0.9 },
  { name: 'Merpati', note: 'Merpati jantan berleher mengkilap hijau-ungu, betina, anak merpati', Component: Pigeon, scale: 1.05 },
] as const;
