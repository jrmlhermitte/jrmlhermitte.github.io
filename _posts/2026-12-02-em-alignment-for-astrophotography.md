---
layout: single
title: "Expectation-Maximization for Astrophotography: Aligning Star-Starved Frames When Stars Disappear"
description: "When star-based alignment fails on sparse or photon-starved fields, Expectation-Maximization (EM) rescues the stack by turning cross-correlation into an iterative, soft-weighted consensus. Tested on 90 real frames of M104 (the Sombrero Galaxy), M57, and M51."
image: /images/2026-12-02-em-m104-comparison.jpg
classes: theme-observatory
toc: true
toc_sticky: true
toc_label: "Star Chart"
toc_icon: "star"
astro_telemetry: "OPTICS & SIGNAL NOTE · EXPECTATION-MAXIMIZATION ALIGNMENT"
---

<figure>
  <img src="/images/2026-12-02-em-m104-comparison.jpg" alt="Four-panel apples-to-apples comparison of 90 real 30-second frames of M104 (the Sombrero Galaxy) captured on a Canon EOS 700D: (a) Final 90-frame EM alignment with synthetic flat and dispersion fix shows a sharp dust lane and core; (b) 90-frame EM without dispersion fix shows atmospheric chromatic dispersion; (c) 90-frame star registration with Winsorized clipping fails with only 1 star detected; (d) 90-frame naive unaligned average smears the galaxy diagonally">
  <figcaption>90 real 30-second exposures (45 minutes total, Canon EOS 700D, ISO 800; raw frames courtesy of Nick Rahne) of M104, the Sombrero Galaxy, with unguided drift of over 350 pixels and 3.1° of field rotation. Star registration (c) fails completely because only 1 faint field star is visible (SNR = 11.5), whereas Expectation-Maximization (a, b) locks all 90/90 frames directly onto the galaxy itself (SNR = 264.0, a 23× gain) and even reveals real atmospheric chromatic dispersion fixed in (a).</figcaption>
</figure>

**TL;DR:** In our [previous post](/2026/11/27/stacking-without-a-tracker.html), we saw that star-based Gaussian fitting wins when bright guide stars are in view, while raw cross-correlation pools many faint stars. Yet *pairwise* cross-correlation still pays a heavy $$N_1 N_2$$ noise floor, and hard peak-picking (`argmax`) falls off a cliff when individual frames are star-starved or buried in noise. **Expectation-Maximization (EM)**, borrowed from cryo-EM microscopy, upgrades cross-correlation in two ways:

1. **Correlate against the emerging stack, not a single noisy frame:** Matching each frame against the running consensus average slashes the quadratic $$N_1 N_2$$ noise floor as the stack cleans up.
2. **Use soft probability weights instead of a brittle hard `argmax`:** Averaging over plausible shifts lets EM pull targets out of pure static and lock directly onto extended galaxies or nebulae when star detectors find zero stars.

> NOTE: My ideas, astrophotography data, and analysis, aided by Gemini Neon (medium) for derivations, code, and plotting. Full C++ and Python implementation in [jrmlhermitte/astro_stacker](https://github.com/jrmlhermitte/astro_stacker) · [Download the full 4-page technical paper (PDF)](/pdfs/2026-12-02-streaming-em-m104-paper.pdf).

---

## 1. Shift-Alignment EM *Is* Iterative, Soft-Weighted Cross-Correlation

At first glance, "Expectation-Maximization" sounds like an exotic machine-learning algorithm completely separate from classical cross-correlation. In reality, **shift-alignment EM is literally an iterative, soft-weighted version of cross-correlation** ([Appendix A1](#appendix-a1)).

In naive pairwise cross-correlation, you slide noisy Frame $$k$$ over a single noisy Reference Frame $$1$$, compute the overlap $$C(\delta) = \sum_x I_k(x + \delta)\,I_1(x)$$, and commit 100% to the single highest pixel (`argmax`). That has two weaknesses:

- **Noisy template:** Multiplying two single noisy frames creates the quadratic $$N_1 N_2$$ floor across every empty sky pixel (see [our previous post's cross-correlation noise breakdown](/2026/11/27/stacking-without-a-tracker.html#method-2-direct-cross-correlation-and-its-quadratic-noise-tax)).
- **All-or-nothing misses:** If a random noise bump beats the true peak by even 1%, `argmax` jumps completely onto the wrong shift and smears the target.

**Why it has to iterate (the chicken-and-egg loop):** At the start, you know *neither* the clean target image $$S$$ *nor* the true frame shifts $$\delta_k$$. EM breaks that deadlock by alternating two steps that feed into each other:

**Step 1 (E-step: recalculate the shift weights $$q_k(\delta)$$):** Holding the current template $$\hat{S}^{(t)}$$ fixed, correlate each frame $$I_k$$ against the **leave-one-out consensus** $$\hat{S}^{(t)}_{-k}$$ (the average of all *other* frames, excluding frame $$k$$ itself so it can never lock onto its own pixel noise). Computing this cross-correlation across all candidate shifts at once is done efficiently with a 2D [Fast Fourier Transform (FFT)](https://en.wikipedia.org/wiki/Fast_Fourier_transform). We then convert the cross-correlation peak $$C_k(\delta)$$ into a **soft probability distribution** over candidate shifts $$\delta$$:

$$
q_k^{(t)}(\delta) \propto \exp\!\left(\frac{C_k(\delta) - C_{\max}}{\sigma_k^2}\right)
$$

**Step 2 (M-step: recalculate the template $$\hat{S}^{(t+1)}$$):** Holding those shift weights $$q_k^{(t)}(\delta)$$ fixed, shift and average every frame across its plausible shifts weighted by $$q_k^{(t)}(\delta)$$ to build a **new, cleaner consensus template** $$\hat{S}^{(t+1)}$$.

**Why run the E-step again after the M-step finishes?** On the first pass, $$\hat{S}^{(0)}$$ is still noisy and blurry (just a single reference frame), so the E-step produces broad, uncertain shift weights $$q_k^{(0)}(\delta)$$. Stacking all $$N$$ frames in the M-step cancels out most of the skyglow noise and produces a **much cleaner template** $$\hat{S}^{(1)}$$. Now that the template is cleaner, re-running the E-step against $$\hat{S}^{(1)}$$ yields **sharper, more confident shift weights** $$q_k^{(1)}(\delta)$$, which lets the next M-step build an even sharper $$\hat{S}^{(2)}$$, and so on until both stop changing.

Mathematically, each E-step constructs a simple, solvable **lower-bound hill** (the [ELBO](https://en.wikipedia.org/wiki/Expectation%E2%80%93maximization_algorithm#Proof_of_correctness)) that sits underneath the true likelihood landscape we cannot evaluate directly because the shifts are hidden. The M-step jumps straight to the peak of that surrogate hill, which is **guaranteed to climb upward** on the true likelihood; the next E-step then builds a new, higher surrogate hill from your improved vantage point. Think of walking toward a dim beacon in thick fog: each step closer makes the beacon clearer, letting you take an even more accurate heading on the next step. *(Important caveat: EM is guaranteed to climb to a **local** maximum, not necessarily the global one, which is exactly why a cramped search window can trap frames in a secondary "ghost" peak, as we'll see in Section 4!)*

Once the coarse EM cross-correlation loop converges on the global shift and rotation, a full-resolution sub-pixel refinement (Huber-IRLS Gauss-Newton against $$\hat{S}_{-k}$$) locks in sub-pixel accuracy (implemented in [`em_registration.cpp`](https://github.com/jrmlhermitte/astro_stacker/blob/main/cpp_stacker/src/em_registration.cpp)).

---

## 2. Real-Sky Proof: Rescuing 90 Frames of M104 (The Sombrero Galaxy)

Theory is nice, but does EM actually rescue real backyard data that breaks standard astrophotography stackers?

Consider a real 45-minute capture of **M104 (the Sombrero Galaxy)**, raw exposures courtesy of Nick Rahne, taken with a Canon EOS 700D (`90 × 30 s`, ISO 800, 20 darks, plus 20 bias frames taken mid-session between frames 59 and 60). Because M104 sits at high galactic latitude ($$b \approx +51^\circ$$), the tight prime-focus field of view is nearly devoid of bright stars. Worse, unguided drift across the 90-minute session dragged the galaxy across **`dx = -58.5 → +159.4 px`**, **`dy = +43.7 → -358.9 px`**, and **`3.1°` of field rotation**.

Look at what happened in the hero comparison at the top of this post:

- **Standard Star Registration (`(c)`):** Legacy DeepSkyStacker reported `NrStars = 0`, and our own star detector found only **1 faint star** (`1/90` frames matched, 0 star triangles). Because the drifting galaxy never lined up, temporal Winsorized sigma clipping treated M104 itself as a moving outlier and clipped it nearly out of existence (**`SNR = 11.5`**).
- **90-Frame EM + Synthetic Flat (`(a)` and `(b)`):** EM didn't need a single guide star. It locked **`90/90` frames** directly onto M104's extended bulge and dust lane (normalized cross-correlation `NCC = 0.727–0.879`, median `0.836`, Kish effective sample size **`89.48 / 90`**). Sky noise (MAD) dropped from `4.14` (at 20 frames) to **`2.00`** (at 90 frames), matching the theoretical $$\sqrt{90/20} = 2.12\times$$ Poisson scaling, and peak SNR jumped to **`264.0`** (**23× higher** than the failed 90-frame star stack!).
- **Bonus real-world payoff (`(b) → (a)`):** Because M104 sits low in the southern sky ($$\text{Dec} = -11^\circ 37'$$), Earth's atmosphere acts like a prism. Once EM locked the stack sharply, you could literally see ~`9 px` of vertical red-to-blue **atmospheric chromatic dispersion** (`R - G = (+1.4, -4.0) px`, `B - G = (-1.6, +4.8) px`) in panel `(b)`. Aligning R and B onto G with sub-pixel 2D-FFT shifts cut the color residual to **`±0.15 px`**, revealing the crisp dust lane in panel `(a)`.

Zooming out to the full sensor also shows the blind **synthetic flat-fielding** pass (estimating radial vignetting and dust motes directly from the aligned sky background), which flattened corner-to-center brightness from `0.858` to **`0.971`** (removing `13.0%` vignetting and `0.93%` dust-mote RMS) while NVMe streaming kept peak memory at just **`3.54 GB`** instead of `>26 GB` in-RAM (full benchmarks and implementation details in the [technical paper PDF](/pdfs/2026-12-02-streaming-em-m104-paper.pdf)):

<figure>
  <img src="/images/2026-12-02-em-m104-full.jpg" alt="Full-sensor 90-frame EM-aligned stack of M104 (the Sombrero Galaxy) with synthetic flat-fielding and dispersion fix, showing an evenly flattened background across the entire frame">
  <figcaption>Full-sensor 90-frame EM + synthetic flat-field stack of M104 (raw frames courtesy of Nick Rahne). Even across the full 5208×3476 Canon EOS 700D frame, the background is flat to 97.1% corner-to-center uniformity with zero vignetting rings or dust motes.</figcaption>
</figure>

---

## 3. Pulling the Ring Nebula (M57) Out of Pure Static

What happens when you push even further, all the way into the photon-starved regime where **no individual frame shows anything but static**?

Below is a `200`-frame synthetic stress test built from a real M57 (Ring Nebula) ground truth, buried in heavy noise so the **peak single-frame pixel SNR is just `0.22`** (panel `(b)` looks like pure television static). Both **Star Registration (`r = 0.32`)** and **Pairwise FFT Cross-Correlation (`r = 0.23`)** fail completely because no single frame has enough signal to lock onto. **Soft-EM**, by contrast, pools all 200 frames iteratively and pulls the Ring Nebula cleanly out of the noise (**`r = 0.95`**):

<figure>
  <img src="/images/2026-12-02-em-m57-n200.png" alt="Six-panel photon-starved M57 Ring Nebula benchmark across 200 frames at peak pixel SNR 0.22: (a) Ground Truth M57; (b) single raw frame looks like pure static (r=0.03); (c) unaligned mean is a featureless blob (r=0.32); (d) star registration fails (12.6 px error, r=0.32); (e) pairwise FFT cross-correlation fails (18.0 px error, r=0.23); (f) Soft-EM reconstructs the Ring Nebula cleanly (3.77 px error, r=0.95)">
  <figcaption>Photon-starved 200-frame benchmark on M57 (peak single-frame pixel SNR = 0.22). Neither star registration (d) nor pairwise FFT cross-correlation (e) can survive pure static, whereas Soft-EM (f) iteratively builds a clean consensus template and recovers the ring with correlation \(r = 0.95\).</figcaption>
</figure>

Watching the EM iterations unfold shows *how* the consensus emerges: even on Iteration 1, soft shift-averaging pulls a hazy ring out of static (`r = 0.93`, posterior entropy `H = 6.2`), and by Iterations 3 to 6 the cleaner template sharpens the correlation peaks (`H` drops to `5.2`), snapping the ring and nearby field star into focus (`r = 0.97`):

<figure>
  <img src="/images/2026-12-02-em-m57-progression.png" alt="Five-panel progression of Soft-EM iterations on the 200-frame photon-starved M57 test: Iter 1 (r=0.93, H=6.2) shows a soft ring emerging, sharpening through Iter 3 (r=0.96, H=5.7) and Iter 6 (r=0.97, H=5.2) before stabilizing at Iter 12-20">
  <figcaption>Soft-EM convergence across iterations on the 200-frame M57 benchmark. As the consensus template sharpens, shift-posterior entropy \(H\) drops from 6.2 to 4.8 and the ring snaps out of pure noise.</figcaption>
</figure>

We saw the same behavior on **real** Canon EOS 1100D frames of M57 injected with `+1500 ADU` of extra skyglow noise: star registration collapsed to **`0/18` locked** (`19.4 px` error), while EM maintained **`16/18` locked** (`1.53 px` error):

<figure>
  <img src="/images/2026-12-02-em-m57-real-1500.png" alt="Three-panel real-sky M57 Ring Nebula stress test with +1500 ADU synthetic skyglow noise: left panel shows a single noisy frame with 0 stars detected; middle panel shows star registration failing (0/18 locked, 19.4 px error); right panel shows EM registration locking 16/18 frames with 1.53 px error">
  <figcaption>Real Canon EOS 1100D frames of M57 stressed with +1500 ADU of extra noise. Star registration detects 0 stars and fails completely (0/18 locked, 19.4 px error), while EM still locks 16/18 frames directly on the nebula itself (1.53 px error).</figcaption>
</figure>

---

## 4. Failure Modes: What Can Go Wrong With EM?

EM is powerful, but it is **not magic**. Running it on real data immediately exposes three real-world failure modes you have to guard against:

### 1. Multi-Modal Ghosting When Search Windows Are Too Tight

On our 90-frame M104 dataset, the first run used a default coarse shift cap of `±160 px` and `±0.6°` rotation. Remember that the final 30 frames (taken after the mid-session dark/bias pause) had drifted **`-266` to `-359 px`** and rotated **`-2.3°` to `-2.6°`**.

Because those 30 frames were physically blocked from reaching the true M104 peak, EM didn't just blur them away. Instead, **those 30 frames locked onto each other in a secondary mini-cluster**, creating an eerie, crisp **ghost Sombrero Galaxy** floating right above the real one!

<figure>
  <img src="/images/2026-12-02-em-m104-ghost.jpg" alt="Crop of the 90-frame M104 stack when the coarse EM search radius was capped at plus-or-minus 160 pixels: a crisp purple ghost image of the Sombrero Galaxy floats above the main galaxy because the final 30 drifted frames locked onto each other in a secondary cluster">
  <figcaption>Multi-modal EM ghosting: when the coarse search radius was capped at \(\pm 160\text{ px}\), the final 30 frames (drifted \(-266\) to \(-359\text{ px}\) after a mid-session break) couldn't reach the main galaxy and locked onto <em>each other</em> instead, forming a floating ghost galaxy above M104. Widening the search to \(\pm 512\text{ px}\) on the same \(1024\times 1024\) FFT canvas eliminated the ghost completely at zero extra FFT cost.</figcaption>
</figure>

Widening the coarse search to `±512 px` and `±2.0°` (which is free on the existing `1024×1024` FFT canvas!) collapsed the secondary cluster immediately and brought Kish $$N_{\text{eff}}$$ from `67.5 / 90` up to **`89.48 / 90`**.

### 2. "Einstein from Noise" (Self-Locking and Overfitting)

Cryo-EM researchers have a famous warning called **Einstein from noise**: if you correlate noisy frames against a noisy template without regularization, EM will happily align random high-frequency pixel spikes on top of each other and hallucinate crisp fake structure out of pure noise. Two practical safeguards prevent this:

- **Leave-one-out consensus ($$\hat{S}_{-k}$$):** Subtract frame $$k$$'s own contribution before correlating frame $$k$$ against the stack, so a frame can never correlate with its own shot noise.
- **Smooth/low-pass regularization:** Smooth the template when computing sub-pixel Jacobian gradients (and keep coarse alignment on binned/filtered data) so EM locks onto real macroscopic galaxy/nebula structure rather than pixel-scale static.

### 3. The Fundamental Sample-Complexity Wall

Even an ideal, regularized EM algorithm cannot break information theory. As proven in **Multi-Reference Alignment (MRA)** theory ([Appendix A2](#appendix-a2)), when per-frame SNR drops well below `1`, EM still faces a steep sample-complexity wall ($$N \propto 1/\text{SNR}^4$$ for known/symmetric shapes, and up to $$1/\text{SNR}^6$$ for completely arbitrary unknown shapes). EM pushes the detection cliff dramatically lower than star fitting or pairwise cross-correlation, and lets you align directly on extended targets, but a good star tracker still wins whenever you can bring Earth's rotation in externally.

---

## 5. When to Use EM vs. Star Registration (and Where EM Shines Everywhere)

So should you throw away star registration and run EM on every astrophotography session? **Definitely not!**

On **star-rich, high-SNR fields** like **M51 (the Whirlpool Galaxy, `4 × 300 s`, Custer Observatory)** below, or high-SNR M31 and M57 captures, EM and star-triangle registration agree to **`0.11–0.37 px`** and produce virtually identical SNR (`86.1` EM vs. `87.0` Winsorized star-reg on M51). In that regime, **star registration is still the clear winner**: it is ~`250×` faster and naturally handles arbitrary `360°` meridian flips without a rotation sweep.

<figure>
  <img src="/images/2026-12-02-em-m51-crop.jpg" alt="Real-sky stack of M51, the Whirlpool Galaxy (4 x 300s, ISO 1600, Canon EOS 1100D at Custer Observatory), showing crisp spiral arms, companion galaxy, and plenty of bright field stars">
  <figcaption>Real-sky M51 (4 × 300 s, Canon EOS 1100D, Custer Observatory). With plenty of crisp field stars, star-triangle registration and EM agree to sub-pixel accuracy and identical SNR (87.0 vs. 86.1), so star registration remains the practical winner here at ~250× the speed.</figcaption>
</figure>

The same agreement shows up on **M31 (the Andromeda Galaxy, 21 frames)**, where the two methods match to **`0.106 px`** with virtually identical SNR (`114.88` vs. `113.95`), and on bright nebulosity like **M42 (the Orion Nebula, `11 × 29 s + 2 × 59 s`, Custer Observatory)** where EM tracks the glowing Trapezium core cleanly across `100+ px` of drift:

<figure>
  <img src="/images/2026-12-02-em-m31-comparison.jpg?v=2" alt="Three-panel comparison of 21 real frames of M31 (Andromeda Galaxy): Star-Reg + Winsorized (SNR 114.88), Full-Image EM-Reg + EM (SNR 113.95), and the Residual EM minus Star (±8 ADU) showing 0.106 px agreement">
  <figcaption>Real-sky M31 (21 frames, Canon EOS 1100D): Star-Reg + Winsorized (114.88) vs. Full-Image EM (113.95) and their residual (±8 ADU). On bright star-rich targets, EM and star registration agree to 0.106 px.</figcaption>
</figure>

<figure>
  <img src="/images/2026-12-02-em-m42-crop.jpg?v=2" alt="Real-sky EM-aligned crop of M42 (the Orion Nebula) captured at Custer Observatory (11 x 29s + 2 x 59s, Canon EOS 1100D), showing the bright Trapezium stars and surrounding gas clouds">
  <figcaption>Real-sky M42 (Orion Nebula, 11 × 29 s + 2 × 59 s, Canon EOS 1100D, Custer Observatory), aligned cleanly with EM across over 100 px of drift.</figcaption>
</figure>

Putting both posts together gives a clean, practical decision tree:

1. **Star-rich fields with bright guide stars (M51, M31, wide-field broadband):** Use **star-based Gaussian / triangle registration**. Fast, rotation-invariant, and avoids the $$N_1 N_2$$ floor.
2. **Star-starved, long-focal-length, or photon-starved fields (M104, narrowband, heavy light pollution):** Use **Leave-One-Out Soft-EM alignment**. It pools the extended target itself across all frames and survives well past where star detectors report `0` stars.
3. **Every stack, once aligned (Temporal EM Stacking):** Even when star registration handles `(x, y)` alignment effortlessly, EM has one more trick up its sleeve: **temporal EM mixture stacking**. Modeling each aligned pixel across frames as a 2-component Gaussian mixture (inlier sky/signal with per-frame noise $$\sigma_k^2$$ plus a wide outlier component for satellites, airplanes, and cosmic rays) gives a principled, soft, noise-weighted replacement for hard Winsorized sigma clipping!

---

## Appendix: Derivations

<a id="appendix-a1"></a>
### A1. Why the E-Step Log-Likelihood Is Cross-Correlation

Suppose frame $$I_k$$ is a shifted copy of the true scene $$S$$ plus independent zero-mean Gaussian/skyglow noise of variance $$\sigma_k^2$$ per pixel: $$I_k(x) = S(x - \delta) + N_k(x)$$. Given a current consensus template $$\hat{S}_{-k}$$ (leaving out frame $$k$$), the Gaussian log-likelihood of candidate shift $$\delta$$ is proportional to the negative sum of squared residuals:

$$
\log P(I_k \mid \delta, \hat{S}_{-k}) = -\frac{1}{2\sigma_k^2} \sum_x \Big(I_k(x + \delta) - \hat{S}_{-k}(x)\Big)^2 + \text{const}
$$

Expanding the square:

$$
\sum_x \Big(I_k(x + \delta) - \hat{S}_{-k}(x)\Big)^2 = \underbrace{\sum_x I_k(x + \delta)^2}_{\text{independent of }\delta} + \underbrace{\sum_x \hat{S}_{-k}(x)^2}_{\text{independent of }\delta} - 2 \underbrace{\sum_x I_k(x + \delta)\,\hat{S}_{-k}(x)}_{C_k(\delta)\text{ (cross-correlation)}}
$$

Because the two squared-energy terms do not depend on the shift $$\delta$$ (away from frame edges), they fold into the normalization constant, leaving the posterior shift weight directly as the softmax of the cross-correlation:

$$
\log q_k(\delta) = \frac{1}{\sigma_k^2}\,C_k(\delta) + \text{const} \implies q_k(\delta) \propto \exp\!\left(\frac{C_k(\delta) - C_{\max}}{\sigma_k^2}\right)
$$

This is why shift-alignment EM is formally an **iterative, soft-weighted cross-correlation** against the running leave-one-out stack.

<a id="appendix-a2"></a>
### A2. Sample-Complexity Limits (Multi-Reference Alignment)

In the low-SNR regime ($$\text{SNR}_{\text{single}} \ll 1$$) with unknown per-frame shifts, recovering an unknown 2D signal from noisy shifted copies is known in statistics and cryo-EM as the **Multi-Reference Alignment (MRA)** problem (see [Perry et al., 2019](https://arxiv.org/abs/1707.01282); [Bandeira et al., 2017](https://arxiv.org/abs/1706.03981)):

- **Tracked (known shifts, 1st moment):** Simple linear averaging recovers the signal with $$N \propto 1/\text{SNR}_{\text{single}}^2$$ (`4×` frames per halving).
- **Untracked EM with known/symmetric prior (2nd moment):** Shift-invariant power-spectrum / autocorrelation information enters at second order, requiring $$N \propto 1/\text{SNR}_{\text{single}}^4$$ (`16×` frames per halving).
- **Untracked EM for an arbitrary unknown asymmetric shape (3rd moment / bispectrum):** Because the 2nd moment (power spectrum) discards Fourier phase, reconstructing an arbitrary unknown shape without phase priors requires 3rd-order [bispectrum](https://en.wikipedia.org/wiki/Bispectrum) statistics, scaling as $$N \propto 1/\text{SNR}_{\text{single}}^6$$ (`64×` frames per halving).
