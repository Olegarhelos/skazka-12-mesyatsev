/* Pure JS ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level M, Versions 1..10) */
(function (root) {
  "use strict";

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // [version, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] for Level M
  const M_SPECS = [
    null,
    [1, 10, 1, 16, 0, 0],
    [2, 16, 1, 28, 0, 0],
    [3, 26, 1, 44, 0, 0],
    [4, 18, 2, 32, 0, 0],
    [5, 24, 2, 43, 0, 0],
    [6, 16, 4, 27, 0, 0],
    [7, 18, 4, 31, 0, 0],
    [8, 22, 2, 38, 2, 39],
    [9, 22, 3, 36, 2, 37],
    [10, 26, 4, 43, 1, 44],
  ];

  const ALIGN_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
  ];

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63));
      else out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
    }
    return out;
  }

  function chooseVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const s = M_SPECS[v];
      const totalData = s[2] * s[3] + s[4] * s[5];
      const overheadBits = 4 + (v <= 9 ? 8 : 16);
      const maxBytes = Math.floor((totalData * 8 - overheadBits) / 8);
      if (byteLen <= maxBytes) return v;
    }
    throw new Error("URL is too long for QR version 10 (max ~213 bytes)");
  }

  function encodeDataBits(bytes, version) {
    const s = M_SPECS[version];
    const totalData = s[2] * s[3] + s[4] * s[5];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = totalData * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let pi = 0;
    while (bits.length < maxBits) {
      pushBits(padBytes[pi % 2], 8);
      pi++;
    }

    const codewords = new Uint8Array(totalData);
    for (let i = 0; i < totalData; i++) {
      let val = 0;
      for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b];
      codewords[i] = val;
    }
    return codewords;
  }

  function interleaveCodewords(dataCodewords, version) {
    const [, ecLen, g1Count, g1Size, g2Count, g2Size] = M_SPECS[version];
    const blocks = [];
    const ecs = [];
    let offset = 0;

    for (let i = 0; i < g1Count; i++) {
      const blk = dataCodewords.slice(offset, offset + g1Size);
      offset += g1Size;
      blocks.push(blk);
      ecs.push(rsComputeEC(blk, ecLen));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = dataCodewords.slice(offset, offset + g2Size);
      offset += g2Size;
      blocks.push(blk);
      ecs.push(rsComputeEC(blk, ecLen));
    }

    const result = [];
    const maxDataLen = Math.max(g1Size, g2Size);
    for (let c = 0; c < maxDataLen; c++) {
      for (let b = 0; b < blocks.length; b++) {
        if (c < blocks[b].length) result.push(blocks[b][c]);
      }
    }
    for (let c = 0; c < ecLen; c++) {
      for (let b = 0; b < ecs.length; b++) {
        result.push(ecs[b][c]);
      }
    }
    return result;
  }

  function bchFormatBits(ecLevelBits, maskId) {
    const data = (ecLevelBits << 3) | maskId;
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 4; i >= 0; i--) {
      if (rem & (1 << (i + 10))) rem ^= poly << i;
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function bchVersionBits(version) {
    let rem = version << 12;
    const poly = 0x1f25;
    for (let i = 5; i >= 0; i--) {
      if (rem & (1 << (i + 12))) rem ^= poly << i;
    }
    return (version << 12) | rem;
  }

  function createEmptyMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size).fill(-1)); // -1 = empty
  }

  function placeFinder(mat, fixed, r0, c0) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= mat.length || c < 0 || c >= mat.length) continue;
        let dark = 0;
        if (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) {
          if (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)) {
            dark = 1;
          }
        }
        mat[r][c] = dark;
        fixed[r][c] = 1;
      }
    }
  }

  function placeAlignment(mat, fixed, cr, cc) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0) ? 1 : 0;
        mat[cr + dr][cc + dc] = dark;
        fixed[cr + dr][cc + dc] = 1;
      }
    }
  }

  function placeFormat(mat, size, fmt) {
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1; // i=0 is LSB, i=14 is MSB
      // Strip 1 around top-left finder: bit 14 (MSB) at (8,0) .. bit 0 (LSB) at (0,8)
      if (i < 6) mat[i][8] = bit;
      else if (i < 8) mat[i + 1][8] = bit;
      else if (i === 8) mat[8][7] = bit;
      else mat[8][14 - i] = bit;

      // Strip 2 split between bottom-left and top-right: bit 0 at (8,size-1) .. bit 14 at (size-1,8)
      if (i < 8) mat[8][size - 1 - i] = bit;
      else mat[size - 15 + i][8] = bit;
    }
  }

  function maskFn(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
    return false;
  }

  function penaltyScore(mat, size) {
    let score = 0;
    // Rule 1: runs of 5+
    for (let r = 0; r < size; r++) {
      let runCol = 1;
      let runRow = 1;
      for (let c = 1; c < size; c++) {
        if (mat[r][c] === mat[r][c - 1]) runRow++;
        else {
          if (runRow >= 5) score += 3 + (runRow - 5);
          runRow = 1;
        }
        if (mat[c][r] === mat[c - 1][r]) runCol++;
        else {
          if (runCol >= 5) score += 3 + (runCol - 5);
          runCol = 1;
        }
      }
      if (runRow >= 5) score += 3 + (runRow - 5);
      if (runCol >= 5) score += 3 + (runCol - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) score += 3;
      }
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) if (mat[r][c]) dark++;
    }
    const pct = (dark * 100) / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function buildQrMatrix(text) {
    const bytes = utf8Bytes(text);
    const version = chooseVersion(bytes.length);
    const size = version * 4 + 17;
    const dataCw = encodeDataBits(bytes, version);
    const allCw = interleaveCodewords(dataCw, version);

    const dataBits = [];
    for (const cw of allCw) {
      for (let b = 7; b >= 0; b--) dataBits.push((cw >> b) & 1);
    }

    const base = createEmptyMatrix(size);
    const fixed = createEmptyMatrix(size);
    for (let r = 0; r < size; r++) fixed[r].fill(0);

    placeFinder(base, fixed, 0, 0);
    placeFinder(base, fixed, 0, size - 7);
    placeFinder(base, fixed, size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      if (!fixed[6][i]) { base[6][i] = bit; fixed[6][i] = 1; }
      if (!fixed[i][6]) { base[i][6] = bit; fixed[i][6] = 1; }
    }

    // Alignment patterns (skip only the 3 finder corners)
    const pos = ALIGN_POS[version];
    const lastPos = pos[pos.length - 1];
    for (const r of pos) {
      for (const c of pos) {
        if ((r === 6 && c === 6) || (r === 6 && c === lastPos) || (r === lastPos && c === 6)) continue;
        placeAlignment(base, fixed, r, c);
      }
    }

    // Dark module + reserve format info cells
    base[4 * version + 9][8] = 1;
    fixed[4 * version + 9][8] = 1;
    for (let i = 0; i < 9; i++) {
      if (!fixed[8][i]) fixed[8][i] = 1;
      if (!fixed[i][8]) fixed[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      fixed[8][size - 1 - i] = 1;
      if (i < 7) fixed[size - 1 - i][8] = 1;
    }

    // Version info for V7+
    if (version >= 7) {
      const vbits = bchVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vbits >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        base[r][c] = bit; fixed[r][c] = 1;
        base[c][r] = bit; fixed[c][r] = 1;
      }
    }

    // Place data bits in zig-zag
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!fixed[r][c]) {
            base[r][c] = bitIdx < dataBits.length ? dataBits[bitIdx] : 0;
            bitIdx++;
          }
        }
      }
      upward = !upward;
    }

    // Pick best mask
    let bestMat = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const mat = base.map((row) => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!fixed[r][c] && maskFn(m, r, c)) {
            mat[r][c] ^= 1;
          }
        }
      }
      // EC level M = 00
      placeFormat(mat, size, bchFormatBits(0b00, m));
      const sc = penaltyScore(mat, size);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = mat;
      }
    }
    return bestMat;
  }

  function renderToCanvas(canvas, text, opts) {
    const matrix = buildQrMatrix(text);
    const n = matrix.length;
    const quiet = (opts && opts.quiet) || 4;
    const total = n + quiet * 2;
    const targetPx = (opts && opts.size) || 260;
    const scale = Math.max(2, Math.floor(targetPx / total));
    const pxSize = total * scale;

    canvas.width = pxSize;
    canvas.height = pxSize;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pxSize, pxSize);
    ctx.fillStyle = "#0a172c";

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return pxSize;
  }

  const api = { buildQrMatrix, renderToCanvas };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.QRCodeGen = api;
})(typeof window !== "undefined" ? window : globalThis);
