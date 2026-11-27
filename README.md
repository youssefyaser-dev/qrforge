# QR Forge

A QR code generator with no libraries. It encodes text, adds Reed-Solomon error correction, lays out the symbol, picks the best mask and draws it as SVG.

![QR Forge](docs/screenshots/qr.png)

## What is covered
- Versions 1 to 6 (up to 134 bytes at level L), levels L, M, Q and H.
- Numeric, alphanumeric and byte modes, picked automatically.
- Multi block interleaving, finder, timing and alignment patterns, both copies of the format information, and all eight masks scored with the standard penalty rules.

## Tests
The encoder is checked against published values: the data and error correction words for `HELLO WORLD` at version 1-M, the generator polynomial for 7 error words and the format information strings. Other tests cover capacity, mode detection, symbol structure, determinism and that the chosen mask has the lowest penalty.

## Run
```
npm test
npm start   # http://localhost:8800
```
