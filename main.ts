// Bulk IBAN checksum validator: one answer line ("CC VALID" / "CC INVALID") per input line.
//
// One pass over the raw UTF-8 bytes, no per-line strings. Working on bytes is safe: every byte of a
// non-ASCII character is >= 0x80, so it can never look like a letter, digit, space or LF, and a line
// holding one is invalid whatever its length.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Byte -> IBAN value: 0-9 for digits, 10-35 for letters of either case, else one of these.
const SPACE = 36;
const LF = 37;
const OTHER = 38;
const VALUE = new Uint8Array(256).fill(OTHER);
for (let d = 0; d < 10; d++) VALUE[48 + d] = d;
for (let a = 0; a < 26; a++) VALUE[65 + a] = VALUE[97 + a] = 10 + a;
VALUE[32] = SPACE;
VALUE[10] = LF;

// Writes the answers for src[0..end-1] to dst and returns how many bytes it wrote.
// Every line must end with an LF, the last one too, so the scans need no bounds check.
function solve(src: Uint8Array, end: number, dst: Uint8Array, value: Uint8Array): number {
  let i = 0;
  let o = 0;
  while (i < end) {
    let a = 0; // the values of the first four characters, spaces skipped
    let b = 0;
    let c = 0;
    let d = 0;
    let v = 0;
    let valid = false;
    while ((a = value[src[i++]]) === SPACE);
    v = a;
    if (a >= 10 && a < 36) {
      while ((b = value[src[i++]]) === SPACE);
      v = b;
    }
    if (a < 10 || a > 35 || b < 10 || b > 35) {
      a = b = 33; // XX
    } else {
      while ((c = value[src[i++]]) === SPACE);
      v = c;
      if (c < 10) {
        while ((d = value[src[i++]]) === SPACE);
        v = d;
        if (d < 10) {
          // Positions 5 onward, reduced only when the next step could pass 2^31.
          let r = 0;
          let n = 4;
          while ((v = value[src[i++]]) <= SPACE) {
            if (v < 10) r = r * 10 + v;
            else if (v !== SPACE) r = r * 100 + v;
            else continue;
            if (++n > 34) break;
            if (r >= 10000000) r %= 97;
          }
          // Then the first four: two letters (two digits each) and the two check digits.
          valid =
            v === LF && n >= 15 &&
            ((r % 97) * 1000000 + a * 10000 + b * 100 + c * 10 + d) % 97 === 1;
        }
      }
    }
    while (v !== LF) v = value[src[i++]]; // the rest of a line already known to be invalid

    dst[o] = a + 55;
    dst[o + 1] = b + 55;
    dst[o + 2] = 32;
    o += 3;
    if (!valid) {
      dst[o] = 73; // I
      dst[o + 1] = 78; // N
      o += 2;
    }
    dst[o] = 86; // V
    dst[o + 1] = 65; // A
    dst[o + 2] = 76; // L
    dst[o + 3] = 73; // I
    dst[o + 4] = 68; // D
    dst[o + 5] = 10;
    o += 6;
  }
  return o;
}

const name = readdirSync(inputDir).find((f) => f.endsWith('.in'));
if (name === undefined) throw new Error(`no .in file in ${inputDir}`);
let src = readFileSync(inputDir + '/' + name);
if (src.length > 0 && src[src.length - 1] !== 10) src = Buffer.concat([src, Buffer.from('\n')]);
// Every line has at least its LF and gets at most 11 bytes ("CC INVALID\n"), so this always fits.
const dst = Buffer.allocUnsafe(src.length * 11);
const size = solve(src, src.length, dst, VALUE);
writeFileSync(outputDir + '/' + name.slice(0, -3) + '.out', dst.subarray(0, size));
