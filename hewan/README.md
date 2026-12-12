# Aset Hewan Kebun Raka Baru

7 hewan 3D buatan baru untuk Kebun Raka Baru, dibuat sedetail mungkin.
Tiap hewan punya 3 varian: **jantan**, **betina**, dan **anakan**.

1. Sapi (`Cow`) — banteng berpunuk bercincin hidung, induk berambing, pedet
2. Kambing (`Goat`) — bandot berjanggut bertanduk besar, induk berambing, cempe
3. Domba (`Sheep`) — domba jantan bertanduk melingkar, induk berwol tebal, anak domba
4. Ayam (`Chicken`) — ayam jantan berjengger berekor panjang bertaji, induk, anak ayam
5. Bebek (`Duck`) — bebek jantan berkepala hijau bercincin putih, induk cokelat, anak bebek
6. Angsa (`Goose`) — angsa jantan berbenjol berleher panjang, induk, anak angsa
7. Merpati (`Pigeon`) — merpati jantan berleher mengkilap hijau-ungu, betina, anak merpati

## Pemakaian

```tsx
import { Cow, Chicken } from './src/assets/animals';

<Cow variant="jantan" position={[0, 0, 0]} />
<Cow variant="betina" position={[3, 0, 0]} />
<Cow variant="anakan" position={[6, 0, 0]} />
<Chicken variant="jantan" rotationY={0.6} />
```

Props bersama: `position`, `scale`, `rotationY`, `variant`
(`'jantan' | 'betina' | 'anakan'`). Hewan menghadap ke +X dan kakinya
menapak di y=0.

## Pratinjau

```bash
bun install
bun run dev
```

![Katalog hewan](preview/katalog-hewan-hp.png)
