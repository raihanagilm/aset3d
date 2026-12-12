# Kebun Raka Baru — Aset Pohon

Tahap aset pertama untuk Kebun Raka Baru, dibuat 2026-12-12 atas permintaan Raihan.
Sepuluh pohon ini buatan baru, bukan dari aset asli Raihan, dan game-nya belum dibuat.
Bentuknya lebar dan rapi, daunnya berumpun detail (bukan bola mulus), dan untuk sementara tanpa buah (koreksi Raihan 2026-12-12).

## Isi

1. Rambutan Raksasa — batang besar, kanopi lebar dan padat
2. Mangga — kanopi oval sangat lebar, daun hijau tua
3. Kelapa — batang melengkung, pelepah panjang melebar
4. Pisang — daun lebar menyebar rapi, ada anakan
5. Rumpun Bambu — batang beruas hijau-kuning, daun tipis, ada rebung
6. Ketapang — cabang mendatar, daun payung pipih bertingkat
7. Pinus — tajuk kerucut lebar berlapis rapi
8. Beringin — akar papan, akar gantung, kanopi sangat lebar
9. Jambu Air — kanopi lebar, daun hijau mengilap
10. Flamboyan — payung sangat lebar, bunga oranye-merah

## Pakai

Komponen ada di `src/assets/trees/Trees.tsx`. Semua menerima prop yang sama:

```tsx
import { RambutanTree } from './assets/trees';

<RambutanTree position={[0, 0, 0]} scale={1} rotationY={0.4} />
```

Buah untuk sementara tidak dipakai: `showFruit` bawaan `false` di semua pohon.
Katalog lengkap beserta nama dan keterangan ada di `TREE_CATALOG`.

## Pratinjau

```bash
bun run dev
```

Buka alamat yang ditampilkan Vite. Tiap kartu pohon bisa digeser untuk diputar.
