// Pure-JS local QR Code SVG generator (Byte mode, ECC-M, Versions 1-10).
// Keeps TOTP secrets strictly in the browser without external QR API requests.
(function (root) {
  "use strict";

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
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

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (const byte of data) {
      const factor = byte ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecCount - 1] = 0;
      for (let i = 0; i < ecCount; i++) {
        rem[i] ^= gfMul(gen[i + 1], factor);
      }
    }
    return rem;
  }

  // Version tables for ECC Level M: [totalDataBytes, ecBytesPerBlock, blocksGroup1, dataBytesGroup1, blocksGroup2, dataBytesGroup2, alignmentPositions]
  const VERSIONS_M = {
    1:  [16, 10, 1, 16, 0, 0, []],
    2:  [28, 16, 1, 28, 0, 0, [6, 18]],
    3:  [44, 26, 1, 44, 0, 0, [6, 22]],
    4:  [64, 18, 2, 32, 0, 0, [6, 26]],
    5:  [86, 24, 2, 43, 0, 0, [6, 30]],
    6:  [108, 16, 4, 27, 0, 0, [6, 34]],
    7:  [124, 18, 4, 31, 0, 0, [6, 22, 38]],
    8:  [154, 22, 2, 38, 2, 39, [6, 24, 42]],
    9:  [182, 22, 3, 36, 2, 37, [6, 26, 46]],
    10: [216, 26, 4, 43, 1, 44, [6, 28, 50]],
  };

  function encodeData(bytes) {
    let ver = 0;
    for (let v = 1; v <= 10; v++) {
      const cap = VERSIONS_M[v][0];
      const headerBits = v <= 9 ? 4 + 8 : 4 + 16;
      if (headerBits + bytes.length * 8 <= cap * 8) {
        ver = v;
        break;
      }
    }
    if (!ver) throw new Error("Payload too long for QR v1-10");

    const [totalData, ecPerBlock, b1, d1, b2, d2, align] = VERSIONS_M[ver];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);
    const pads = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxBits) {
      pushBits(pads[padIdx++ & 1], 8);
    }

    const codewords = new Uint8Array(totalData);
    for (let i = 0; i < totalData; i++) {
      let byte = 0;
      for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
      codewords[i] = byte;
    }

    const blocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < b1; i++) {
      const slice = codewords.subarray(offset, offset + d1);
      blocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, ecPerBlock));
      offset += d1;
    }
    for (let i = 0; i < b2; i++) {
      const slice = codewords.subarray(offset, offset + d2);
      blocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, ecPerBlock));
      offset += d2;
    }

    const interleaved = [];
    const maxDataLen = Math.max(d1, d2);
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of blocks) if (i < blk.length) interleaved.push(blk[i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const ec of ecBlocks) interleaved.push(ec[i]);
    }

    return { ver, align, data: new Uint8Array(interleaved) };
  }

  function buildMatrix(ver, align, data) {
    const size = ver * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          setFunc(r, c, dist !== 2 && dist !== 4);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
        const cr = align[i], cc = align[j];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { setFunc(8, i, false); setFunc(i, 8, false); }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      if (i < 7) setFunc(size - 1 - i, 8, false);
    }

    // Reserve version info for v >= 7
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const bits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = ((bits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data bits
    let bitIdx = 0;
    const totalBits = data.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          if (!isFunc[r][c] && bitIdx < totalBits) {
            modules[r][c] = (data[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
        }
      }
    }

    // Choose best mask (0..7)
    let bestMask = 0;
    let bestPenalty = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = modules.map((row, r) =>
        row.map((val, c) => {
          if (isFunc[r][c]) return val;
          let invert = false;
          if (mask === 0) invert = (r + c) % 2 === 0;
          else if (mask === 1) invert = r % 2 === 0;
          else if (mask === 2) invert = c % 3 === 0;
          else if (mask === 3) invert = (r + c) % 3 === 0;
          else if (mask === 4) invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          else if (mask === 5) invert = ((r * c) % 2) + ((r * c) % 3) === 0;
          else if (mask === 6) invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
          else invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
          return invert ? val ^ 1 : val;
        }),
      );
      const pen = penaltyScore(m, size);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMask = mask;
      }
    }

    // Apply best mask
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isFunc[r][c]) continue;
        let invert = false;
        if (bestMask === 0) invert = (r + c) % 2 === 0;
        else if (bestMask === 1) invert = r % 2 === 0;
        else if (bestMask === 2) invert = c % 3 === 0;
        else if (bestMask === 3) invert = (r + c) % 3 === 0;
        else if (bestMask === 4) invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        else if (bestMask === 5) invert = ((r * c) % 2) + ((r * c) % 3) === 0;
        else if (bestMask === 6) invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        else invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        if (invert) modules[r][c] ^= 1;
      }
    }

    // Write format info (ECC M = 0b00)
    const fmtData = (0b00 << 3) | bestMask;
    let fmtRem = fmtData;
    for (let i = 0; i < 10; i++) fmtRem = (fmtRem << 1) ^ ((fmtRem >>> 9) * 0x537);
    const fmtBits = ((fmtData << 10) | fmtRem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) modules[8][i] = (fmtBits >>> i) & 1;
    modules[8][7] = (fmtBits >>> 6) & 1;
    modules[8][8] = (fmtBits >>> 7) & 1;
    modules[7][8] = (fmtBits >>> 8) & 1;
    for (let i = 9; i < 15; i++) modules[14 - i][8] = (fmtBits >>> i) & 1;
    for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = (fmtBits >>> i) & 1;
    for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = (fmtBits >>> i) & 1;

    return { modules, size };
  }

  function penaltyScore(m, size) {
    let penalty = 0;
    for (let r = 0; r < size; r++) {
      let runColor = m[r][0], runLen = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === runColor) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = m[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = m[0][c], runLen = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === runColor) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = m[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const sum = m[r][c] + m[r][c + 1] + m[r + 1][c] + m[r + 1][c + 1];
        if (sum === 0 || sum === 4) penalty += 3;
      }
    }
    return penalty;
  }

  function renderQrSvg(text, opts = {}) {
    const bytes = new TextEncoder().encode(text);
    const { ver, align, data } = encodeData(bytes);
    const { modules, size } = buildMatrix(ver, align, data);
    const quiet = opts.quiet ?? 2;
    const total = size + quiet * 2;
    let path = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
    const px = opts.size ?? 220;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR-код 2FA"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${path}" fill="#111417"/></svg>`;
  }

  root.NotCodeQR = { renderQrSvg };
})(typeof globalThis !== "undefined" ? globalThis : window);
