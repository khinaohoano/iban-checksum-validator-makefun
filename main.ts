// Bulk IBAN checksum validator: one answer line ("CC VALID" / "CC INVALID") per input line.
//
// Works on raw UTF-8 bytes, with no string decoding. Every byte of a non-ASCII character is
// >= 0x80, so it never looks like a space, letter, digit or LF; it only makes its line INVALID.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const MAX_LEN = 34;
// The current line, spaces removed and upper-cased. Reused for every line.
const line = new Uint8Array(MAX_LEN);

// The stripped line is in line[0..n-1], 15 <= n <= 34, and starts with two letters.
function checksumOk(n: number): boolean {
  if (line[2] < 48 || line[2] > 57 || line[3] < 48 || line[3] > 57) return false;
  let r = 0;
  // Walk positions 4..n-1, then 0..3: the "first 4 moved to the end" order.
  for (let k = 4; k < n + 4; k++) {
    const c = line[k < n ? k : k - n];
    if (c >= 48 && c <= 57) {
      r = r * 10 + c - 48;
    } else if (c >= 65 && c <= 90) {
      r = r * 100 + c - 55; // A-Z is 10-35: two digits at once
    } else {
      return false;
    }
    if (r > 10_000_000) r %= 97; // keeps r * 100 + 35 a small integer
  }
  return r % 97 === 1;
}

function solve(input: Uint8Array): Uint8Array {
  const end = input.length;
  let lines = 1;
  for (let k = input.indexOf(10); k >= 0; k = input.indexOf(10, k + 1)) lines++;
  // The longest answer, "CC INVALID\n", is 11 bytes.
  const out = Buffer.allocUnsafe(lines * 11);
  let o = 0;
  let i = 0;
  while (i < end) {
    let n = 0;
    let c = 0;
    for (; i < end && (c = input[i]) !== 10; i++) {
      if (c === 32) continue;
      if (c >= 97 && c <= 122) c -= 32;
      if (n < MAX_LEN) line[n] = c;
      n++;
    }
    i++; // the LF
    let ok = false;
    if (n < 2 || line[0] < 65 || line[0] > 90 || line[1] < 65 || line[1] > 90) {
      out[o] = out[o + 1] = 88;
    } else {
      out[o] = line[0];
      out[o + 1] = line[1];
      ok = n >= 15 && n <= MAX_LEN && checksumOk(n);
    }
    out[o + 2] = 32;
    o += 3;
    if (!ok) {
      out[o++] = 73; // "IN"
      out[o++] = 78;
    }
    out[o] = 86; // "VALID\n"
    out[o + 1] = 65;
    out[o + 2] = 76;
    out[o + 3] = 73;
    out[o + 4] = 68;
    out[o + 5] = 10;
    o += 6;
  }
  return out.subarray(0, o);
}

const name = readdirSync(inputDir).find((f) => f.endsWith('.in'))!;
const input = readFileSync(join(inputDir, name));
writeFileSync(join(outputDir, name.slice(0, -3) + '.out'), solve(input));
