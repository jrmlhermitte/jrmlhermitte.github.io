---
layout: single
title: "Why Tracking Beats Short Exposures: Alignment Noise, Gaussian Cliffs, and the Limits of Stacking"
description: "Averaging stationary frames is easy; aligning drifting frames is not. Using a unified hazy-ring-plus-guide-star simulation, we compare cross-correlation, Gaussian star fitting, and Expectation-Maximization, and show why tracking wins."
image: /images/2026-11-27-tracking-catch22-psf.png
classes: theme-observatory
toc: true
toc_sticky: true
toc_label: "Star Chart"
toc_icon: "star"
astro_telemetry: "OPTICS & SIGNAL NOTE · TRACKING VS. SHORT-EXPOSURE STACKING"
---

<figure>
  <img src="/images/2026-11-27-tracking-catch22-psf.png" alt="Three-panel comparison of the same 60-second total integration on a hazy ring nebula plus one bright guide star: untracked 1x60s exposure with fixed 12 px drift (ring and star trailed), untracked 60x1s stack aligned by Gaussian fitting on the guide star (noisy guide star blurs ring walls), and tracked 1x60s exposure (crisp double-peaked ring walls)">
  <figcaption>Same 60 seconds of light on a hazy ring nebula plus one bright guide star: an untracked long exposure trails both ring and star (left), stacking 60 short untracked frames aligned on the guide star removes the trail but blurs the ring walls when the guide star is dim per frame (middle), while tracking keeps the ring razor-sharp (right).</figcaption>
</figure>

**TL;DR:** Astrophotographers usually explain the advantage of long tracked exposures in terms of **read noise**. That's real, but even with a hypothetical **zero-read-noise** camera, untracked short exposures still hit a wall. **Averaging works like magic when the sky doesn't drift; aligning drifting frames is much harder.** Cross-correlation works well for bright, amorphous surfaces but suffers a quadratic $$N_1 N_2$$ noise floor on faint targets. Fitting a Gaussian to a bright guide star beats cross-correlation when the star is bright, but suffers an **exponential breakdown** once the single-frame guide-star SNR drops below ~`3-5`. Even advanced **Expectation-Maximization (EM)** algorithms can't escape a steep $$1/\text{SNR}_{\text{single}}^4$$ to $$1/\text{SNR}_{\text{single}}^6$$ sample-complexity wall, whereas tracking uses external physical knowledge (Earth's rotation) to stay in the clean $$1/\text{SNR}_{\text{single}}^2$$ linear regime.

> *Note: Draft prepared in collaboration with Gemini 4 Neon (Medium) for review.*

---

## Our Model Scene: A Hazy Ring + One Guide Star

Throughout this post (in every plot and in the interactive simulator below), we'll use the exact same test scene: a **faint, hazy ring nebula** ($$S_{\text{DSO}}$$, like the Ring Nebula M57) with **one bright guide star** ($$S_\star$$) nearby, sitting on top of Poisson skyglow background ($$B$$).

> **A quick note on simplifications:** Real astrophotography frames often contain *multiple* stars, which helps in two ways: averaging $$M$$ bright stars shrinks alignment error by $$1/\sqrt{M}$$, and multiple stars are required to solve for **field rotation** over a long session. We ignore multi-star geometry and field rotation here because a single guide star already captures the exact scaling laws and failure modes, and under long focal lengths, narrowband filters, or heavy light pollution, you often only have one or two usable stars per short frame anyway.

---

## 1. Averaging With Tracking Is Easy

**Averaging works like magic when the star doesn't drift.**

A star tracker uses **external physical information** (Earth's known sidereal rotation rate) to hold the sky still on your sensor. Stacking $$N$$ stationary frames is purely **linear addition**:

$$
I_{\text{stack}}(x) = \frac{1}{N}\sum_{k=1}^{N} I_k(x)
$$

For two frames with signal $$S$$ and random noise $$N_1, N_2$$:

$$
(S + N_1) + (S + N_2) = 2S + (N_1 + N_2)
$$

Signal grows by $$N$$, random noise grows by $$\sqrt{N}$$, and your final SNR improves cleanly as $$\text{SNR}_{\text{final}} = \sqrt{N}\,\text{SNR}_{\text{single}}$$. For a fixed target image quality ($$\text{SNR}_{\text{target}}$$), the number of frames needed scales with the **single-frame** SNR as:

$$
N_{\text{tracked}} = \left(\frac{\text{SNR}_{\text{target}}}{\text{SNR}_{\text{single}}}\right)^2 \propto \frac{1}{\text{SNR}_{\text{single}}^2}
$$

In other words, halving your single-frame brightness takes `4×` as many tracked frames. Noise only enters linearly, and any mechanical mount error is completely decoupled from the photon noise of your target.

---

## 2. Shifting Without Tracking Is Not Easy

Without a tracker, Earth's rotation drags the sky across your sensor. Expose too long and the ring trails into a smear; expose short to freeze the drift and you have to **estimate the shift of every single frame from noisy pixels** before you can average them.

Broadly, there are two ways to estimate that shift:

1. **Direct Cross-Correlation (best for amorphous / extended images):** Slide two frames over each other and multiply them pixel-by-pixel to find the maximum overlap. This is great when there are no point-like stars, such as **planetary, lunar, or solar imaging**, where the entire frame is bright extended texture.
2. **Gaussian Fitting on a Guide Star (best for sharp peaks):** Instead of comparing two noisy frames against each other, fit a clean mathematical Gaussian to the bright guide star in each frame and use its center to align the faint hazy ring.

### Why Direct Cross-Correlation Pays a Quadratic Noise Tax

Why can't you align two frames with a simple linear sum? Imagine a star of brightness `100` in Frame 1 and `100` in Frame 2:

- **Aligned (overlap):** 1 pixel of brightness `200`.
- **Misaligned (miss):** 2 pixels of brightness `100` each.

Linear addition gives `200` in both cases, so it is blind to overlap. To reward overlap, you must go at least **second-order (quadratic)**, e.g., squaring the stack: $$200^2 = 40{,}000$$ vs. $$100^2 + 100^2 = 20{,}000$$. That extra `+20,000` comes from the cross-correlation term $$2\,I_1 I_2$$ in $$(I_1 + I_2)^2 = I_1^2 + I_2^2 + 2\,I_1 I_2$$ (see [Appendix A1](#appendix-derivations)).

The moment you multiply two noisy frames together, you inherit a **noise-times-noise floor**:

$$
I_1 \cdot I_2 = (S + N_1)(S + N_2) = S^2 + S(N_1 + N_2) + \mathbf{N_1 N_2}
$$

<figure>
  <img src="/images/2026-11-27-tracking-linear-vs-quadratic.png" alt="Two-panel plot: left panel compares Linear Sum (200 vs 200 tie) against Squared Sum (40,000 aligned vs 20,000 misaligned, highlighting the extra 2*I1*I2 overlap term); right panel shows the second-order sharpness curve locks onto the true +12 px shift at high SNR, but breaks down into false peaks driven by N1*N2 noise bumps at low SNR">
  <figcaption>Left: linear addition ties (200 vs. 200) whether two stars overlap or miss; squaring breaks the tie through the 2 I₁I₂ cross-term. Right: at high SNR (cyan), cross-correlation cleanly finds the +12 px shift; in a noisy short frame (red), the quadratic N₁N₂ floor creates false peaks.</figcaption>
</figure>

### Try It Yourself: Hazy Ring + Guide Star Simulator

Drag the sliders below to test our unified **Hazy Ring + Guide Star** scene live in your browser (pure Poisson photons + skyglow + read noise, with zero shortcuts). Switch between **Gaussian Fit** and **Cross-Correlation**, try setting **Read Noise to `0.0 e⁻`**, and slowly dial down **Guide Star Intensity** (or increase $$N$$) to watch the hazy ring's walls wash out!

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
  grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
  gap: 0.85rem 1.1rem;
  margin-bottom: 0.9rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid rgba(103, 232, 249, 0.14);
}
#astro-tracking-sim .sim-ctrl label {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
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
  gap: 0.6rem;
  margin-bottom: 0.9rem;
  font-size: 0.82rem;
  color: #93a6c2;
}
#astro-tracking-sim .sim-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
#astro-tracking-sim select,
#astro-tracking-sim #sim-reroll {
  background: rgba(56, 189, 248, 0.14);
  color: #67e8f9;
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: 6px;
  padding: 0.3rem 0.65rem;
  font-size: 0.82rem;
  font-family: "IBM Plex Mono", monospace;
  cursor: pointer;
}
#astro-tracking-sim select option {
  background: #0a101f;
  color: #dce6f4;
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
  font-size: 0.85rem;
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
  font-size: 0.77rem;
  font-family: "IBM Plex Mono", monospace;
  color: #dce6f4;
  background: rgba(12, 20, 38, 0.85);
  border-radius: 6px;
  padding: 0.4rem 0.55rem;
}
#astro-tracking-sim .sim-metrics .sim-note {
  color: #93a6c2;
  font-size: 0.73rem;
}
</style>

<div id="astro-tracking-sim">
  <div class="sim-controls">
    <div class="sim-ctrl">
      <label for="sim-flux">Guide Star Intensity (S★) <strong id="sim-flux-val">5,000 e⁻</strong></label>
      <input id="sim-flux" type="range" min="600" max="20000" step="200" value="5000">
    </div>
    <div class="sim-ctrl">
      <label for="sim-n">Short Exposures (N) <strong id="sim-n-val">40 frames</strong></label>
      <input id="sim-n" type="range" min="4" max="120" step="2" value="40">
    </div>
    <div class="sim-ctrl">
      <label for="sim-bg">Total Skyglow (B) <strong id="sim-bg-val">800 e⁻/px</strong></label>
      <input id="sim-bg" type="range" min="80" max="1800" step="40" value="800">
    </div>
    <div class="sim-ctrl">
      <label for="sim-rn">Read Noise / Frame <strong id="sim-rn-val">2.0 e⁻</strong></label>
      <input id="sim-rn" type="range" min="0" max="6" step="0.5" value="2.0">
    </div>
  </div>
  <div class="sim-toolbar">
    <span>Same 60s total integration. Bottom plots show a 1D slice through the hazy ring (dotted cyan = Tracked).</span>
    <div class="sim-actions">
      <select id="sim-method" aria-label="Alignment method">
        <option value="gaussian" selected>Method: Gaussian Fit (Guide Star)</option>
        <option value="xcorr">Method: Raw Cross-Correlation</option>
      </select>
      <button id="sim-reroll" type="button">↻ Re-roll Noise</button>
    </div>
  </div>
  <div class="sim-grid">
    <div class="sim-card">
      <h4 style="color:#f87171;">1. Untracked Long (1 × 60s)</h4>
      <canvas id="sim-c2d-trail" width="245" height="245"></canvas>
      <canvas id="sim-c1d-trail" width="245" height="96"></canvas>
      <div id="sim-m-trail" class="sim-metrics"></div>
    </div>
    <div class="sim-card">
      <h4 id="sim-short-title" style="color:#fbbf24;">2. Untracked (40×1.5s, Gaussian Fit)</h4>
      <canvas id="sim-c2d-short" width="245" height="245"></canvas>
      <canvas id="sim-c1d-short" width="245" height="96"></canvas>
      <div id="sim-m-short" class="sim-metrics"></div>
    </div>
    <div class="sim-card">
      <h4 style="color:#38bdf8;">3. Tracked Long (1 × 60s)</h4>
      <canvas id="sim-c2d-track" width="245" height="245"></canvas>
      <canvas id="sim-c1d-track" width="245" height="96"></canvas>
      <div id="sim-m-track" class="sim-metrics"></div>
    </div>
  </div>
</div>
<script src="/js/tracking-sim.js"></script>

---

## 3. Why Gaussian Fitting Beats Cross-Correlation (Until It Blows Up)

When you have a sharp guide star in the frame, fitting a clean mathematical Gaussian $$G(x - \mu)$$ to each frame is strictly better than raw frame-to-frame cross-correlation. Why? Because $$G$$ is **noiseless**: correlating your frame against $$G$$ gives $$(S_\star + N)\,G = S_\star G + N G$$, completely eliminating the $$N_1 N_2$$ noise-times-noise term.

### High Guide-Star Intensity: Sub-Pixel Magic

In the skyglow-dominated regime (even with zero read noise), the best-case center uncertainty of a Gaussian fit simplifies to a remarkably clean rule (derived in [Appendix A2](#appendix-derivations)):

$$
\sigma_{\hat{\mu}} \ge \frac{\sqrt{2}\,\sigma_{\text{PSF}}}{\text{SNR}_\star}
$$

Compare this against raw cross-correlation over an ROI of $$P$$ pixels ([Appendix A3](#appendix-derivations)): cross-correlation carries an extra $$P B^2$$ variance from the $$N_1 N_2$$ term, so for a point-like guide star, **Gaussian fitting always wins** (while cross-correlation wins on bright, extended amorphous targets like planets or the Moon where no Gaussian peak exists).

When your guide star is bright (say $$\text{SNR}_\star = 50$$ in a single frame), $$\sigma_{\hat{\mu}} \approx 0.03\,\sigma_{\text{PSF}}$$, which is sub-pixel magic! That's why wide-field broadband stacking with bright stars works so well: you're effectively **borrowing position from a bright star so your main camera doubles as its own autoguider.**

### The Permanent Blur Tax

Even when alignment jitter $$\sigma_{\text{align}}$$ is moderate, there is a crucial catch: **unlike sky noise, alignment blur does not average away as you stack more frames.**

$$
\sigma_{\text{PSF, stacked}}^2 = \sigma_{\text{PSF, true}}^2 + \sigma_{\text{align}}^2
$$

There is no $$1/N$$ in front of $$\sigma_{\text{align}}^2$$. Taking 256 (or 10,000) short frames cuts sky noise as $$1/\sqrt{N}$$, but the alignment jitter from each individual short frame stays permanently baked into the width of your stars and hazy ring walls.

<figure>
  <img src="/images/2026-11-27-tracking-alignment-jitter-vs-n.png" alt="Two-panel plot versus number of stacked frames N from 1 to 256: left panel shows background sky noise dropping cleanly as 1/sqrt(N) for both tracked and untracked stacks; right panel shows star FWHM staying tight at 4.24 px for the tracked stack while the untracked aligned stack stays permanently bloated around 5.3 px even at N = 256">
  <figcaption>Left: stacking more short frames reduces sky background noise as 1/√N. Right: single-frame alignment jitter never averages back out of the PSF. Even at N = 256 frames, the stacked width stays pinned to √(FWHM_PSF² + FWHM_align²).</figcaption>
</figure>

### Low Guide-Star Intensity: The Exponential Cliff

Now dial down the guide star's single-frame brightness (for example, by shooting at a long focal length, adding a narrowband filter to cut light pollution $$B$$, or shortening $$\Delta t$$ to freeze trailing).

Once $$\text{SNR}_\star$$ drops below **~3 to 5**, random clumps of Poisson skyglow elsewhere in your search window regularly look *more* like a Gaussian star than your faint guide star does. The Gaussian fitter doesn't just get gradually noisier: **it jumps completely off the star and locks onto shot noise.**

Suppose the fitter only hits the true guide star a fraction $$p$$ of the time and smears the other $$(1 - p)$$ frames into the background. Because *all* $$N$$ frames still add skyglow noise while only $$p N$$ frames contribute aligned ring signal, matching a tracked stack requires ([Appendix A4](#appendix-derivations)):

$$
N_{\text{needed}} = \frac{1}{p^2}\,N_{\text{tracked}}
$$

- Across the detection cliff ($$\text{SNR}_\star \sim 4 \to 1$$), the hit rate $$p$$ drops **exponentially**, causing $$1/p^2$$ to explode.
- Deep below the cliff (where $$p \propto S_\star$$), halving overall brightness costs `4×` from signal loss *plus* another `4×` from missing the alignment peak, giving a **fourth-power law** ($$N_{\text{needed}} \propto 1/S^4$$, or **`16×` more frames per halving**).

<figure>
  <img src="/images/2026-11-28-tracking-gaussian-breakdown.png" alt="Two-panel Monte Carlo simulation of 2D Gaussian fitting in pure Poisson skyglow with zero read noise: left panel shows RMS alignment error hugging the ideal sqrt(2)*sigma/SNR curve above SNR 5 then jumping catastrophically below SNR 4; right panel shows required frame multiplier 1/p^2 sitting flat at 1x above SNR 5 then shooting up exponentially below SNR 4">
  <figcaption>Monte Carlo simulation of 2D Gaussian fitting on a guide star in pure Poisson skyglow (zero read noise). Left: above SNR★ ≈ 5, the fitter hugs the ideal √2 σ_PSF / SNR★ curve; below ~4, it jumps catastrophically onto random skyglow clumps. Right: the extra-frame penalty 1/p² explodes exponentially below the detection cliff.</figcaption>
</figure>

---

## 4. Expectation-Maximization (EM): Can We Beat the Cliff?

If hard peak-picking breaks down below $$\text{SNR}_\star \approx 3\text{–}4$$, what if we refuse to make a hard guess?

That's the idea behind **Expectation-Maximization (EM)**, the exact algorithm that powers **cryo-electron microscopy (cryo-EM)** to reconstruct 3D proteins from tens of thousands of frames where no single frame visibly shows the molecule:

1. **E-step:** Given our current estimate of the hazy ring + star $$\hat{S}(x)$$, compute a *soft probability weight* $$w_k(d)$$ for **every** possible shift $$d$$ in frame $$k$$.
2. **M-step:** Update $$\hat{S}(x)$$ with a probability-weighted average over all shifts of all frames, then repeat.

Below is an actual FFT-based EM simulation on our **Hazy Ring + Guide Star** scene (`400` frames, pure Poisson skyglow, zero read noise) pushed well below the detection cliff (single-frame $$\text{SNR}_\star = 2.0$$):

<figure>
  <img src="/images/2026-11-28-tracking-em-simulation.png" alt="Four-panel comparison at single-frame guide-star SNR 2.0 with zero read noise over 400 frames: 1. Single raw frame shows pure shot noise where neither ring nor star is visible; 2. Hard Gaussian fit hits only 47 percent of frames, smearing the ring while stacking noise bias onto the guide star; 3. Regularized FFT-EM pulls the hazy ring and guide star cleanly out of the noise with gold-standard half-map correlation 0.78; 4. Tracked stack recovers the sharpest ring walls and tightest guide star">
  <figcaption>400 frames at single-frame SNR★ = 2.0 (zero read noise): hard Gaussian fitting misses 53% of frames and smears the ring (panel 2), whereas regularized FFT-EM recovers the ring cleanly with an odd/even half-map correlation of r = 0.78 (panel 3). Notice, however, that EM's soft shift averaging visibly softens the guide star and ring walls compared to the tracked stack (panel 4).</figcaption>
</figure>

Two practical lessons jump right out of running this simulation:

- **Regularization is essential ("Einstein from noise"):** Naive, unregularized EM immediately overfits high-frequency pixel noise and hallucinates fake bright streaks. Just like real cryo-EM software, we have to low-pass filter the E-step template and validate with **gold-standard half-maps** (running EM independently on odd vs. even frames, which agree at $$r = 0.78$$ here).
- **EM still pays a sharpness tax vs. tracking:** Because EM spreads each frame's weight softly across plausible shifts, it gently blurs the final reconstruction (notice the fatter guide star and softer ring walls in panel 3 compared to the crisp tracked stack in panel 4).

### When Are We Better Off With EM?

- **Below the single-frame detection cliff ($$\text{SNR}_\star \lesssim 3$$):** Hard Gaussian fitting collapses because wrong frames lock onto noise peaks. By keeping soft probability weights across all candidate shifts, EM **can** still converge and pull the hazy ring out of the noise, even when $$\text{SNR}_{\text{single}} \ll 1$$.
- **Above the cliff ($$\text{SNR}_\star \gtrsim 5$$):** Hard Gaussian fitting on a bright guide star is already near the Cramér-Rao bound and orders of magnitude faster than EM.

### The Fundamental Limits of EM

Even though EM rescues you from the hard-peak cliff, a landmark result in applied math (*Multi-Reference Alignment*) proves that **no algorithm (not even optimal EM) can escape the sample-complexity wall of unknown shifts**. Holding desired final quality fixed and varying single-frame SNR ($$\text{SNR}_{\text{single}}$$):

| Scenario | Moment Needed | Frames Needed | Cost per Halving of Intensity |
| :--- | :---: | :---: | :---: |
| **Tracked (known shifts)** | 1st (linear mean) | $$N \propto 1/\text{SNR}_{\text{single}}^2$$ | **4×** |
| **Untracked EM (known/symmetric shape)** | 2nd (correlation) | $$N \propto 1/\text{SNR}_{\text{single}}^4$$ | **16×** |
| **Untracked EM (arbitrary unknown shape)** | 3rd (bispectrum) | $$N \propto 1/\text{SNR}_{\text{single}}^6$$ | **64×** |

EM makes ultra-low-SNR alignment *possible* in principle, at the brutal cost of needing `16×` to `64×` more integration time every time your target gets half as bright. In practice, amateur astronomers rarely need EM for alignment: unlike cryo-EM, where you cannot put a star tracker on a randomly tumbling molecule, we have the luxury of simply tracking the sky (and only niche cases like millisecond speckle imaging or blind faint-asteroid hunting truly enter this regime).

---

## 5. Why Tracking Still Wins

Look at the full progression as a ladder of **external information**:

1. **Cross-correlation ($$I_1 \cdot I_2$$):** Great for bright, amorphous extended targets (planets, Moon); pays the $$N_1 N_2$$ noise floor on faint starfields.
2. **Gaussian fit on a guide star ($$I \cdot G$$):** Kills $$N_1 N_2$$ and feels like sub-pixel magic when single-frame $$\text{SNR}_\star \gtrsim 5$$, then hits an exponential cliff below ~`3-5`.
3. **Expectation-Maximization (EM):** Bridges the cliff down to $$\text{SNR}_{\text{single}} \ll 1$$, but still pays $$1/\text{SNR}_{\text{single}}^4$$ to $$1/\text{SNR}_{\text{single}}^6$$ in required frames.
4. **Star tracker (+ autoguider):** Brings in **Earth's rotation externally**. Even polar alignment under heavy light pollution stays easy because you only do it *once* at the start of the night on bright stars with multi-second exposures. Pair a mount with a dedicated *unfiltered* guide camera, and your main camera is completely freed to take long, deep exposures of faint narrowband targets, back in the clean $$1/\text{SNR}_{\text{single}}^2$$ linear world.

---

## Appendix: Derivations

### A1. Why Detecting Overlap Is At Least Quadratic

For $$N$$ frames $$I_k(x)$$ shifted by $$d_k$$, total flux $$\sum_x \sum_k I_k(x + d_k)$$ is invariant to shifting. The simplest sharpness metric that rewards overlapping peaks is the sum of squared intensities:

$$
\sum_x \left(\sum_{k=1}^{N} I_k(x + d_k)\right)^2 = \underbrace{\sum_{k=1}^{N} \sum_x I_k(x)^2}_{\text{constant}} + \sum_{j \neq k} \underbrace{\sum_x I_j(x + d_j)\, I_k(x + d_k)}_{\text{pairwise cross-correlation}}
$$

Similarly, minimizing least-squares difference $$\sum_x (I_1(x) - I_2(x+\delta))^2 = \sum I_1^2 + \sum I_2^2 - 2\sum_x I_1(x) I_2(x+\delta)$$ maximizes the exact same cross-correlation term.

### A2. Gaussian-Fit Uncertainty $$\sigma_{\hat{\mu}} = \sqrt{2}\,\sigma_{\text{PSF}} / \text{SNR}_\star$$

For a normalized 2D Gaussian star $$G(x, y) = \frac{1}{2\pi\sigma_{\text{PSF}}^2} e^{-(x^2+y^2)/(2\sigma_{\text{PSF}}^2)}$$ of flux $$S_\star$$ on uniform Poisson skyglow $$B$$ (zero read noise), the Fisher information for the center $$\mu$$ in the skyglow-dominated limit ($$S_\star G_{\text{peak}} \ll B$$) is:

$$
\mathcal{I}(\mu) = \iint \frac{S_\star^2 \left(\frac{\partial G}{\partial \mu}\right)^2}{B}\,dx\,dy = \frac{S_\star^2}{8\pi\,\sigma_{\text{PSF}}^4\,B} \implies \sigma_{\hat{\mu}} \ge \sqrt{8\pi}\,\frac{\sigma_{\text{PSF}}^2\,\sqrt{B}}{S_\star}
$$

Meanwhile, the optimal matched-filter detection SNR of the star against skyglow $$B$$ is:

$$
\text{SNR}_\star = \frac{S_\star}{\sqrt{B}}\sqrt{\iint G(x, y)^2\,dx\,dy} = \frac{S_\star}{2\sqrt{\pi}\,\sigma_{\text{PSF}}\,\sqrt{B}}
$$

Substituting $$\text{SNR}_\star$$ into $$\sigma_{\hat{\mu}}$$ directly yields:

$$
\sigma_{\hat{\mu}} \ge \frac{\sqrt{2}\,\sigma_{\text{PSF}}}{\text{SNR}_\star}
$$

### A3. Crossover Between Cross-Correlation and Gaussian Fitting

For a single Gaussian star of flux $$S_1$$, pairwise Gaussian-fit alignment has $$\text{SNR}_{\text{Gauss}} \propto S_1 / \sqrt{2B}$$ (no $$N_1 N_2$$ term). Raw cross-correlation over a $$P$$-pixel ROI containing total structured signal energy $$E_{\text{tot}}$$ has signal $$\propto E_{\text{tot}}$$ and variance $$\propto 2 B E_{\text{tot}} + P B^2$$, giving:

$$
\text{SNR}_{\text{xcorr}} \propto \frac{E_{\text{tot}}}{\sqrt{2 B E_{\text{tot}} + P B^2}}
$$

For one isolated round star ($$E_{\text{tot}} = S_1^2$$), the extra $$P B^2$$ term guarantees Gaussian fitting always wins. Cross-correlation wins when there are no point-like Gaussian peaks and the entire ROI is high-SNR extended texture ($$E_{\text{tot}} \gg P B$$, such as planetary/lunar surfaces).

### A4. The $$1/p^2$$ and $$1/S^4$$ Penalty Below the Detection Cliff

If a single-frame fitter locks onto the true star with probability $$p$$ and misses with probability $$1 - p$$ (smearing those frames into the background), only $$p N$$ frames add aligned target signal while all $$N$$ frames contribute background noise:

$$
\text{SNR}_{\text{stack}} \propto \frac{p \cdot N \cdot S_{\text{DSO}}}{\sqrt{N B}} = p\sqrt{N}\,\text{SNR}_{\text{single}} \implies N_{\text{needed}} = \frac{1}{p^2}\,N_{\text{tracked}}
$$

Across the detection cliff ($$\text{SNR}_\star \sim \sqrt{2\ln M_{\text{box}}} \approx 3\text{–}4$$), $$p$$ drops exponentially as a Gaussian tail. Deep below the cliff ($$\text{SNR}_\star \ll 1$$), the excess probability above random guessing scales linearly with star flux ($$p_{\text{excess}} \propto S_\star$$), so halving overall intensity costs $$1/S^2$$ from signal loss times $$1/p^2 \propto 1/S^2$$ from alignment misses, giving $$N_{\text{needed}} \propto 1/S^4$$.
