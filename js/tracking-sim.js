// Interactive Astrophotography Simulator: Tracking vs. Short-Exposure Stacking
// Pure client-side Monte Carlo (Poisson photon noise + skyglow + read noise + 2D cross-correlation)
(function () {
  "use strict";

  const root = document.getElementById("astro-tracking-sim");
  if (!root) return;

  // Deterministic PRNG (Mulberry32) so slider drags are smooth and reproducible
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

  // Inferno colormap keyframes [t, r, g, b]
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

  const SIZE = 37;
  const C = (SIZE - 1) / 2; // 18
  const SIGMA_PSF = 1.6;
  const DRIFT_PX = 14.0; // Fixed drift for the untracked long exposure

  function gaussian2D(x, y, x0, y0, sigma, flux) {
    const dx = x - x0;
    const dy = y - y0;
    const inv2s2 = 1.0 / (2.0 * sigma * sigma);
    return (flux / (2.0 * Math.PI * sigma * sigma)) * Math.exp(-(dx * dx + dy * dy) * inv2s2);
  }

  function makeFrame(x0, y0, sigma, flux, bg, readNoise) {
    const out = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const sig = gaussian2D(x, y, x0, y0, sigma, flux);
        const val = poisson(sig + bg) + readNoise * randn() - bg;
        out[y * SIZE + x] = val;
      }
    }
    return out;
  }

  function makeTrailedFrame(driftLen, sigma, flux, bg, readNoise) {
    const out = new Float32Array(SIZE * SIZE);
    const steps = 40;
    const stepFlux = flux / steps;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        let sig = 0;
        for (let s = 0; s < steps; s++) {
          const xt = C - driftLen / 2 + (driftLen * s) / (steps - 1);
          sig += gaussian2D(x, y, xt, C, sigma, stepFlux);
        }
        out[y * SIZE + x] = poisson(sig + bg) + readNoise * randn() - bg;
      }
    }
    return out;
  }

  // Genuine 2D spatial cross-correlation over lag window [-maxLag, +maxLag]
  // with parabolic subpixel peak refinement
  function estimateShift2D(ref, img, maxLag) {
    const roiHalf = 7; // 15x15 ROI centered on C
    const r0 = C - roiHalf;
    const r1 = C + roiHalf;
    const lagSpan = 2 * maxLag + 1;
    const cc = new Float32Array(lagSpan * lagSpan);

    let bestVal = -Infinity;
    let bestLx = 0;
    let bestLy = 0;

    for (let ly = -maxLag; ly <= maxLag; ly++) {
      for (let lx = -maxLag; lx <= maxLag; lx++) {
        let sum = 0;
        for (let y = r0; y <= r1; y++) {
          const yy = y + ly;
          const rowRef = y * SIZE;
          const rowImg = yy * SIZE;
          for (let x = r0; x <= r1; x++) {
            sum += ref[rowRef + x] * img[rowImg + x + lx];
          }
        }
        const idx = (ly + maxLag) * lagSpan + (lx + maxLag);
        cc[idx] = sum;
        if (sum > bestVal) {
          bestVal = sum;
          bestLx = lx;
          bestLy = ly;
        }
      }
    }

    // Parabolic subpixel refinement
    let subX = 0;
    let subY = 0;
    const ix = bestLx + maxLag;
    const iy = bestLy + maxLag;
    if (ix > 0 && ix < lagSpan - 1) {
      const y0 = cc[iy * lagSpan + (ix - 1)];
      const y1 = cc[iy * lagSpan + ix];
      const y2 = cc[iy * lagSpan + (ix + 1)];
      const denom = y0 - 2 * y1 + y2;
      if (Math.abs(denom) > 1e-9) {
        subX = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom));
      }
    }
    if (iy > 0 && iy < lagSpan - 1) {
      const y0 = cc[(iy - 1) * lagSpan + ix];
      const y1 = cc[iy * lagSpan + ix];
      const y2 = cc[(iy + 1) * lagSpan + ix];
      const denom = y0 - 2 * y1 + y2;
      if (Math.abs(denom) > 1e-9) {
        subY = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom));
      }
    }
    return [bestLx + subX, bestLy + subY];
  }

  // Bilinear shift of img by (-dx, -dy) added into dest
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
          const v00 = img[y0 * SIZE + x0];
          const v10 = img[y0 * SIZE + x1];
          const v01 = img[y1 * SIZE + x0];
          const v11 = img[y1 * SIZE + x1];
          val =
            v00 * (1 - fx) * (1 - fy) +
            v10 * fx * (1 - fy) +
            v01 * (1 - fx) * fy +
            v11 * fx * fy;
        }
        dest[y * SIZE + x] += val;
      }
    }
  }

  function bgStd(img) {
    let sum = 0;
    let sum2 = 0;
    let count = 0;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (Math.abs(x - C) > 10 || Math.abs(y - C) > 10) {
          const v = img[y * SIZE + x];
          sum += v;
          sum2 += v * v;
          count++;
        }
      }
    }
    const mean = sum / count;
    return Math.sqrt(Math.max(1e-6, sum2 / count - mean * mean));
  }

  function horizontalProfile(img) {
    const prof = new Float32Array(SIZE);
    for (let x = 0; x < SIZE; x++) {
      prof[x] = (img[(C - 1) * SIZE + x] + img[C * SIZE + x] + img[(C + 1) * SIZE + x]) / 3.0;
    }
    return prof;
  }

  function measureFWHM(prof) {
    let peak = -Infinity;
    for (let i = 0; i < prof.length; i++) {
      if (prof[i] > peak) peak = prof[i];
    }
    if (peak <= 0) return NaN;
    const half = 0.5 * peak;
    let left = -1;
    let right = -1;
    for (let i = 0; i < prof.length; i++) {
      if (prof[i] >= half) {
        if (left === -1) left = i;
        right = i;
      }
    }
    if (left === -1 || left === right) return 1.0;
    let xL = left;
    if (left > 0) {
      xL = left - 1 + (half - prof[left - 1]) / (prof[left] - prof[left - 1] || 1);
    }
    let xR = right;
    if (right < prof.length - 1) {
      xR = right + (half - prof[right]) / (prof[right + 1] - prof[right] || 1);
    }
    return xR - xL;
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
        // Flip y so origin is lower-left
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
    const padL = 8, padR = 8, padT = 10, padB = 14;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yMin = -0.15 * yMax;
    const yRange = yMax - yMin || 1;

    const toX = (i) => padL + (i / (SIZE - 1)) * plotW;
    const toY = (v) => padT + plotH - ((v - yMin) / yRange) * plotH;

    ctx.fillStyle = "#080e1c";
    ctx.fillRect(0, 0, W, H);

    // Zero line
    const y0 = toY(0);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y0);
    ctx.lineTo(W - padR, y0);
    ctx.stroke();

    // Dotted tracked reference overlay
    if (refProf) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < SIZE; i++) {
        const x = toX(i);
        const y = toY(refProf[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Filled curve
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(toX(0), y0);
    for (let i = 0; i < SIZE; i++) {
      ctx.lineTo(toX(i), toY(prof[i]));
    }
    ctx.lineTo(toX(SIZE - 1), y0);
    ctx.closePath();
    ctx.fillStyle = color + "33";
    ctx.fill();

    // Stroke curve
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i < SIZE; i++) {
      const x = toX(i);
      const y = toY(prof[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Wire up UI controls
  const fluxEl = document.getElementById("sim-flux");
  const nEl = document.getElementById("sim-n");
  const bgEl = document.getElementById("sim-bg");
  const rnEl = document.getElementById("sim-rn");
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

    const totalFlux = parseFloat(fluxEl.value);
    const N = parseInt(nEl.value, 10);
    const totalBg = parseFloat(bgEl.value);
    const readNoise = parseFloat(rnEl.value);

    fluxVal.textContent = `${Math.round(totalFlux).toLocaleString()} e⁻`;
    nVal.textContent = `${N} frames`;
    bgVal.textContent = `${Math.round(totalBg)} e⁻/px`;
    rnVal.textContent = `${readNoise.toFixed(1)} e⁻`;
    shortTitle.textContent = `2. Untracked Short (${N} × ${(60 / N).toFixed(1)}s)`;

    // 1. Untracked Long (fixed 14 px horizontal drift)
    const imgTrail = makeTrailedFrame(DRIFT_PX, SIGMA_PSF, totalFlux, totalBg, readNoise);

    // 2. Untracked Short (N frames, genuine 2D cross-correlation alignment)
    const fluxS = totalFlux / N;
    const bgS = totalBg / N;
    const refFrame = makeFrame(C, C, SIGMA_PSF, fluxS, bgS, readNoise);
    const stackShort = new Float32Array(refFrame);

    let errSum2 = 0;
    const maxLag = 6;
    for (let k = 1; k < N; k++) {
      const trueDx = (rand() * 2 - 1) * 3.5;
      const trueDy = (rand() * 2 - 1) * 3.5;
      const frameK = makeFrame(C + trueDx, C + trueDy, SIGMA_PSF, fluxS, bgS, readNoise);
      const [estDx, estDy] = estimateShift2D(refFrame, frameK, maxLag);
      const ex = estDx - trueDx;
      const ey = estDy - trueDy;
      errSum2 += 0.5 * (ex * ex + ey * ey);
      accumulateShifted(stackShort, frameK, estDx, estDy);
    }
    const rmsAlign = N > 1 ? Math.sqrt(errSum2 / (N - 1)) : 0;

    // 3. Tracked Long (small independent mount jitter 0.25 px)
    const sigmaTrack = Math.hypot(SIGMA_PSF, 0.25);
    const imgTrack = makeFrame(C, C, sigmaTrack, totalFlux, totalBg, readNoise);

    // Compute metrics
    let maxTrack = -Infinity, maxTrail = -Infinity, maxShort = -Infinity;
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (imgTrack[i] > maxTrack) maxTrack = imgTrack[i];
      if (imgTrail[i] > maxTrail) maxTrail = imgTrail[i];
      if (stackShort[i] > maxShort) maxShort = stackShort[i];
    }

    const stdTrack = bgStd(imgTrack);
    const stdTrail = bgStd(imgTrail);
    const stdShort = bgStd(stackShort);

    const snrTrack = maxTrack / stdTrack;
    const snrTrail = maxTrail / stdTrail;
    const snrShort = maxShort / stdShort;

    const profTrack = horizontalProfile(imgTrack);
    const profTrail = horizontalProfile(imgTrail);
    const profShort = horizontalProfile(stackShort);

    const fwhmTrack = measureFWHM(profTrack);
    const fwhmTrail = measureFWHM(profTrail);
    const fwhmShort = measureFWHM(profShort);

    // Shared color scale anchored to tracked peak so dimming is visually obvious
    const vmin = -2.5 * stdTrack;
    const vmax = Math.max(maxTrack * 0.95, 10);

    draw2D(c2dTrail, imgTrail, vmin, vmax);
    draw2D(c2dShort, stackShort, vmin, vmax);
    draw2D(c2dTrack, imgTrack, vmin, vmax);

    const yMax = Math.max(maxTrack, maxShort, maxTrail, 10) * 1.15;
    drawProfile(c1dTrail, profTrail, profTrack, "#f87171", yMax);
    drawProfile(c1dShort, profShort, profTrack, "#fbbf24", yMax);
    drawProfile(c1dTrack, profTrack, null, "#38bdf8", yMax);

    mTrail.innerHTML =
      `<span>Horiz. FWHM: <strong>${isFinite(fwhmTrail) ? fwhmTrail.toFixed(1) : "—"} px</strong></span>` +
      `<span>Peak SNR: <strong>${snrTrail.toFixed(1)}</strong></span>` +
      `<span class="sim-note">Fixed ${DRIFT_PX} px drift</span>`;

    mShort.innerHTML =
      `<span>FWHM: <strong>${isFinite(fwhmShort) ? fwhmShort.toFixed(1) : "—"} px</strong></span>` +
      `<span>Peak SNR: <strong>${snrShort.toFixed(1)}</strong></span>` +
      `<span class="sim-note">RMS align err: <strong>${rmsAlign.toFixed(2)} px</strong></span>`;

    mTrack.innerHTML =
      `<span>FWHM: <strong>${isFinite(fwhmTrack) ? fwhmTrack.toFixed(1) : "—"} px</strong></span>` +
      `<span>Peak SNR: <strong>${snrTrack.toFixed(1)}</strong></span>` +
      `<span class="sim-note">Linear sum (0.25 px mount)</span>`;
  }

  [fluxEl, nEl, bgEl, rnEl].forEach((el) => el.addEventListener("input", runSimulation));
  rerollBtn.addEventListener("click", () => {
    baseSeed = (baseSeed + 1013) >>> 0;
    runSimulation();
  });

  runSimulation();
})();
