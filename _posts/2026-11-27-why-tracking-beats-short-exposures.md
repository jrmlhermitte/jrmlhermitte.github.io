---
layout: single
title: "Why Tracking Beats Short Exposures: The Hidden Quadratic Tax of Image Alignment"
description: "Even with zero read noise, untracked short-exposure stacking pays a fundamental mathematical tax: any image-based alignment forces a second-order correlation term whose noise permanently widens your stars. Here is the simple argument for why tracking wins."
image: /images/2026-11-27-tracking-catch22-psf.png
classes: theme-observatory
toc: true
toc_sticky: true
toc_label: "Star Chart"
toc_icon: "star"
astro_telemetry: "OPTICS & SIGNAL NOTE · TRACKING VS. SHORT-EXPOSURE STACKING"
---

<figure>
  <img src="/images/2026-11-27-tracking-catch22-psf.png" alt="Three-panel comparison of the same 60-second total integration: untracked 1x60s exposure with heavy horizontal star trailing (FWHM 14.8 px, SNR 4.2), untracked 60x1s aligned stack with bloated PSF from alignment jitter (FWHM 6.2 px, SNR 4.9), and tracked 1x60s exposure with tight PSF (FWHM 3.5 px, SNR 9.7)">
  <figcaption>Same 60 seconds of total light, three ways: an untracked long exposure trails the star (left), stacking 60 short untracked frames removes the trail but bloats the star through alignment jitter (middle), while tracking keeps the star tight and doubles the peak SNR (right).</figcaption>
</figure>

**TL;DR:** Astrophotographers usually explain the advantage of long tracked exposures in terms of **read noise**—every short exposure adds another dose of sensor noise. That's true, but modern CMOS cameras have pushed read noise so low that it's tempting to think hundreds of untracked short exposures are "just as good." They aren't. Without tracking, you have to measure how much the sky moved *from the noisy images themselves*. Because a linear sum of images cannot tell whether frames are aligned, **any** alignment method must be at least **second-order (quadratic)**—which unavoidably introduces a cross-correlation noise term ($$N_1 N_2$$) whose error permanently widens your stars, no matter how many frames you stack.

> *Note: Draft prepared in collaboration with Gemini 4 Neon (Medium) for review.*

---

## The Catch-22 of Untracked Astrophotography

Suppose you want to collect 60 seconds of light from a faint target without a star tracker. You immediately hit a no-win trade-off:

- **Expose longer without tracking:** Earth rotates, so the sky drifts across your sensor during the exposure. Your stars smear into streaks, spreading their photons over many pixels and crushing peak brightness.
- **Expose shorter and stack:** Each individual frame is short enough to freeze the drift. You then align all 60 frames in software and add them together.

At first glance, the second option sounds like a free lunch. In the ideal world where frames are perfectly aligned, adding $$N$$ identical frames multiplies the signal by $$N$$ while the random noise only grows by $$\sqrt{N}$$, so your signal-to-noise ratio (SNR) improves cleanly by $$\sqrt{N}$$.

In reality, the middle panel at the top of this post shows what happens instead: even though the trail is gone, the stacked star is **noticeably wider** and **dimmer at the peak** than the tracked exposure. You pay a tax either way—either motion blur *during* the exposure, or alignment blur *between* exposures.

### Try It Yourself: Interactive Alignment Simulator

Drag the sliders below to run a live 2D Monte Carlo simulation (Poisson photons + skyglow + read noise + genuine 2D cross-correlation alignment) in your browser. Try turning **Read Noise down to `0.0 e⁻`** and increasing the **Number of Frames ($$N$$)** or lowering **Star Intensity**—watch the RMS alignment error climb and the star puff out even with a zero-read-noise camera.

<style>
#astro-tracking-sim {
  background: rgba(10, 16, 31, 0.92);
  border: 1px solid rgba(103, 232, 249, 0.25);
  border-radius: 12px;
  padding: 1.1rem 1.2rem;
  margin: 1.4rem 0 1.8rem;
  font-family: "Source Sans 3", -apple-system, BlinkMacSystemFont, sans-serif;
}
#astro-tracking-sim .sim-controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0.85rem 1.1rem;
  margin-bottom: 1rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid rgba(103, 232, 249, 0.14);
}
#astro-tracking-sim .sim-ctrl label {
  display: flex;
  justify-content: space-between;
  font-size: 0.86rem;
  color: #dce6f4;
  margin-bottom: 0.25rem;
}
#astro-tracking-sim .sim-ctrl label strong {
  font-family: "IBM Plex Mono", monospace;
  color: #67e8f9;
  font-weight: 600;
}
#astro-tracking-sim input[type="range"] {
  width: 100%;
  accent-color: #38bdf8;
  cursor: pointer;
}
#astro-tracking-sim .sim-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.9rem;
  font-size: 0.82rem;
  color: #93a6c2;
}
#astro-tracking-sim #sim-reroll {
  background: rgba(56, 189, 248, 0.14);
  color: #67e8f9;
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: 6px;
  padding: 0.3rem 0.75rem;
  font-size: 0.82rem;
  font-family: "IBM Plex Mono", monospace;
  cursor: pointer;
}
#astro-tracking-sim #sim-reroll:hover {
  background: rgba(56, 189, 248, 0.26);
}
#astro-tracking-sim .sim-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.9rem;
}
@media (max-width: 760px) {
  #astro-tracking-sim .sim-grid {
    grid-template-columns: 1fr;
  }
}
#astro-tracking-sim .sim-card {
  background: #070c18;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 9px;
  padding: 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
#astro-tracking-sim .sim-card h4 {
  margin: 0;
  font-size: 0.88rem;
  text-align: center;
  font-weight: 700;
}
#astro-tracking-sim .sim-card canvas {
  width: 100%;
  height: auto;
  border-radius: 5px;
  display: block;
}
#astro-tracking-sim .sim-metrics {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.78rem;
  font-family: "IBM Plex Mono", monospace;
  color: #dce6f4;
  background: rgba(12, 20, 38, 0.85);
  border-radius: 6px;
  padding: 0.4rem 0.55rem;
}
#astro-tracking-sim .sim-metrics .sim-note {
  color: #93a6c2;
  font-size: 0.74rem;
}
</style>

<div id="astro-tracking-sim">
  <div class="sim-controls">
    <div class="sim-ctrl">
      <label for="sim-flux">Total Star Intensity <strong id="sim-flux-val">4,000 e⁻</strong></label>
      <input id="sim-flux" type="range" min="600" max="20000" step="200" value="4000">
    </div>
    <div class="sim-ctrl">
      <label for="sim-n">Short Exposures (N) <strong id="sim-n-val">40 frames</strong></label>
      <input id="sim-n" type="range" min="4" max="120" step="2" value="40">
    </div>
    <div class="sim-ctrl">
      <label for="sim-bg">Total Skyglow <strong id="sim-bg-val">450 e⁻/px</strong></label>
      <input id="sim-bg" type="range" min="40" max="1200" step="20" value="450">
    </div>
    <div class="sim-ctrl">
      <label for="sim-rn">Read Noise / Frame <strong id="sim-rn-val">2.5 e⁻</strong></label>
      <input id="sim-rn" type="range" min="0" max="6" step="0.5" value="2.5">
    </div>
  </div>
  <div class="sim-toolbar">
    <span>Same total integration time (60s). Dotted cyan curve = Tracked reference profile.</span>
    <button id="sim-reroll" type="button">↻ Re-roll Noise</button>
  </div>
  <div class="sim-grid">
    <div class="sim-card">
      <h4 style="color:#f87171;">1. Untracked Long (1 × 60s)</h4>
      <canvas id="sim-c2d-trail" width="222" height="222"></canvas>
      <canvas id="sim-c1d-trail" width="222" height="96"></canvas>
      <div id="sim-m-trail" class="sim-metrics"></div>
    </div>
    <div class="sim-card">
      <h4 id="sim-short-title" style="color:#fbbf24;">2. Untracked Short (40 × 1.5s)</h4>
      <canvas id="sim-c2d-short" width="222" height="222"></canvas>
      <canvas id="sim-c1d-short" width="222" height="96"></canvas>
      <div id="sim-m-short" class="sim-metrics"></div>
    </div>
    <div class="sim-card">
      <h4 style="color:#38bdf8;">3. Tracked Long (1 × 60s)</h4>
      <canvas id="sim-c2d-track" width="222" height="222"></canvas>
      <canvas id="sim-c1d-track" width="222" height="96"></canvas>
      <div id="sim-m-track" class="sim-metrics"></div>
    </div>
  </div>
</div>
<script src="/js/tracking-sim.js"></script>

Why can't clever alignment software eliminate this tax? It turns out there is a remarkably simple mathematical reason.

---

## Why Averaging Is Linear—and Alignment Cannot Be

Suppose you have $$N$$ frames, $$I_1(x), I_2(x), \dots, I_N(x)$$, where each frame has drifted by some shift $$d_k$$.

### 1. With tracking: a pure first-order (linear) sum

A star tracker uses **external physical information**—Earth's known sidereal rotation rate—to keep the sky stationary on your sensor ($$d_k = 0$$). Because you don't need to infer the shifts from the pixels, stacking is purely **linear**:

$$
I_{\text{stack}}(x) = \frac{1}{N}\sum_{k=1}^{N} I_k(x)
$$

For two frames with signal $$S$$ and random noise $$N_1, N_2$$:

$$
(S + N_1) + (S + N_2) = 2S + (N_1 + N_2)
$$

Noise only ever appears to the **first power**. There are no cross-terms, no noise-times-noise products, and no feedback between the image noise and the alignment. (Yes, mounts have mechanical tracking errors too—we'll come back to why those are fundamentally different in a moment.)

### 2. Without tracking: why detecting overlap requires going quadratic

Now suppose you don't know the shifts $$d_k$$. To align two frames, your software needs a score that rewards **overlap**—a number that is higher when the bright stars land on top of each other than when they miss.

A simple 2-pixel thought experiment shows why **no linear (first-order) operation can do this**. Suppose a star has brightness `100` in Frame 1 and `100` in Frame 2:

- **Aligned (overlap):** both stars land on the same pixel, giving **1 pixel** of brightness `100 + 100 = 200`.
- **Misaligned (miss):** they land on different pixels, giving **2 pixels** of brightness `100` each.

If you score the stack linearly (just adding pixel values), both cases tie (`200 = 100 + 100`). Addition treats photons identically whether they landed on top of each other or miles apart.

To reward overlap—preferring *"1 pixel of 200"* over *"2 pixels of 100"*—you have to weight bright pixels nonlinearly. The simplest way is to **square** the stacked intensities:

- **Aligned:** $$200^2 = \mathbf{40{,}000}$$
- **Misaligned:** $$100^2 + 100^2 = \mathbf{20{,}000}$$

Where did that extra `20,000` come from? Expand $$(I_1 + I_2)^2$$:

$$
(I_1 + I_2)^2 = I_1^2 + I_2^2 + \mathbf{2\,I_1 I_2}
$$

That extra `20,000` is literally the **cross-term** $$2\,I_1 I_2 = 2 \times 100 \times 100$$—multiplying Frame 1 by Frame 2.

### 3. Every alignment method brings out the same cross-correlation term

Generalize that same squared sharpness score across all pixels and all $$N$$ frames:

$$
\sum_x \left(\sum_{k=1}^{N} I_k(x + d_k)\right)^2 = \underbrace{\sum_{k=1}^{N} \sum_x I_k(x)^2}_{\text{constant!}} + \sum_{j \neq k} \underbrace{\sum_x I_j(x + d_j)\, I_k(x + d_k)}_{\text{pairwise cross-correlation!}}
$$

The first term doesn't depend on the shifts $$d_k$$ at all. **Every shift-dependent piece is a pairwise cross-correlation $$I_j \cdot I_k$$.**

The exact same thing happens if you instead compare two frames by **subtracting** them and minimizing the squared difference:

$$
\sum_x \big(I_1(x) - I_2(x + \delta)\big)^2 = \sum_x I_1^2 + \sum_x I_2^2 - \mathbf{2\sum_x I_1(x)\, I_2(x + \delta)}
$$

Whether you convolve regions of interest, minimize least-squares error, fit Gaussians to compare centroids, or search for a global drift path across the whole stack, **detecting overlap between images forces you into second order**.

And the moment you multiply two noisy frames together, you inherit a quadratic noise term:

$$
I_1 \cdot I_2 = (S + N_1)(S + N_2) = S^2 + S(N_1 + N_2) + N_1 N_2
$$

<figure>
  <img src="/images/2026-11-27-tracking-linear-vs-quadratic.png" alt="Two-panel plot: left panel compares Linear Sum (200 vs 200 tie) against Squared Sum (40,000 aligned vs 20,000 misaligned, highlighting the extra 2*I1*I2 overlap term); right panel shows the second-order sharpness curve locks onto the true +12 px shift at high SNR, but breaks down into false peaks driven by N1*N2 noise bumps at low SNR">
  <figcaption>Left: linear addition gives the exact same total (200) whether two stars overlap or miss; squaring breaks the tie specifically through the 2 I₁I₂ cross-term (+20,000). Right: in real frames, that cross-correlation cleanly locks onto the true +12 px shift at high SNR (cyan), but in a noisy short exposure (red), the quadratic N₁N₂ noise bumps create false peaks.</figcaption>
</figure>

---

## The Killer Punchline: Pixel Noise Shrinks, Alignment Blur Does Not

At this point, a reasonable question is: *"Okay, each short frame has a small alignment error $$\epsilon_k$$. If I stack 200 frames, won't those random alignment errors just average out?"*

The **average position** of the star averages out—your star ends up in the right spot. **The width of the star does not.**

When you add together $$N$$ copies of a star, each jittered by an independent random alignment error $$\epsilon_k$$ with variance $$\sigma_{\text{align}}^2$$, you are effectively convolving the true optical point spread function (PSF) with the error distribution. The stacked star's variance becomes:

$$
\sigma_{\text{PSF, stacked}}^2 = \sigma_{\text{PSF, true}}^2 + \sigma_{\text{align}}^2
$$

Notice what is **missing** from that equation: there is no $$1/N$$ in front of $$\sigma_{\text{align}}^2$$!

<figure>
  <img src="/images/2026-11-27-tracking-alignment-jitter-vs-n.png" alt="Two-panel plot versus number of stacked frames N from 1 to 256: left panel shows background sky noise dropping cleanly as 1/sqrt(N) for both tracked and untracked stacks; right panel shows star FWHM staying tight at 4.24 px for the tracked stack while the untracked aligned stack stays permanently bloated around 5.3 px even at N = 256">
  <figcaption>Left: stacking more short frames reduces sky background noise as 1/√N, which is why stacking feels like magic. Right: single-frame alignment jitter never averages back out of the star's width—even at N = 256 frames, the FWHM remains pinned to the bloated floor √(FWHM_PSF² + FWHM_align²).</figcaption>
</figure>

Because $$\sigma_{\text{align}}$$ is determined by the **single-frame** SNR of each short exposure, taking 256 (or 10,000) short frames only smooths out the blurred star into a cleaner, rounder *fat* star.

---

## Breaking Down the Noise: Poisson Signal, Skyglow, and Read Noise

In real astrophotography, the pixel noise $$N$$ isn't just one generic number. Every pixel in a single exposure of duration $$\Delta t$$ contains three distinct sources of noise:

1. **Signal photon noise (Poisson):** Star and nebula photons arrive randomly, so a mean signal of $$S \propto \Delta t$$ photons has variance $$S$$.
2. **Skyglow background noise (Poisson):** Light pollution and airglow add $$B \propto \Delta t$$ background photons per pixel, with variance $$B$$.
3. **Camera read noise:** Electronic readout adds a fixed variance $$\sigma_r^2$$ to every frame, regardless of how short $$\Delta t$$ is.

Putting them together, the total pixel noise variance in a single frame is:

$$
\text{Var}(N) = S + B + \sigma_r^2
$$

Here is the subtle trap with skyglow: before running a cross-correlation, you always subtract the *average* background $$\bar{B}$$ (otherwise $$\bar{B}^2$$ would completely swamp the correlation). **But subtracting the mean does not remove the Poisson fluctuations of the background.** Those random background wiggles stay inside $$N_1$$ and $$N_2$$.

When you expand the cross-correlation $$(S + N_1)(S + N_2)$$, the alignment signal scales as $$S^2 \propto \Delta t^2$$, while the noise variance contains both signal-times-noise and noise-times-noise terms built from $$S + B + \sigma_r^2$$. As you make your single-frame exposure time $$\Delta t$$ shorter and shorter, your alignment accuracy passes through three distinct regimes:

1. **Dark sky, bright star ($$S \gg B, \sigma_r^2$$):** Signal Poisson noise dominates. Alignment error grows gently as $$\sigma_{\text{align}} \propto 1/\sqrt{\Delta t}$$.
2. **Suburban skyglow ($$B \gg S, \sigma_r^2$$):** Even with a hypothetical zero-read-noise camera, Poisson background fluctuations penalize your alignment by an extra factor of $$\sqrt{B/S}$$.
3. **Ultra-short exposures ($$\sigma_r^2 \gg S, B$$):** Read noise is fixed per frame while $$S$$ shrinks with $$\Delta t$$, so alignment error hits a steep cliff ($$\sigma_{\text{align}} \propto 1/\Delta t$$) until the $$N_1 N_2$$ noise floor overwhelms the $$S^2$$ peak and registration fails completely.

<figure>
  <img src="/images/2026-11-27-tracking-poisson-regimes.png" alt="Log-log plot of pairwise alignment error in pixels versus single-frame exposure time from 0.06s to 100s comparing dark sky ideal sensor, suburban Poisson skyglow, skyglow plus 3.5e- read noise, and a flat horizontal green band for mechanical star tracker error">
  <figcaption>Single-frame pairwise alignment error across three noise regimes as exposure time Δt shrinks, compared against a mechanical star tracker (green band). Notice that even with near-zero read noise, Poisson skyglow significantly degrades alignment—and mechanical tracking error stays flat regardless of how faint your target is.</figcaption>
</figure>

---

## Wait—What About Clever Workarounds?

If you've ever written a stacker or spent time on astrophotography forums, three clever objections will probably jump to mind right away. Let's check each one honestly.

### 1. "What if I average all frames and fit a single smooth drift path?"

Instead of estimating $$N$$ independent shifts $$d_1, \dots, d_N$$, you could assume the sky drifts at a constant velocity $$d_k = v \cdot t_k$$ and search for the single best velocity $$v$$ across the whole stack.

Does this help? **Yes**—fitting one global parameter instead of $$N$$ separate shifts uses all $$N(N-1)$$ frame pairs together, which reduces the estimation error compared to naive pairwise alignment.

**Does it escape the quadratic term?** **No.** To score whether a candidate drift path $$v$$ is right, you still have to maximize the sharpness $$\sum_x (\sum_k I_k(x + v t_k))^2$$—which expands into the exact same sum of pairwise cross-correlations $$\sum_{j \neq k} I_j I_k$$! If the stars are faint and Poisson-dominated, tracing the path still fights that second-order noise floor.

Even more amusingly: think about what you're actually doing when you fit a smooth drift path across the sky. You are trying to **rediscover Earth's rotation from noisy pixels**—while still suffering from field rotation, lens distortion, and star trailing *inside* each frame. A star tracker just hands you Earth's rotation directly.

### 2. "What if I align every short frame to a high-SNR stacked template?"

Iterative alignment—building a stack first, then re-aligning each individual frame against the cleaner master stack—is a great technique. Once you have a clean template, the template's noise drops near zero, which kills the $$N_{\text{template}} N_k$$ term.

However, two limits remain:
- You still need noisy pairwise alignment (with $$N_j N_k$$) to bootstrap the very first template.
- Every incoming short frame $$I_k$$ is **still** a noisy short exposure, so $$\sigma_{\text{align}}$$ is still bounded below by the single-frame SNR of $$I_k$$.

### 3. "What if I have plenty of bright stars in the field?"

This is a real, important nuance—and it explains why untracked wide-field Milky Way stacking works surprisingly well! If your field of view contains $$M$$ bright stars, you don't align on the faint nebula; you align on the bright stars, which cuts your alignment error by roughly $$1/\sqrt{M}$$.

Where tracking becomes non-negotiable is when that safety net disappears:
- **Long focal lengths** (narrow fields of view with only a handful of stars).
- **Narrowband filters** (Hα, OIII, SII), which dim stars dramatically to isolate nebulae.
- **Heavy light pollution**, where Poisson skyglow buries fainter alignment stars.

---

## The Real Reason Tracking Wins

It's easy to think of a star tracker or equatorial mount as just a piece of mechanical hardware that keeps stars from trailing. At a deeper level, **tracking is external information**.

- **Untracked stacking** throws away our knowledge of Earth's rotation and forces your software to re-measure the sky's position from scratch out of noisy pixels—which mathematically requires a second-order correlation whose noise permanently bloats your PSF.
- **Tracking** brings Earth's rotation in from outside the image. Yes, mounts still have mechanical error (periodic error, polar alignment drift, wind), **but that error is decoupled from the photon noise of your target.** You can engineer it down independently—with better polar alignment, better gears, or an autoguider locked onto a dedicated guide star—even when your main camera is staring at an ultra-faint nebula in narrowband.

Once the sky stays put, stacking goes back to being what we always wished it was: **simple, linear addition**, where every extra photon works cleanly in your favor.
