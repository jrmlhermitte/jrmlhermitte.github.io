// Interactive Astrophotography Simulator: Hazy Ring + 1 Bright Guide Star
// Pure client-side Monte Carlo (Poisson photons + skyglow + read noise)
// Supports both 2D Gaussian matched-filter fitting on the guide star and raw 2D cross-correlation.
(function () {
  "use strict";

  const root = document.getElementById("astro-tracking-sim");
  if (!root) return;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let baseSeed = 42;
  let rand = mulberry32(baseSeed);
  let spareNorm = null;

  function randn() {
    if (spareNorm !== null) {
      const v = spareNorm;
      spareNorm = null;
      return v;
    }
    let u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spareNorm = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  }

  function poisson(lambda) {
    if (lambda <= 0) return 0;
    if (lambda < 30) {
      const L = Math.exp(-lambda);
      let k = 0;
      let p = 1.0;
      do {
        k++;
        p *= rand();
      } while (p > L);
      return k - 1;
    }
    const val = Math.round(lambda + Math.sqrt(lambda) * randn());
    return val < 0 ? 0 : val;
  }

  const INFERNO_STOPS = [
    [0.00, 0, 0, 4],
    [0.13, 31, 12, 72],
    [0.25, 85, 15, 109],
    [0.38, 136, 34, 106],
    [0.50, 186, 54, 85],
    [0.63, 227, 89, 51],
    [0.75, 249, 140, 10],
    [0.88, 249, 201, 50],
    [1.00, 252, 255, 164],
  ];

  const INFERNO_LUT = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s = 0;
    while (s < INFERNO_STOPS.length - 2 && t > INFERNO_STOPS[s + 1][0]) s++;
    const [t0, r0, g0, b0] = INFERNO_STOPS[s];
    const [t1, r1, g1, b1] = INFERNO_STOPS[s + 1];
    const f = (t - t0) / (t1 - t0 || 1);
    INFERNO_LUT[i * 3] = Math.round(r0 + f * (r1 - r0));
    INFERNO_LUT[i * 3 + 1] = Math.round(g0 + f * (g1 - g0));
    INFERNO_LUT[i * 3 + 2] = Math.round(b0 + f * (b1 - b0));
  }

  // Unified scene geometry: 49x49 grid, hazy ring centered at (C, C) + 1 bright guide star
  const SIZE = 49;
  const C = (SIZE - 1) / 2; // 24
  const SIGMA_PSF = 1.5;
  const RING_R = 7.5;
  const RING_W = 1.8;
  const RING_FLUX = 22000.0; // Fixed faint hazy ring total flux over 60s
  const STAR_OX = 14.0;      // Guide star offset from center
  const STAR_OY = 12.0;
  const DRIFT_PX = 12.0;     // Fixed horizontal drift for untracked long exposure

  // Precompute normalized ring shape sum for consistent flux scaling
  let ringNormSum = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const r = Math.hypot(x - C, y - C);
      ringNormSum +=
        Math.exp(-0.5 * ((r - RING_R) / RING_W) ** 2) +
        0.16 * Math.exp(-0.5 * (r / (RING_R * 0.85)) ** 2);
    }
  }

  // Precompute clean 2D Gaussian matched-filter kernel (9x9)
  const GK = 4;
  const GSPAN = 2 * GK + 1;
  const GKERN = new Float32Array(GSPAN * GSPAN);
  {
    let norm2 = 0;
    for (let j = -GK; j <= GK; j++) {
      for (let i = -GK; i <= GK; i++) {
        const v = Math.exp(-0.5 * (i * i + j * j) / (SIGMA_PSF * SIGMA_PSF));
        GKERN[(j + GK) * GSPAN + (i + GK)] = v;
        norm2 += v * v;
      }
    }
    const inv = 1.0 / Math.sqrt(norm2);
    for (let idx = 0; idx < GKERN.length; idx++) GKERN[idx] *= inv;
  }

  function sceneSignal(x, y, dx, dy, ringFlux, starFlux, sigmaStar) {
    const rx = x - (C + dx);
    const ry = y - (C + dy);
    const r = Math.hypot(rx, ry);
    const ringVal =
      (ringFlux / ringNormSum) *
      (Math.exp(-0.5 * ((r - RING_R) / RING_W) ** 2) +
        0.16 * Math.exp(-0.5 * (r / (RING_R * 0.85)) ** 2));

    const sx = x - (C + dx + STAR_OX);
    const sy = y - (C + dy + STAR_OY);
    const s2 = sigmaStar * sigmaStar;
    const starVal = (starFlux / (2.0 * Math.PI * s2)) * Math.exp(-0.5 * (sx * sx + sy * sy) / s2);
    return ringVal + starVal;
  }

  function makeFrame(dx, dy, ringFlux, starFlux, bg, readNoise, sigmaStar) {
    const out = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const sig = sceneSignal(x, y, dx, dy, ringFlux, starFlux, sigmaStar);
        out[y * SIZE + x] = poisson(sig + bg) + readNoise * randn() - bg;
      }
    }
    return out;
  }

  function makeTrailedFrame(ringFlux, starFlux, bg, readNoise) {
    const out = new Float32Array(SIZE * SIZE);
    const steps = 32;
    const rf = ringFlux / steps;
    const sf = starFlux / steps;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        let sig = 0;
        for (let s = 0; s < steps; s++) {
          const dx = -DRIFT_PX / 2 + (DRIFT_PX * s) / (steps - 1);
          sig += sceneSignal(x, y, dx, 0, rf, sf, SIGMA_PSF);
        }
        out[y * SIZE + x] = poisson(sig + bg) + readNoise * randn() - bg;
      }
    }
    return out;
  }

  function parabolicSubpixel(grid, span, ix, iy) {
    let subX = 0, subY = 0;
    if (ix > 0 && ix < span - 1) {
      const y0 = grid[iy * span + (ix - 1)];
      const y1 = grid[iy * span + ix];
      const y2 = grid[iy * span + (ix + 1)];
      const d = y0 - 2 * y1 + y2;
      if (Math.abs(d) > 1e-9) subX = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / d));
    }
    if (iy > 0 && iy < span - 1) {
      const y0 = grid[(iy - 1) * span + ix];
      const y1 = grid[iy * span + ix];
      const y2 = grid[(iy + 1) * span + ix];
      const d = y0 - 2 * y1 + y2;
      if (Math.abs(d) > 1e-9) subY = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / d));
    }
    return [subX, subY];
  }

  // Method A: 2D Gaussian matched filter centered on the guide-star search box
  function estimateShiftGaussian(img, maxLag) {
    const cx = Math.round(C + STAR_OX);
    const cy = Math.round(C + STAR_OY);
    const span = 2 * maxLag + 1;
    const score = new Float32Array(span * span);
    let bestVal = -Infinity, bestIx = maxLag, bestIy = maxLag;

    for (let ly = -maxLag; ly <= maxLag; ly++) {
      for (let lx = -maxLag; lx <= maxLag; lx++) {
        const px = cx + lx;
        const py = cy + ly;
        let sum = -Infinity;
        if (px - GK >= 0 && px + GK < SIZE && py - GK >= 0 && py + GK < SIZE) {
          sum = 0;
          for (let j = -GK; j <= GK; j++) {
            const rowImg = (py + j) * SIZE;
            const rowK = (j + GK) * GSPAN;
            for (let i = -GK; i <= GK; i++) {
              sum += img[rowImg + (px + i)] * GKERN[rowK + (i + GK)];
            }
          }
        }
        const ix = lx + maxLag;
        const iy = ly + maxLag;
        score[iy * span + ix] = sum;
        if (sum > bestVal) {
          bestVal = sum;
          bestIx = ix;
          bestIy = iy;
        }
      }
    }
    const [subX, subY] = parabolicSubpixel(score, span, bestIx, bestIy);
    return [bestIx - maxLag + subX, bestIy - maxLag + subY];
  }

  // Method B: Raw 2D pairwise cross-correlation against noisy reference frame
  function estimateShiftXCorr(ref, img, maxLag) {
    const cx = Math.round(C + STAR_OX);
    const cy = Math.round(C + STAR_OY);
    const roiHalf = 5; // 11x11 ROI around guide star
    const span = 2 * maxLag + 1;
    const score = new Float32Array(span * span);
    let bestVal = -Infinity, bestIx = maxLag, bestIy = maxLag;

    for (let ly = -maxLag; ly <= maxLag; ly++) {
      for (let lx = -maxLag; lx <= maxLag; lx++) {
        let sum = 0;
        let valid = true;
        if (
          cx - roiHalf + lx < 0 || cx + roiHalf + lx >= SIZE ||
          cy - roiHalf + ly < 0 || cy + roiHalf + ly >= SIZE
        ) {
          valid = false;
          sum = -Infinity;
        }
        if (valid) {
          for (let j = -roiHalf; j <= roiHalf; j++) {
            const rowR = (cy + j) * SIZE;
            const rowI = (cy + j + ly) * SIZE;
            for (let i = -roiHalf; i <= roiHalf; i++) {
              sum += ref[rowR + (cx + i)] * img[rowI + (cx + i + lx)];
            }
          }
        }
        const ix = lx + maxLag;
        const iy = ly + maxLag;
        score[iy * span + ix] = sum;
        if (sum > bestVal) {
          bestVal = sum;
          bestIx = ix;
          bestIy = iy;
        }
      }
    }
    const [subX, subY] = parabolicSubpixel(score, span, bestIx, bestIy);
    return [bestIx - maxLag + subX, bestIy - maxLag + subY];
  }

  function accumulateShifted(dest, img, dx, dy) {
    for (let y = 0; y < SIZE; y++) {
      const sy = y + dy;
      const y0 = Math.floor(sy);
      const fy = sy - y0;
      const y1 = y0 + 1;
      for (let x = 0; x < SIZE; x++) {
        const sx = x + dx;
        const x0 = Math.floor(sx);
        const fx = sx - x0;
        const x1 = x0 + 1;
        let val = 0;
        if (x0 >= 0 && x1 < SIZE && y0 >= 0 && y1 < SIZE) {
          val =
            img[y0 * SIZE + x0] * (1 - fx) * (1 - fy) +
            img[y0 * SIZE + x1] * fx * (1 - fy) +
            img[y1 * SIZE + x0] * (1 - fx) * fy +
            img[y1 * SIZE + x1] * fx * fy;
        }
        dest[y * SIZE + x] += val;
      }
    }
  }

  function measureRingSNR(img) {
    let bgSum = 0, bgSum2 = 0, bgCount = 0;
    const ringVals = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const r = Math.hypot(x - C, y - C);
        const rs = Math.hypot(x - (C + STAR_OX), y - (C + STAR_OY));
        const v = img[y * SIZE + x];
        if (r > 13 && rs > 7) {
          bgSum += v;
          bgSum2 += v * v;
          bgCount++;
        } else if (r >= 5.5 && r <= 9.5) {
          ringVals.push(v);
        }
      }
    }
    const mean = bgSum / bgCount;
    const std = Math.sqrt(Math.max(1e-6, bgSum2 / bgCount - mean * mean));
    ringVals.sort((a, b) => a - b);
    const p90 = ringVals[Math.floor(ringVals.length * 0.9)] || 0;
    return { snr: p90 / std, bgStd: std, ringPeak: p90 };
  }

  function ringCut(img) {
    const prof = new Float32Array(SIZE);
    for (let x = 0; x < SIZE; x++) {
      prof[x] = (img[(C - 1) * SIZE + x] + img[C * SIZE + x] + img[(C + 1) * SIZE + x]) / 3.0;
    }
    return prof;
  }

  function draw2D(canvas, img, vmin, vmax) {
    const ctx = canvas.getContext("2d");
    const off = document.createElement("canvas");
    off.width = SIZE;
    off.height = SIZE;
    const octx = off.getContext("2d");
    const idata = octx.createImageData(SIZE, SIZE);
    const invRange = 1.0 / (vmax - vmin || 1);

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const v = img[(SIZE - 1 - y) * SIZE + x];
        let norm = (v - vmin) * invRange;
        if (norm < 0) norm = 0;
        if (norm > 1) norm = 1;
        const cidx = Math.round(norm * 255) * 3;
        const pidx = (y * SIZE + x) * 4;
        idata.data[pidx] = INFERNO_LUT[cidx];
        idata.data[pidx + 1] = INFERNO_LUT[cidx + 1];
        idata.data[pidx + 2] = INFERNO_LUT[cidx + 2];
        idata.data[pidx + 3] = 255;
      }
    }
    octx.putImageData(idata, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  }

  function drawProfile(canvas, prof, refProf, color, yMax) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const padL = 8, padR = 8, padT = 10, padB = 12;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yMin = -0.22 * yMax;
    const yRange = yMax - yMin || 1;
    const xStart = 5;
    const xEnd = SIZE - 6;
    const span = xEnd - xStart;

    const toX = (i) => padL + ((i - xStart) / span) * plotW;
    const toY = (v) => padT + plotH - ((v - yMin) / yRange) * plotH;

    ctx.fillStyle = "#080e1c";
    ctx.fillRect(0, 0, W, H);

    const y0 = toY(0);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y0);
    ctx.lineTo(W - padR, y0);
    ctx.stroke();

    if (refProf) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = xStart; i <= xEnd; i++) {
        const x = toX(i), y = toY(refProf[i]);
        if (i === xStart) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(toX(xStart), y0);
    for (let i = xStart; i <= xEnd; i++) ctx.lineTo(toX(i), toY(prof[i]));
    ctx.lineTo(toX(xEnd), y0);
    ctx.closePath();
    ctx.fillStyle = color + "33";
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = xStart; i <= xEnd; i++) {
      const x = toX(i), y = toY(prof[i]);
      if (i === xStart) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // UI elements
  const fluxEl = document.getElementById("sim-flux");
  const nEl = document.getElementById("sim-n");
  const bgEl = document.getElementById("sim-bg");
  const rnEl = document.getElementById("sim-rn");
  const methodEl = document.getElementById("sim-method");
  const rerollBtn = document.getElementById("sim-reroll");

  const fluxVal = document.getElementById("sim-flux-val");
  const nVal = document.getElementById("sim-n-val");
  const bgVal = document.getElementById("sim-bg-val");
  const rnVal = document.getElementById("sim-rn-val");

  const c2dTrail = document.getElementById("sim-c2d-trail");
  const c2dShort = document.getElementById("sim-c2d-short");
  const c2dTrack = document.getElementById("sim-c2d-track");

  const c1dTrail = document.getElementById("sim-c1d-trail");
  const c1dShort = document.getElementById("sim-c1d-short");
  const c1dTrack = document.getElementById("sim-c1d-track");

  const mTrail = document.getElementById("sim-m-trail");
  const mShort = document.getElementById("sim-m-short");
  const mTrack = document.getElementById("sim-m-track");
  const shortTitle = document.getElementById("sim-short-title");

  function runSimulation() {
    rand = mulberry32(baseSeed);
    spareNorm = null;

    const starFlux = parseFloat(fluxEl.value);
    const N = parseInt(nEl.value, 10);
    const totalBg = parseFloat(bgEl.value);
    const readNoise = parseFloat(rnEl.value);
    const method = methodEl ? methodEl.value : "gaussian";

    fluxVal.textContent = `${Math.round(starFlux).toLocaleString()} e⁻`;
    nVal.textContent = `${N} frames`;
    bgVal.textContent = `${Math.round(totalBg)} e⁻/px`;
    rnVal.textContent = `${readNoise.toFixed(1)} e⁻`;
    shortTitle.textContent =
      `2. Untracked (${N}×${(60 / N).toFixed(1)}s, ${method === "gaussian" ? "Gaussian Fit" : "Cross-Corr"})`;

    // 1. Untracked Long (fixed 12 px drift)
    const imgTrail = makeTrailedFrame(RING_FLUX, starFlux, totalBg, readNoise);

    // 2. Untracked Short (N frames)
    const rf = RING_FLUX / N;
    const sf = starFlux / N;
    const bs = totalBg / N;
    const maxLag = 6;
    const stackShort = new Float32Array(SIZE * SIZE);

    let errSum2 = 0;
    let hits = 0;
    let refFrame = null;

    for (let k = 0; k < N; k++) {
      const tdx = k === 0 && method === "xcorr" ? 0 : (rand() * 2 - 1) * 3.5;
      const tdy = k === 0 && method === "xcorr" ? 0 : (rand() * 2 - 1) * 3.5;
      const frameK = makeFrame(tdx, tdy, rf, sf, bs, readNoise, SIGMA_PSF);

      if (k === 0 && method === "xcorr") {
        refFrame = frameK;
        for (let i = 0; i < stackShort.length; i++) stackShort[i] += frameK[i];
        hits++;
        continue;
      }

      const [edx, edy] =
        method === "gaussian"
          ? estimateShiftGaussian(frameK, maxLag)
          : estimateShiftXCorr(refFrame, frameK, maxLag);

      const ex = edx - tdx;
      const ey = edy - tdy;
      errSum2 += 0.5 * (ex * ex + ey * ey);
      if (Math.hypot(ex, ey) <= 1.5 * SIGMA_PSF) hits++;
      accumulateShifted(stackShort, frameK, edx, edy);
    }

    const denomN = method === "xcorr" ? Math.max(1, N - 1) : N;
    const rmsAlign = Math.sqrt(errSum2 / denomN);
    const hitPct = Math.round((hits / N) * 100);

    // Single-frame guide star SNR_* (approx)
    const snrStar1 = sf / Math.sqrt(sf + 4.0 * Math.PI * SIGMA_PSF * SIGMA_PSF * (bs + readNoise * readNoise));

    // 3. Tracked Long (0.25 px independent mount jitter)
    const imgTrack = makeFrame(0, 0, RING_FLUX, starFlux, totalBg, readNoise, Math.hypot(SIGMA_PSF, 0.25));

    const stTrack = measureRingSNR(imgTrack);
    const stTrail = measureRingSNR(imgTrail);
    const stShort = measureRingSNR(stackShort);

    const profTrack = ringCut(imgTrack);
    const profTrail = ringCut(imgTrail);
    const profShort = ringCut(stackShort);

    // Display stretch anchored to the hazy ring so the ring walls are clearly visible
    const vmin = -2.2 * stTrack.bgStd;
    const vmax = Math.max(stTrack.ringPeak * 1.45, 25);

    draw2D(c2dTrail, imgTrail, vmin, vmax);
    draw2D(c2dShort, stackShort, vmin, vmax);
    draw2D(c2dTrack, imgTrack, vmin, vmax);

    let yMax = 20;
    for (let i = 5; i < SIZE - 5; i++) {
      if (profTrack[i] > yMax) yMax = profTrack[i];
      if (profShort[i] > yMax) yMax = profShort[i];
    }
    yMax *= 1.2;

    drawProfile(c1dTrail, profTrail, profTrack, "#f87171", yMax);
    drawProfile(c1dShort, profShort, profTrack, "#fbbf24", yMax);
    drawProfile(c1dTrack, profTrack, null, "#38bdf8", yMax);

    mTrail.innerHTML =
      `<span>Ring SNR: <strong>${stTrail.snr.toFixed(1)}</strong></span>` +
      `<span class="sim-note">Fixed ${DRIFT_PX} px drift</span>` +
      `<span class="sim-note">Ring & star trailed</span>`;

    mShort.innerHTML =
      `<span>Ring SNR: <strong>${stShort.snr.toFixed(1)}</strong></span>` +
      `<span>Align err: <strong>${rmsAlign.toFixed(2)} px</strong> (${hitPct}% hit)</span>` +
      `<span class="sim-note">1-frame star SNR★: <strong>${snrStar1.toFixed(1)}</strong></span>`;

    mTrack.innerHTML =
      `<span>Ring SNR: <strong>${stTrack.snr.toFixed(1)}</strong></span>` +
      `<span>Mount jitter: <strong>0.25 px</strong></span>` +
      `<span class="sim-note">Linear sum (crisp walls)</span>`;
  }

  [fluxEl, nEl, bgEl, rnEl].forEach((el) => el.addEventListener("input", runSimulation));
  if (methodEl) methodEl.addEventListener("change", runSimulation);
  rerollBtn.addEventListener("click", () => {
    baseSeed = (baseSeed + 1013) >>> 0;
    runSimulation();
  });

  runSimulation();
})();
