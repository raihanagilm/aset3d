import React, { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Aset hewan Kebun Raka Baru, buatan baru.
 * Tiap hewan punya 3 varian: jantan, betina, anakan.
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
/* Bahan dasar                                                         */
/* ------------------------------------------------------------------ */
const Ball: React.FC<{
  position: V3;
  scale: V3;
  color: string;
  rotation?: V3;
  roughness?: number;
}> = ({ position, scale, color, rotation, roughness = 0.88 }) => (
  <mesh position={position} scale={scale} rotation={rotation} castShadow receiveShadow>
    <sphereGeometry args={[1, 22, 17]} />
    <meshStandardMaterial color={color} roughness={roughness} />
  </mesh>
);

const Limb: React.FC<{
  from: V3;
  to: V3;
  radiusFrom: number;
  radiusTo: number;
  color: string;
}> = ({ from, to, radiusFrom, radiusTo, color }) => {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    return {
      position: a.clone().add(b).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.clone().normalize(),
      ),
      length: dir.length(),
    };
  }, [from, to]);
  return (
    <mesh position={position} quaternion={quaternion} castShadow receiveShadow>
      <cylinderGeometry args={[radiusTo, radiusFrom, length, 11]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
};

const Eye: React.FC<{ position: V3; size?: number; ring?: string }> = ({
  position,
  size = 0.045,
  ring,
}) => (
  <group position={position}>
    {ring && <Ball position={[0, 0, 0]} scale={[size * 1.55, size * 1.55, size * 1.55]} color={ring} roughness={0.7} />}
    <Ball position={[size * 0.45, 0, 0]} scale={[size, size * 1.12, size]} color="#241a12" roughness={0.35} />
    <Ball
      position={[size * 0.95, size * 0.45, size * 0.35]}
      scale={[size * 0.34, size * 0.34, size * 0.34]}
      color="#ffffff"
      roughness={0.25}
    />
  </group>
);

/** Bulu sehelai: pipih, meruncing, untuk sayap dan ekor unggas. */
const Feather: React.FC<{
  position: V3;
  rotation: V3;
  length: number;
  width: number;
  color: string;
}> = ({ position, rotation, length, width, color }) => (
  <mesh position={position} rotation={rotation} scale={[length, width, 0.035]} castShadow>
    <sphereGeometry args={[1, 14, 10]} />
    <meshStandardMaterial color={color} roughness={0.82} side={THREE.DoubleSide} />
  </mesh>
);

/** Baris bulu bersisik di sisi badan unggas. */
const FeatherScales: React.FC<{
  center: V3;
  rows: number;
  cols: number;
  dx: number;
  dy: number;
  size: number;
  colors: string[];
  side: number;
}> = ({ center, rows, cols, dx, dy, size, colors, side }) => (
  <group>
    {Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => (
        <Ball
          key={`${r}-${c}`}
          position={[
            center[0] + (c - (cols - 1) / 2) * dx + (r % 2) * dx * 0.5,
            center[1] - r * dy,
            center[2] + side * (0.012 + Math.sin((c / cols) * Math.PI) * 0.03),
          ]}
          scale={[size, size * 0.78, size * 0.3]}
          color={colors[(r + c) % colors.length]}
          rotation={[0, side * 0.25, -0.25]}
        />
      )),
    )}
  </group>
);

const HoofLeg: React.FC<{
  x: number;
  z: number;
  topY: number;
  radius: number;
  color: string;
  hoof: string;
}> = ({ x, z, topY, radius, color, hoof }) => (
  <group>
    <Limb from={[x, topY, z]} to={[x, topY * 0.52, z]} radiusFrom={radius * 1.25} radiusTo={radius} color={color} />
    <Ball position={[x, topY * 0.52, z]} scale={[radius * 1.05, radius * 1.05, radius * 1.05]} color={color} />
    <Limb from={[x, topY * 0.52, z]} to={[x, 0.09, z]} radiusFrom={radius * 0.92} radiusTo={radius * 0.8} color={color} />
    {[-1, 1].map((s) => (
      <mesh key={s} position={[x + 0.025, 0.05, z + s * radius * 0.52]} castShadow>
        <boxGeometry args={[radius * 2.1, 0.1, radius * 0.95]} />
        <meshStandardMaterial color={hoof} roughness={0.65} />
      </mesh>
    ))}
  </group>
);

const variantScale = (variant: AnimalVariant) =>
  variant === 'anakan' ? 0.56 : variant === 'jantan' ? 1.06 : 0.97;

/* ------------------------------------------------------------------ */
/* 1. Sapi — banteng berpunuk bercincin, induk berambing, pedet         */
/* ------------------------------------------------------------------ */
export const Cow: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const hide = male ? '#8a5a3b' : '#f3ede2';
  const patch = male ? '#6f4529' : '#4a3628';
  const headScale = young ? 1.28 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      {/* badan dan perut */}
      <Ball position={[0, 1.08, 0]} scale={[0.98, 0.56, 0.5]} color={hide} />
      <Ball position={[-0.08, 0.86, 0]} scale={[0.82, 0.42, 0.46]} color={hide} />
      <Ball position={[0.72, 1.12, 0]} scale={[0.42, 0.5, 0.46]} color={hide} />
      {/* punuk banteng */}
      {male && <Ball position={[0.55, 1.58, 0]} scale={[0.34, 0.3, 0.34]} color={patch} />}
      {/* corak belang di kedua sisi */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball position={[-0.35, 1.22, side * 0.47]} scale={[0.42, 0.3, 0.09]} color={patch} rotation={[0, 0, 0.35]} />
          <Ball position={[0.38, 0.95, side * 0.48]} scale={[0.3, 0.24, 0.09]} color={patch} rotation={[0, 0, -0.3]} />
          <Ball position={[-0.78, 0.98, side * 0.42]} scale={[0.24, 0.28, 0.09]} color={patch} />
        </group>
      ))}
      {/* leher dan gelambir */}
      <Limb from={[0.78, 1.18, 0]} to={[1.18, 1.34, 0]} radiusFrom={0.34} radiusTo={0.27} color={hide} />
      <Ball position={[0.92, 0.82, 0]} scale={[0.2, 0.34, 0.13]} color={male ? patch : '#e8dcc8'} />
      {/* kepala */}
      <group position={[1.32, 1.42, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.34, 0.36, 0.3]} color={hide} />
        <Ball position={[0.1, 0.3, 0]} scale={[0.26, 0.16, 0.27]} color={patch} />
        {/* jambul dahi */}
        {[-0.12, 0, 0.12].map((z, i) => (
          <Ball key={i} position={[0.12, 0.42, z]} scale={[0.13, 0.1, 0.11]} color={male ? '#4a2f1d' : patch} />
        ))}
        {/* moncong */}
        <Ball position={[0.34, -0.14, 0]} scale={[0.24, 0.2, 0.26]} color="#e8a7a0" roughness={0.65} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball position={[0.53, -0.1, side * 0.11]} scale={[0.055, 0.07, 0.06]} color="#8a4a44" roughness={0.5} />
            <Eye position={[0.2, 0.1, side * 0.28]} size={young ? 0.062 : 0.05} />
            {/* telinga */}
            <Ball
              position={[-0.08, 0.12, side * 0.42]}
              scale={[0.16, 0.07, 0.22]}
              color={hide}
              rotation={[side * 0.5, 0, -0.25]}
            />
            <Ball
              position={[-0.08, 0.1, side * 0.46]}
              scale={[0.11, 0.045, 0.15]}
              color="#e8a7a0"
              rotation={[side * 0.5, 0, -0.25]}
            />
            {/* tanduk melengkung */}
            {!young && (
              <group position={[-0.02, 0.34, side * 0.24]}>
                <mesh rotation={[side * 1.15, 0, 0.5]} castShadow>
                  <coneGeometry args={[0.065, male ? 0.52 : 0.4, 10]} />
                  <meshStandardMaterial color="#d9c9a8" roughness={0.55} />
                </mesh>
                <mesh position={[0.06, 0.16, side * 0.24]} rotation={[side * 0.45, 0, -0.55]} castShadow>
                  <coneGeometry args={[0.045, 0.3, 10]} />
                  <meshStandardMaterial color="#c9b48c" roughness={0.55} />
                </mesh>
              </group>
            )}
            {young && (
              <Ball position={[-0.02, 0.36, side * 0.2]} scale={[0.07, 0.09, 0.07]} color="#d9c9a8" />
            )}
          </group>
        ))}
        {/* cincin hidung banteng */}
        {male && (
          <mesh position={[0.52, -0.34, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.13, 0.022, 8, 20]} />
            <meshStandardMaterial color="#9aa0a6" roughness={0.35} metalness={0.65} />
          </mesh>
        )}
      </group>
      {/* kaki */}
      <HoofLeg x={0.62} z={0.3} topY={0.82} radius={0.115} color={hide} hoof="#4a3628" />
      <HoofLeg x={0.62} z={-0.3} topY={0.82} radius={0.115} color={hide} hoof="#4a3628" />
      <HoofLeg x={-0.68} z={0.32} topY={0.86} radius={0.13} color={hide} hoof="#4a3628" />
      <HoofLeg x={-0.68} z={-0.32} topY={0.86} radius={0.13} color={hide} hoof="#4a3628" />
      {/* ambing induk */}
      {variant === 'betina' && (
        <group position={[-0.55, 0.52, 0]}>
          <Ball position={[0, 0, 0]} scale={[0.3, 0.24, 0.28]} color="#e8a7a0" roughness={0.7} />
          {[
            [0.13, 0.12],
            [0.13, -0.12],
            [-0.13, 0.12],
            [-0.13, -0.12],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, -0.24, z]} castShadow>
              <capsuleGeometry args={[0.045, 0.09, 4, 9]} />
              <meshStandardMaterial color="#dd8f88" roughness={0.7} />
            </mesh>
          ))}
        </group>
      )}
      {/* ekor berumbai */}
      <Limb from={[-0.95, 1.32, 0]} to={[-1.12, 0.78, 0.05]} radiusFrom={0.055} radiusTo={0.04} color={hide} />
      <Limb from={[-1.12, 0.78, 0.05]} to={[-1.16, 0.42, 0.08]} radiusFrom={0.04} radiusTo={0.032} color={hide} />
      <Ball position={[-1.17, 0.3, 0.09]} scale={[0.09, 0.2, 0.09]} color={patch} />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 2. Kambing — bandot berjanggut bertanduk besar, induk, cempe         */
/* ------------------------------------------------------------------ */
export const Goat: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const fur = male ? '#7a5c42' : '#e9e2d4';
  const dark = male ? '#543e2a' : '#b8a88e';
  const headScale = young ? 1.3 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <Ball position={[0, 0.92, 0]} scale={[0.72, 0.42, 0.37]} color={fur} />
      <Ball position={[0.5, 0.98, 0]} scale={[0.34, 0.38, 0.34]} color={fur} />
      {/* rok bulu menjuntai di perut */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[-0.58 + i * 0.145, 0.52, (i % 2 ? 1 : -1) * 0.2]} rotation={[Math.PI, 0, 0]} castShadow>
          <coneGeometry args={[0.09, 0.3, 8]} />
          <meshStandardMaterial color={dark} roughness={0.95} />
        </mesh>
      ))}
      <Limb from={[0.58, 1.02, 0]} to={[0.88, 1.3, 0]} radiusFrom={0.24} radiusTo={0.18} color={fur} />
      {/* kepala */}
      <group position={[1.0, 1.42, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.27, 0.29, 0.22]} color={fur} />
        <Ball position={[0.26, -0.12, 0]} scale={[0.22, 0.16, 0.16]} color={dark} />
        <Ball position={[0.45, -0.08, 0]} scale={[0.07, 0.06, 0.09]} color="#c98a8a" roughness={0.6} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Eye position={[0.14, 0.08, side * 0.2]} size={young ? 0.055 : 0.044} />
            {/* telinga terkulai */}
            <Ball
              position={[-0.14, -0.02, side * 0.3]}
              scale={[0.1, 0.2, 0.06]}
              color={dark}
              rotation={[side * 0.35, 0, 0.3]}
            />
            {/* tanduk melengkung ke belakang */}
            {!young && (
              <group position={[-0.06, 0.26, side * 0.13]}>
                <mesh rotation={[0, 0, 2.25]} castShadow>
                  <torusGeometry args={[male ? 0.3 : 0.21, male ? 0.055 : 0.04, 9, 18, 2.15]} />
                  <meshStandardMaterial color="#a68b64" roughness={0.6} />
                </mesh>
                {[0.35, 0.75, 1.15, 1.55].map((a, ri) => (
                  <mesh
                    key={ri}
                    position={[
                      Math.cos(a + 2.25) * (male ? 0.3 : 0.21),
                      Math.sin(a + 2.25) * (male ? 0.3 : 0.21),
                      0,
                    ]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <torusGeometry args={[male ? 0.058 : 0.043, 0.012, 6, 12]} />
                    <meshStandardMaterial color="#8a6f4d" roughness={0.65} />
                  </mesh>
                ))}
              </group>
            )}
            {young && <Ball position={[-0.06, 0.28, side * 0.11]} scale={[0.05, 0.08, 0.05]} color="#a68b64" />}
          </group>
        ))}
        {/* janggut bandot */}
        {male &&
          [-0.05, 0, 0.05].map((z, i) => (
            <mesh key={i} position={[0.3, -0.42, z]} rotation={[Math.PI, 0, 0]} castShadow>
              <coneGeometry args={[0.07, 0.42, 8]} />
              <meshStandardMaterial color="#3d2c1c" roughness={0.95} />
            </mesh>
          ))}
        {/* gelambir leher */}
        {!young && (
          <group>
            {[-1, 1].map((side) => (
              <Ball key={side} position={[-0.18, -0.34, side * 0.13]} scale={[0.06, 0.14, 0.06]} color={dark} />
            ))}
          </group>
        )}
      </group>
      <HoofLeg x={0.45} z={0.22} topY={0.68} radius={0.082} color={fur} hoof="#3d2c1c" />
      <HoofLeg x={0.45} z={-0.22} topY={0.68} radius={0.082} color={fur} hoof="#3d2c1c" />
      <HoofLeg x={-0.5} z={0.24} topY={0.72} radius={0.09} color={fur} hoof="#3d2c1c" />
      <HoofLeg x={-0.5} z={-0.24} topY={0.72} radius={0.09} color={fur} hoof="#3d2c1c" />
      {variant === 'betina' && (
        <group position={[-0.42, 0.42, 0]}>
          <Ball position={[0, 0, 0]} scale={[0.2, 0.17, 0.19]} color="#e8b0a8" roughness={0.72} />
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0.02, -0.18, side * 0.08]} castShadow>
              <capsuleGeometry args={[0.035, 0.07, 4, 8]} />
              <meshStandardMaterial color="#dd8f88" roughness={0.72} />
            </mesh>
          ))}
        </group>
      )}
      {/* ekor tegak */}
      <Limb from={[-0.7, 1.12, 0]} to={[-0.88, 1.42, 0]} radiusFrom={0.07} radiusTo={0.045} color={dark} />
      <Ball position={[-0.9, 1.46, 0]} scale={[0.08, 0.12, 0.08]} color={dark} />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Domba — domba jantan bertanduk melingkar, induk, anak domba       */
/* ------------------------------------------------------------------ */
export const Sheep: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const wool = young ? '#f7f1e3' : '#f1e8d8';
  const face = young ? '#c9a189' : '#5a4636';
  const headScale = young ? 1.32 : 1;
  const puffs = useMemo(() => {
    const out: Array<{ p: V3; s: number }> = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 64; i++) {
      const t = i / 63;
      const yy = 1 - t * 1.75;
      const ring = Math.sqrt(Math.max(0, 1 - yy * yy));
      const theta = golden * i;
      out.push({
        p: [Math.cos(theta) * ring * 0.78, 0.98 + yy * 0.44, Math.sin(theta) * ring * 0.46],
        s: 0.17 + ((i * 29) % 10) / 90,
      });
    }
    return out;
  }, []);
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <Ball position={[0, 0.95, 0]} scale={[0.78, 0.46, 0.44]} color={wool} />
      {puffs.map((puff, i) => (
        <Ball
          key={i}
          position={puff.p}
          scale={[puff.s, puff.s * 0.88, puff.s]}
          color={i % 4 === 0 ? '#e6dac4' : wool}
          roughness={0.98}
        />
      ))}
      {/* kepala */}
      <group position={[0.92, 1.18, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.27, 0.28, 0.21]} color={face} />
        <Ball position={[0.24, -0.1, 0]} scale={[0.19, 0.14, 0.14]} color={face} />
        <Ball position={[0.4, -0.06, 0]} scale={[0.06, 0.05, 0.08]} color="#8a5f52" roughness={0.6} />
        {/* jambul wol di dahi */}
        {[
          [0.02, 0.28, 0],
          [-0.1, 0.24, 0.1],
          [-0.1, 0.24, -0.1],
          [0.14, 0.24, 0.08],
          [0.14, 0.24, -0.08],
        ].map((p, i) => (
          <Ball key={i} position={p as V3} scale={[0.14, 0.12, 0.13]} color={wool} roughness={0.98} />
        ))}
        {[-1, 1].map((side) => (
          <group key={side}>
            <Eye position={[0.15, 0.06, side * 0.19]} size={young ? 0.055 : 0.044} />
            <Ball
              position={[-0.16, 0.02, side * 0.27]}
              scale={[0.09, 0.16, 0.055]}
              color={face}
              rotation={[side * 0.4, 0, 0.35]}
            />
            {/* tanduk melingkar domba jantan */}
            {male && (
              <group position={[-0.08, 0.12, side * 0.24]}>
                <mesh rotation={[0, 0, 0.4]} castShadow>
                  <torusGeometry args={[0.21, 0.065, 10, 22, 4.4]} />
                  <meshStandardMaterial color="#a68b64" roughness={0.62} />
                </mesh>
                {[0.6, 1.4, 2.2, 3.0, 3.8].map((a, ri) => (
                  <mesh
                    key={ri}
                    position={[Math.cos(a + 0.4) * 0.21, Math.sin(a + 0.4) * 0.21, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <torusGeometry args={[0.068, 0.014, 6, 12]} />
                    <meshStandardMaterial color="#8a6f4d" roughness={0.65} />
                  </mesh>
                ))}
              </group>
            )}
          </group>
        ))}
      </group>
      <HoofLeg x={0.48} z={0.24} topY={0.62} radius={0.078} color={face} hoof="#33261c" />
      <HoofLeg x={0.48} z={-0.24} topY={0.62} radius={0.078} color={face} hoof="#33261c" />
      <HoofLeg x={-0.52} z={0.26} topY={0.66} radius={0.085} color={face} hoof="#33261c" />
      <HoofLeg x={-0.52} z={-0.26} topY={0.66} radius={0.085} color={face} hoof="#33261c" />
      {/* ekor wol */}
      <Ball position={[-0.84, 1.02, 0]} scale={[0.17, 0.24, 0.17]} color={wool} roughness={0.98} />
      <Ball position={[-0.88, 0.8, 0]} scale={[0.13, 0.17, 0.13]} color="#e6dac4" roughness={0.98} />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Kaki unggas                                                         */
/* ------------------------------------------------------------------ */
const BirdLeg: React.FC<{ x: number; z: number; topY: number; color: string; webbed?: boolean }> = ({
  x,
  z,
  topY,
  color,
  webbed,
}) => (
  <group>
    <Limb from={[x, topY, z]} to={[x, 0.06, z]} radiusFrom={0.035} radiusTo={0.028} color={color} />
    {webbed ? (
      <mesh position={[x + 0.09, 0.025, z]} scale={[1.5, 0.28, 1]} castShadow>
        <sphereGeometry args={[0.11, 14, 10]} />
        <meshStandardMaterial color={color} roughness={0.72} />
      </mesh>
    ) : (
      <group>
        {[-0.55, 0, 0.55].map((a, i) => (
          <Limb
            key={i}
            from={[x, 0.04, z]}
            to={[x + Math.cos(a) * 0.17, 0.02, z + Math.sin(a) * 0.17]}
            radiusFrom={0.022}
            radiusTo={0.013}
            color={color}
          />
        ))}
        <Limb from={[x, 0.04, z]} to={[x - 0.11, 0.02, z]} radiusFrom={0.02} radiusTo={0.012} color={color} />
      </group>
    )}
  </group>
);

const Beak: React.FC<{ position: V3; size: number; color: string }> = ({ position, size, color }) => (
  <group position={position}>
    <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
      <coneGeometry args={[size * 0.62, size * 1.7, 12]} />
      <meshStandardMaterial color={color} roughness={0.55} />
    </mesh>
    <mesh position={[-size * 0.1, -size * 0.42, 0]} rotation={[0, 0, -Math.PI / 2 + 0.22]} castShadow>
      <coneGeometry args={[size * 0.45, size * 1.25, 12]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  </group>
);

/* ------------------------------------------------------------------ */
/* 4. Ayam — ayam jantan berjengger berekor panjang, induk, anak ayam   */
/* ------------------------------------------------------------------ */
export const Chicken: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const body = young ? '#f7d154' : male ? '#b5502a' : '#c98d54';
  const dark = young ? '#eebd3a' : male ? '#7a2f1d' : '#a06a38';
  const headScale = young ? 1.35 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      {/* badan telur miring */}
      <Ball position={[0, 0.62, 0]} scale={[0.52, 0.46, 0.4]} color={body} rotation={[0, 0, 0.35]} />
      <Ball position={[0.3, 0.72, 0]} scale={[0.34, 0.38, 0.34]} color={male ? '#d96f32' : body} />
      {/* bulu bersisik di sisi badan */}
      {[-1, 1].map((side) => (
        <FeatherScales
          key={side}
          center={[-0.05, 0.78, side * 0.38]}
          rows={3}
          cols={4}
          dx={0.19}
          dy={0.16}
          size={0.13}
          colors={young ? ['#f7d154', '#eebd3a'] : male ? ['#b5502a', '#d96f32', '#8f3c20'] : ['#c98d54', '#b57a42', '#dbab72']}
          side={side}
        />
      ))}
      {/* sayap berlapis */}
      {[-1, 1].map((side) => (
        <group key={side} position={[-0.08, 0.68, side * 0.4]} rotation={[side * 0.18, 0, 0.3]}>
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <Feather
                key={`${row}-${col}`}
                position={[0.16 - col * 0.14, -row * 0.11, side * row * 0.012]}
                rotation={[0, 0, -0.5 - col * 0.08]}
                length={0.17}
                width={0.075}
                color={row === 2 ? dark : body}
              />
            )),
          )}
        </group>
      ))}
      {/* ekor */}
      {male ? (
        <group position={[-0.48, 0.88, 0]}>
          {[-0.35, -0.18, 0, 0.18, 0.35].map((a, i) => (
            <Feather
              key={i}
              position={[-0.3, 0.32 - Math.abs(a) * 0.3, a * 0.55]}
              rotation={[a * 0.8, 0, 2.25 - Math.abs(a) * 0.5]}
              length={0.52}
              width={0.1}
              color={i % 2 ? '#1f6f5b' : '#274156'}
            />
          ))}
          {[-0.2, 0, 0.2].map((a, i) => (
            <Feather
              key={`s${i}`}
              position={[-0.18, 0.16, a * 0.5]}
              rotation={[a, 0, 2.5]}
              length={0.36}
              width={0.09}
              color="#d96f32"
            />
          ))}
        </group>
      ) : (
        <group position={[-0.48, 0.82, 0]}>
          {[-0.3, -0.12, 0.08, 0.28].map((a, i) => (
            <Feather
              key={i}
              position={[-0.14, 0.12 - Math.abs(a) * 0.12, a * 0.5]}
              rotation={[a * 0.7, 0, young ? 2.1 : 2.45]}
              length={young ? 0.16 : 0.28}
              width={0.085}
              color={dark}
            />
          ))}
        </group>
      )}
      {/* leher berbulu jarum ayam jantan */}
      {male &&
        Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return (
            <Feather
              key={i}
              position={[0.48 + Math.cos(a) * 0.05, 0.98, Math.sin(a) * 0.2]}
              rotation={[a * 0.35, 0, -1.15]}
              length={0.24}
              width={0.055}
              color="#e8a13a"
            />
          );
        })}
      {/* kepala */}
      <group position={[0.58, 1.12, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.21, 0.22, 0.19]} color={body} />
        <Beak position={[0.26, -0.02, 0]} size={young ? 0.075 : 0.095} color="#e8a13a" />
        {[-1, 1].map((side) => (
          <Eye key={side} position={[0.1, 0.06, side * 0.17]} size={young ? 0.052 : 0.042} ring={male ? '#e8dcc8' : undefined} />
        ))}
        {/* jengger */}
        {!young &&
          [0.14, 0.02, -0.1, -0.2].map((x, i) => (
            <Ball
              key={i}
              position={[x, 0.24 + Math.sin(i * 1.2) * 0.035, 0]}
              scale={[0.085, male ? 0.15 : 0.09, 0.045]}
              color="#c62f3b"
              roughness={0.62}
            />
          ))}
        {/* pial */}
        {!young &&
          [-1, 1].map((side) => (
            <Ball
              key={side}
              position={[0.14, -0.26, side * 0.07]}
              scale={[0.075, male ? 0.16 : 0.1, 0.05]}
              color="#c62f3b"
              roughness={0.62}
            />
          ))}
      </group>
      <BirdLeg x={0.14} z={0.18} topY={0.34} color="#e8a13a" />
      <BirdLeg x={0.14} z={-0.18} topY={0.34} color="#e8a13a" />
      {/* taji ayam jantan */}
      {male &&
        [-1, 1].map((side) => (
          <mesh key={side} position={[0.02, 0.14, side * 0.18]} rotation={[0, 0, 1.9]} castShadow>
            <coneGeometry args={[0.028, 0.14, 8]} />
            <meshStandardMaterial color="#d9c9a8" roughness={0.55} />
          </mesh>
        ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Bebek — bebek jantan berkepala hijau, induk cokelat, anak bebek   */
/* ------------------------------------------------------------------ */
export const Duck: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const body = young ? '#f7d154' : male ? '#9aa3a8' : '#a97c50';
  const headScale = young ? 1.35 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <Ball position={[0, 0.52, 0]} scale={[0.62, 0.42, 0.42]} color={body} rotation={[0, 0, 0.12]} />
      <Ball position={[0.42, 0.58, 0]} scale={[0.34, 0.36, 0.36]} color={male ? '#7a3b2e' : body} />
      {[-1, 1].map((side) => (
        <FeatherScales
          key={side}
          center={[-0.12, 0.66, side * 0.4]}
          rows={3}
          cols={4}
          dx={0.21}
          dy={0.15}
          size={0.14}
          colors={young ? ['#f7d154', '#eebd3a'] : male ? ['#9aa3a8', '#7d878d', '#b4bcc0'] : ['#a97c50', '#8f653c', '#c09a68']}
          side={side}
        />
      ))}
      {/* sayap dengan cermin biru */}
      {[-1, 1].map((side) => (
        <group key={side} position={[-0.14, 0.62, side * 0.42]} rotation={[side * 0.15, 0, 0.22]}>
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => (
              <Feather
                key={`${row}-${col}`}
                position={[0.14 - col * 0.17, -row * 0.1, side * row * 0.012]}
                rotation={[0, 0, -0.42]}
                length={0.2}
                width={0.085}
                color={row === 1 && col > 0 && !young ? '#2e5f9e' : young ? '#eebd3a' : male ? '#6d777d' : '#8f653c'}
              />
            )),
          )}
        </group>
      ))}
      {/* ekor, bulu keriting bebek jantan */}
      <Feather position={[-0.66, 0.66, 0]} rotation={[0, 0, 2.65]} length={0.26} width={0.13} color={body} />
      {male && (
        <mesh position={[-0.72, 0.82, 0]} rotation={[0, 0, 0.8]} castShadow>
          <torusGeometry args={[0.09, 0.028, 8, 16, 3.6]} />
          <meshStandardMaterial color="#2e2a26" roughness={0.8} />
        </mesh>
      )}
      {/* leher dan kepala */}
      <Limb from={[0.55, 0.68, 0]} to={[0.78, 0.94, 0]} radiusFrom={0.17} radiusTo={0.15} color={male ? '#1f7a4d' : body} />
      {male && (
        <mesh position={[0.68, 0.8, 0]} rotation={[0, 0, -0.65]} castShadow>
          <torusGeometry args={[0.165, 0.035, 8, 20]} />
          <meshStandardMaterial color="#ffffff" roughness={0.8} />
        </mesh>
      )}
      <group position={[0.86, 1.04, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.24, 0.23, 0.21]} color={male ? '#1f7a4d' : body} />
        {/* paruh pipih lebar */}
        <Ball position={[0.3, -0.05, 0]} scale={[0.24, 0.075, 0.17]} color={young ? '#e8a13a' : male ? '#f2c230' : '#d98a3a'} roughness={0.55} />
        <Ball position={[0.3, -0.13, 0]} scale={[0.2, 0.05, 0.14]} color={male ? '#d9a91f' : '#c2742e'} roughness={0.6} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball position={[0.38, 0.015, side * 0.07]} scale={[0.035, 0.025, 0.03]} color="#8a5a1d" />
            <Eye position={[0.12, 0.07, side * 0.19]} size={young ? 0.052 : 0.042} />
            {!male && !young && (
              <Ball position={[0.02, 0.1, side * 0.2]} scale={[0.16, 0.045, 0.03]} color="#6d4a2a" rotation={[0, side * 0.3, 0.15]} />
            )}
          </group>
        ))}
      </group>
      <BirdLeg x={0.08} z={0.2} topY={0.26} color="#e07b2a" webbed />
      <BirdLeg x={0.08} z={-0.2} topY={0.26} color="#e07b2a" webbed />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 6. Angsa — angsa jantan berbenjol, induk, anak angsa                 */
/* ------------------------------------------------------------------ */
export const Goose: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const body = young ? '#e8d98a' : '#f6f3ec';
  const shade = young ? '#d9c46a' : '#ddd6c8';
  const headScale = young ? 1.3 : 1;
  const neckTop = male ? 1.62 : 1.5;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      <Ball position={[0, 0.58, 0]} scale={[0.68, 0.46, 0.46]} color={body} rotation={[0, 0, 0.1]} />
      <Ball position={[0.44, 0.62, 0]} scale={[0.36, 0.4, 0.4]} color={body} />
      {[-1, 1].map((side) => (
        <FeatherScales
          key={side}
          center={[-0.14, 0.74, side * 0.44]}
          rows={3}
          cols={4}
          dx={0.23}
          dy={0.16}
          size={0.15}
          colors={[body, shade]}
          side={side}
        />
      ))}
      {/* sayap berlapis panjang */}
      {[-1, 1].map((side) => (
        <group key={side} position={[-0.16, 0.7, side * 0.46]} rotation={[side * 0.14, 0, 0.2]}>
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <Feather
                key={`${row}-${col}`}
                position={[0.18 - col * 0.17, -row * 0.11, side * row * 0.012]}
                rotation={[0, 0, -0.38]}
                length={0.22}
                width={0.09}
                color={row === 2 ? shade : body}
              />
            )),
          )}
        </group>
      ))}
      <Feather position={[-0.74, 0.74, 0]} rotation={[0, 0, 2.7]} length={0.28} width={0.15} color={shade} />
      {/* leher panjang melengkung S */}
      <Limb from={[0.58, 0.78, 0]} to={[0.82, 1.12, 0]} radiusFrom={0.17} radiusTo={0.14} color={body} />
      <Limb from={[0.82, 1.12, 0]} to={[0.78, neckTop - 0.18, 0]} radiusFrom={0.14} radiusTo={0.115} color={body} />
      <Limb from={[0.78, neckTop - 0.18, 0]} to={[0.92, neckTop, 0]} radiusFrom={0.115} radiusTo={0.105} color={body} />
      {/* kepala */}
      <group position={[1.0, neckTop + 0.04, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.25, 0.21, 0.19]} color={body} />
        <Ball position={[0.32, -0.05, 0]} scale={[0.24, 0.09, 0.15]} color="#e07b2a" roughness={0.55} />
        <Ball position={[0.3, -0.14, 0]} scale={[0.19, 0.055, 0.12]} color="#c9661f" roughness={0.6} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ball position={[0.4, 0.01, side * 0.06]} scale={[0.035, 0.025, 0.03]} color="#8a4a1d" />
            <Eye position={[0.12, 0.07, side * 0.17]} size={young ? 0.052 : 0.042} ring={young ? undefined : '#e8e0d0'} />
          </group>
        ))}
        {/* benjol di pangkal paruh angsa jantan */}
        {male && <Ball position={[0.16, 0.16, 0]} scale={[0.11, 0.12, 0.1]} color="#e07b2a" roughness={0.55} />}
        {!male && !young && <Ball position={[0.16, 0.12, 0]} scale={[0.07, 0.07, 0.07]} color="#e07b2a" roughness={0.55} />}
      </group>
      <BirdLeg x={0.1} z={0.22} topY={0.3} color="#e07b2a" webbed />
      <BirdLeg x={0.1} z={-0.22} topY={0.3} color="#e07b2a" webbed />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* 7. Merpati — jantan berleher mengkilap, betina, anak merpati         */
/* ------------------------------------------------------------------ */
export const Pigeon: React.FC<AnimalProps> = ({ position, scale = 1, rotationY = 0, variant = 'betina' }) => {
  const male = variant === 'jantan';
  const young = variant === 'anakan';
  const body = young ? '#b8b0a4' : male ? '#8d99ae' : '#a8b0bc';
  const dark = young ? '#9a9184' : '#5d6b82';
  const headScale = young ? 1.3 : 1;
  return (
    <group position={position} scale={scale * variantScale(variant)} rotation={[0, rotationY, 0]}>
      {/* badan gembung dada membusung */}
      <Ball position={[0, 0.52, 0]} scale={[0.52, 0.44, 0.38]} color={body} rotation={[0, 0, 0.3]} />
      <Ball position={[0.32, 0.62, 0]} scale={[0.32, 0.38, 0.32]} color={male ? '#6d7f9e' : body} />
      {[-1, 1].map((side) => (
        <FeatherScales
          key={side}
          center={[-0.1, 0.68, side * 0.36]}
          rows={3}
          cols={4}
          dx={0.18}
          dy={0.14}
          size={0.125}
          colors={[body, dark, '#c3ccd8']}
          side={side}
        />
      ))}
      {/* sayap dengan dua garis hitam */}
      {[-1, 1].map((side) => (
        <group key={side} position={[-0.1, 0.62, side * 0.38]} rotation={[side * 0.16, 0, 0.28]}>
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <Feather
                key={`${row}-${col}`}
                position={[0.16 - col * 0.15, -row * 0.1, side * row * 0.012]}
                rotation={[0, 0, -0.48]}
                length={0.19}
                width={0.08}
                color={
                  !young && col >= 2 && row >= 1
                    ? '#333c4a'
                    : row === 2
                      ? dark
                      : body
                }
              />
            )),
          )}
        </group>
      ))}
      {/* ekor kipas berbulu satuan */}
      <group position={[-0.5, 0.58, 0]}>
        {[-0.32, -0.19, -0.06, 0.07, 0.2, 0.33].map((a, i) => (
          <Feather
            key={i}
            position={[-0.24, -0.05, a * 0.62]}
            rotation={[a * 0.85, 0, 3.02]}
            length={0.3}
            width={0.075}
            color={i % 2 ? dark : '#46536a'}
          />
        ))}
      </group>
      {/* leher mengkilap hijau-ungu merpati jantan */}
      <Limb
        from={[0.42, 0.72, 0]}
        to={[0.62, 0.98, 0]}
        radiusFrom={male ? 0.2 : 0.17}
        radiusTo={0.15}
        color={male ? '#1f8a6d' : '#7d8aa0'}
      />
      {male && (
        <mesh position={[0.56, 0.9, 0]} rotation={[0, 0, -0.6]} castShadow>
          <torusGeometry args={[0.17, 0.045, 9, 20]} />
          <meshStandardMaterial color="#6d3b8a" roughness={0.35} metalness={0.35} />
        </mesh>
      )}
      {/* kepala */}
      <group position={[0.7, 1.08, 0]} scale={headScale}>
        <Ball position={[0, 0, 0]} scale={[0.2, 0.2, 0.18]} color={male ? '#4a5a75' : body} />
        <Beak position={[0.24, -0.03, 0]} size={young ? 0.07 : 0.085} color="#4a4038" />
        {/* cere putih di pangkal paruh */}
        <Ball position={[0.17, 0.05, 0]} scale={[0.07, 0.055, 0.07]} color="#f0ebe2" roughness={0.75} />
        {[-1, 1].map((side) => (
          <Eye
            key={side}
            position={[0.09, 0.06, side * 0.16]}
            size={young ? 0.05 : 0.044}
            ring={young ? undefined : '#d96f32'}
          />
        ))}
      </group>
      <BirdLeg x={0.12} z={0.16} topY={0.28} color="#c23b4e" />
      <BirdLeg x={0.12} z={-0.16} topY={0.28} color="#c23b4e" />
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Katalog                                                             */
/* ------------------------------------------------------------------ */
export const ANIMAL_CATALOG = [
  { name: 'Sapi', note: 'Banteng berpunuk bercincin hidung, induk berambing, pedet berkepala besar', Component: Cow, scale: 0.74 },
  { name: 'Kambing', note: 'Bandot berjanggut bertanduk besar, induk berambing, cempe', Component: Goat, scale: 0.88 },
  { name: 'Domba', note: 'Domba jantan bertanduk melingkar, induk berwol tebal, anak domba', Component: Sheep, scale: 0.9 },
  { name: 'Ayam', note: 'Ayam jantan berjengger berekor panjang bertaji, induk, anak ayam kuning', Component: Chicken, scale: 1.05 },
  { name: 'Bebek', note: 'Bebek jantan berkepala hijau bercincin putih, induk cokelat, anak bebek', Component: Duck, scale: 1.02 },
  { name: 'Angsa', note: 'Angsa jantan berbenjol dan berleher panjang, induk, anak angsa', Component: Goose, scale: 0.92 },
  { name: 'Merpati', note: 'Merpati jantan berleher mengkilap hijau-ungu, betina, anak merpati', Component: Pigeon, scale: 1.08 },
] as const;
