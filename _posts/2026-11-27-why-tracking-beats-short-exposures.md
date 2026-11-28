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

**Averaging works like magic when the star doesn't drift.** If you take $$N$$ identical, stationary frames and add them together, the signal grows by $$N$$ while the random noise only grows by $$\sqrt{N}$$, so your signal-to-noise ratio (SNR) improves cleanly by $$\sqrt{N}$$.

The trouble starts the moment the sky drifts across your sensor. Without a star tracker, collecting 60 seconds of light immediately puts you in a no-win trade-off:

- **Expose longer without tracking:** Earth rotates during the exposure, so your stars smear into streaks, spreading their photons over many pixels and crushing peak brightness.
- **Expose shorter and align in software:** Each individual frame is short enough to freeze the drift. Before you can average them, you have to measure how much the sky moved in each frame—either by comparing frames directly (cross-correlation) or by fitting the stars' positions (like a Gaussian fit).

At first glance, the second option sounds like a free lunch. In reality, the middle panel at the top of this post shows what happens instead: even though the trail is gone, the stacked star is **noticeably wider** and **dimmer at the peak** than the tracked exposure. You pay a tax either way—either motion blur *during* the exposure, or alignment blur *between* exposures.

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

Whether you convolve regions of interest, minimize least-squares error, or search for a global drift path across the whole stack, **comparing raw frames directly forces you into second order**.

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

## Breaking Down the Noise: $$S_\star$$, $$S_{\text{DSO}}$$, Skyglow, and Read Noise

In real astrophotography, it helps to separate two very different signals in the same frame:

- **$$S_\star$$** — the photons from the **bright stars** your software uses to align the frames.
- **$$S_{\text{DSO}}$$** — the photons from the **faint deep-sky object** (nebula or galaxy) you actually care about.

Every pixel in a single exposure of duration $$\Delta t$$ sits on top of three distinct noise sources:

1. **Signal photon noise (Poisson):** Target and star photons arrive randomly, so a mean signal of $$S \propto \Delta t$$ photons has variance $$S$$.
2. **Skyglow background noise (Poisson):** Light pollution and airglow add $$B \propto \Delta t$$ background photons per pixel, with variance $$B$$.
3. **Camera read noise:** Electronic readout adds a fixed variance $$\sigma_r^2$$ to every frame, regardless of how short $$\Delta t$$ is.

Putting them together, the total pixel noise variance in a single frame is:

$$
\text{Var}(N) = S + B + \sigma_r^2
$$

Here is the subtle trap with skyglow: before running a cross-correlation, you always subtract the *average* background $$\bar{B}$$ (otherwise $$\bar{B}^2$$ would completely swamp the correlation). **But subtracting the mean does not remove the Poisson fluctuations of the background.** Those random background wiggles stay inside $$N_1$$ and $$N_2$$.

When you expand the cross-correlation $$(S_\star + N_1)(S_\star + N_2)$$, the alignment signal scales as $$S_\star^2 \propto \Delta t^2$$, while the noise variance contains both signal-times-noise and noise-times-noise terms built from $$S_\star + B + \sigma_r^2$$. As you make your single-frame exposure time $$\Delta t$$ shorter and shorter, your alignment accuracy passes through three distinct regimes:

1. **Dark sky, bright alignment star ($$S_\star \gg B, \sigma_r^2$$):** Signal Poisson noise dominates. Alignment error grows gently as $$\sigma_{\text{align}} \propto 1/\sqrt{\Delta t}$$.
2. **Suburban skyglow ($$B \gg S_\star, \sigma_r^2$$):** Even with a hypothetical zero-read-noise camera, Poisson background fluctuations penalize your alignment by an extra factor of $$\sqrt{B}/S_\star$$.
3. **Ultra-short exposures ($$\sigma_r^2 \gg S_\star, B$$):** Read noise is fixed per frame while $$S_\star$$ shrinks with $$\Delta t$$, so alignment error hits a steep cliff ($$\sigma_{\text{align}} \propto 1/\Delta t$$) until the $$N_1 N_2$$ noise floor overwhelms the $$S_\star^2$$ peak and registration fails completely.

<figure>
  <img src="/images/2026-11-27-tracking-poisson-regimes.png" alt="Log-log plot of pairwise alignment error in pixels versus single-frame exposure time from 0.06s to 100s comparing dark sky ideal sensor, suburban Poisson skyglow, skyglow plus 3.5e- read noise, and a flat horizontal green band for mechanical star tracker error">
  <figcaption>Single-frame pairwise alignment error across three noise regimes as exposure time Δt shrinks, compared against a mechanical star tracker (green band). Notice that even with near-zero read noise, Poisson skyglow significantly degrades alignment—and mechanical tracking error stays flat regardless of how faint your target is.</figcaption>
</figure>

---

## Wait—What About Smarter Methods? (The Prior-Knowledge Ladder)

If you've ever written a stacker or spent time on astrophotography forums, several genuinely smart objections will jump to mind right away. In fact, they form a clean **ladder of how much prior knowledge you inject** into the alignment problem.

### 1. "What if I fit a Gaussian to each star instead of cross-correlating two noisy frames?"

This is a **genuinely better** method—and it's worth being completely honest about why!

When you fit a clean mathematical Gaussian $$G(x - \mu)$$ to a single noisy frame $$I(x) = S_\star(x) + N(x)$$ by least squares:

$$
\min_{\mu} \sum_x \big(I(x) - G(x - \mu)\big)^2 = \sum_x I^2 + \sum_x G^2 - 2\underbrace{\sum_x I(x)\, G(x - \mu)}_{\text{cross-correlation with a CLEAN template}}
$$

Because $$G$$ is noiseless, you get $$(S_\star + N)\,G = S_\star G + N G$$—**there is no $$N_1 N_2$$ term!** By injecting a **shape prior** (*"I know stars are smooth Gaussians"*), you turn alignment into a matched filter, which beats raw frame-to-frame cross-correlation.

**Why fitting to bright stars feels magical—and why it eventually hits a wall:**

Even with zero read noise, the best-case center uncertainty of a Gaussian fit to a star sitting on Poisson skyglow $$B$$ simplifies to a remarkably clean rule of thumb:

$$
\sigma_{\hat{\mu}} \ge \frac{\sqrt{2}\,\sigma_{\text{PSF}}}{\text{SNR}_\star}
$$

- **Above the threshold (bright star, say $$\text{SNR}_\star = 50$$):** Your alignment error is less than `3%` of a star width—sub-pixel magic! That's why star-based registration works so well when bright stars are available.
- **Below the threshold ($$\text{SNR}_\star \lesssim 3\text{–}5$$):** Random clumps of Poisson skyglow elsewhere in your search box start outshining your faint star. A Gaussian fit cannot conjure signal out of shot noise—it jumps off the star and locks onto a random noise peak.

*"Wait,"* you might wonder, *"even if the fitter misses the star most of the time and only gets lucky a fraction $$p$$ of the time, couldn't I just stack a huge number of frames and still pull the image out on top of a smeared background?"*

In theory, yes—**in practice, the penalty explodes:**

1. Only the $$p N$$ "lucky" frames land the target in the right spot, while *all* $$N$$ frames still add skyglow noise ($$\propto \sqrt{N B}$$). Your stacked SNR drops by a factor of $$p$$, which means matching a tracked stack takes **$$1/p^2$$ times as many frames**. Locking onto the star only `10%` of the time doesn't cost `10×` more frames—it costs **`100×` more frames**.
2. Right as $$\text{SNR}_\star$$ crosses the detection threshold ($$\sim 4 \to 1$$), the hit rate $$p$$ plunges **exponentially** as random skyglow peaks take over. And deep below the threshold (where $$p \propto S_\star$$), halving overall brightness doesn't just cost the usual `4×` more integration time ($$1/S^2$$)—you pay *another* `4×` penalty from missing the alignment peak, turning it into a **fourth-power law**:

$$
N_{\text{needed}} \propto \frac{1}{S^4} \quad \text{(16× more frames for every halving of intensity!)}
$$

That's the real limit of Gaussian star fitting: it works like magic as long as your single-frame stars sit comfortably above the skyglow, and falls off a cliff the moment they don't.

*(Bonus crossover: for deep-sky starfields, fitting Gaussians to multiple stars beats raw cross-correlation because it avoids the $$N_1 N_2$$ noise floor. Where cross-correlation genuinely wins is **planetary, lunar, and solar imaging**—there are no Gaussian point stars, and the entire frame is bright extended texture, so $$N_1 N_2$$ is tiny and cross-correlation locks onto the whole surface at once.)*

### 2. "What if I have plenty of bright stars in the field?"

This is the biggest real-world nuance—and it explains why untracked wide-field Milky Way stacking works surprisingly well!

You don't need to align on the faint nebula $$S_{\text{DSO}}$$; you borrow position information from the bright stars $$S_\star$$ in the same frame. If a 1-second wide-field exposure has 20 bright stars with high $$\text{SNR}_\star$$, Gaussian fitting can nail the alignment to **~0.01 pixels**—actually tighter than many mounts!

In effect, **untracked short-exposure stacking forces your main imaging camera to double as its own autoguider.**

- **In wide-field broadband** (lots of bright stars): alignment jitter is *not* the main bottleneck—tracking wins primarily on **read noise** (every short frame still adds read noise to your faint $$S_{\text{DSO}}$$, even if the bright stars align perfectly), **field rotation / cropping**, and **shutter/storage overhead**.
- **At long focal lengths, in narrowband, or under heavy light pollution**: that safety net vanishes. At `1000mm+`, your field of view is tiny (few stars) *and* Earth's rotation forces untracked exposures down to fractions of a second. Add a narrowband filter (to fight light pollution $$B$$ for $$S_{\text{DSO}}$$) and it *also* slashes $$S_\star$$ by 30–100×. Suddenly your main camera no longer has bright stars above the background in every sub-second frame—and the alignment wall hits hard.

### 3. "What if I fit a single smooth drift path across all frames?"

Assuming a smooth drift path $$d_k = v \cdot t_k$$ injects a **motion prior**—reducing $$N$$ unknown shifts to a single velocity $$v$$. That helps a lot compared to pairwise alignment, though scoring a candidate path $$v$$ still relies on the exact same quadratic cross-correlation sum $$\sum_{j \neq k} I_j I_k$$ (and still suffers from field rotation, lens distortion, and star trailing *inside* each frame). More to the point: fitting a smooth drift path is trying to **rediscover Earth's rotation from noisy pixels**—which a star tracker hands you directly.

### 4. "What about Expectation–Maximization (like Cryo-EM)?"

Instead of making a hard, brittle guess for each frame's shift, what if you use **Expectation–Maximization (EM)**—assigning a *soft probability weight* to every possible shift in every frame, averaging them into a better sky estimate, and iterating?

That actually **does** work even when $$\text{SNR} \ll 1$$—in fact, it's the exact mathematical idea behind **cryo-electron microscopy (cryo-EM)**, which reconstructs proteins from tens of thousands of frames where no single frame shows the molecule!

**The catch:** even the optimal EM algorithm cannot escape the information-theoretic wall of unknown shifts (known in applied math as *Multi-Reference Alignment*):

- **Tracked (known shifts, 1st moment):** $$N \propto 1/\text{SNR}^2$$ (`4×` more frames per halving)
- **Untracked, known/symmetric shape (2nd moment):** $$N \propto 1/\text{SNR}^4$$ (`16×` more frames per halving)
- **Untracked, arbitrary unknown shape (3rd moment):** $$N \propto 1/\text{SNR}^6$$ (`64×` more frames per halving!)

EM rescues you from hard-peak failures below the detection cliff, but you still pay an enormous sample-complexity tax compared to simply knowing where the sky is.

### 5. "What about polar alignment under heavy light pollution?"

Even with a tracker, you still look at stars to polar-align (Polaris or drift alignment). Why doesn't heavy skyglow $$B$$ ruin polar alignment the same way? **Integration time.** You only polar-align *once* at the start of the night, using blazingly bright stars (Polaris is magnitude 2) and multi-second exposures—completely decoupled from the short exposure ceiling of your imaging frames.

---

## The Real Reason Tracking Wins

Look at the whole progression as a ladder of **external information**:

1. **Raw cross-correlation ($$I_1 \cdot I_2$$):** No priors → pays the full $$S(N_1 + N_2) + N_1 N_2$$ tax (great for bright extended surfaces like planets/Moon, noisy on faint starfields).
2. **Gaussian fit / centroiding ($$I \cdot G$$):** Adds a *shape prior* → kills $$N_1 N_2$$, works like magic when you have bright stars $$S_\star \gg B$$, and falls off a cliff when single-frame $$\text{SNR}_\star$$ drops below ~3–5.
3. **Drift-path fitting & EM (Cryo-EM):** Adds a *motion prior* or soft-weights every possible shift → can work even at $$\text{SNR} \ll 1$$, but still pays $$1/\text{SNR}^4$$ to $$1/\text{SNR}^6$$ in required frames.
4. **Star tracker (+ autoguider):** Brings in **Earth's rotation externally** (and, with an autoguider, uses a dedicated *unfiltered* guide camera to borrow position from bright stars), freeing your main camera to take long, deep exposures of faint $$S_{\text{DSO}}$$ targets—even in narrowband under bright skies.

Yes, mounts still have mechanical error (periodic error, polar alignment drift, wind), **but that error is decoupled from the photon noise of your target.** You can engineer it down independently—and once the sky stays put, stacking goes back to being what we always wished it was: **simple, linear addition**, where every extra photon works cleanly in your favor.
