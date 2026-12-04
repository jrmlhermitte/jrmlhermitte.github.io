---
layout: single
title: "Expectation-Maximization for Astrophotography: Aligning Star-Starved Frames When Stars Disappear"
description: "When star-based alignment fails on sparse or noisy fields, Expectation-Maximization (EM) pools every pixel and faint star into a soft-weighted consensus. Real-sky results on M104, M57, M31, M51, and M42, plus how to run it yourself."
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
  <figcaption>90 real 30-second exposures (45 minutes total, Canon EOS 700D, ISO 800; raw frames courtesy of Nick Rahne) of M104, the Sombrero Galaxy, with over 350 px of unguided drift and 3.1° of field rotation. Star registration (c) fails completely with only 1 star detected (SNR = 11.5), whereas Expectation-Maximization (a, b) locks all 90/90 frames directly onto the galaxy itself (SNR = 264.0, a 23× gain) and reveals real atmospheric chromatic dispersion fixed in (a).</figcaption>
</figure>

Standard astrophotography stackers need bright stars to align your frames. On this 45-minute capture of **M104 (the Sombrero Galaxy)**, DeepSkyStacker found **`0` stars** and our own star detector found just **`1`**, smearing the galaxy almost as badly as an unaligned average (`(c)` vs. `(d)`).

**Expectation-Maximization (EM)**, borrowed from cryo-EM microscopy, rescued all **`90/90` frames** (`(a)`), boosting SNR by **23×** (`11.5 → 264.0`) and locking sharply enough to expose ~`9 px` of real atmospheric chromatic dispersion (`(b) → (a)`).

> NOTE: My ideas, astrophotography data, and analysis, aided by Gemini Neon (medium) for derivations, code, and plotting. Full C++ and Python implementation in [jrmlhermitte/astro_stacker](https://github.com/jrmlhermitte/astro_stacker) · [Download the 4-page technical paper (PDF)](/pdfs/2026-12-02-streaming-em-m104-paper.pdf).

---

## 1. Try It Yourself

The full C++ streaming stacker (with automatic NVMe caching so 90 full-resolution DSLR frames run in **`3.54 GB` RAM** instead of `>26 GB`) is open-source in [jrmlhermitte/astro_stacker](https://github.com/jrmlhermitte/astro_stacker):

```bash
git clone https://github.com/jrmlhermitte/astro_stacker.git
cd astro_stacker/cpp_stacker && cmake -B build && cmake --build build -j

# Align & stack star-starved frames with EM + synthetic flat-fielding
./build/astro_stacker --input /path/to/lights --darks /path/to/darks \
  --reg-mode em --stack-mode em --flat-mode full-iter --cache-dir auto \
  --output m104_em.fits
```

---

## 2. What Is Different?

In our [previous post](/2026/11/27/stacking-without-a-tracker.html), we saw that star-based Gaussian fitting is great when bright guide stars are in view, while raw pairwise cross-correlation pays a heavy quadratic [$$N_1 N_2$$ noise floor](/2026/11/27/stacking-without-a-tracker.html#method-2-direct-cross-correlation-and-its-quadratic-noise-tax).

EM bridges the gap by changing *what* you align against:

<figure>
  <img src="/images/2026-12-04-em-vs-stars-diagram.png" alt="Two-panel visual diagram comparing Standard Star Registration (finding and tracking a single bright star across drifted frames, which fails when bright stars disappear) against EM Alignment (pooling the entire galaxy, nebula, and all faint stars into an iterative soft-weighted consensus stack)">
  <figcaption>Left: standard star registration tracks bright point-like stars, which is fast and sharp until bright stars disappear. Right: EM pools every pixel (galaxy, nebula, and faint stars) into an iterative soft-weighted consensus stack, working even when star detectors report 0 stars.</figcaption>
</figure>

- **Standard Star Registration:** Detects bright stars in each frame, matches star triangles, and shifts frames to line up those star coordinates. Fast and razor-sharp on star-rich fields, but helpless when stars vanish.
- **EM Alignment:** Uses **every pixel in the frame** (the galaxy, nebula, and all faint stars together). It iteratively cross-correlates each frame against the *running average stack* (using fast 2D FFTs) and combines plausible shifts with **soft probability weights** instead of a brittle all-or-nothing `argmax`.

---

## 3. The Results: Real Sky & Extreme Stress Tests

### Full-Sensor M104 + Synthetic Flat-Fielding

Zooming out to the full `5208×3476` sensor on Nick Rahne's 90-frame M104 capture, blind synthetic flat-fielding flattened corner-to-center brightness from `0.858` to **`0.971`** (removing `13.0%` vignetting and dust motes):

<figure>
  <img src="/images/2026-12-02-em-m104-full.jpg" alt="Full-sensor 90-frame EM-aligned stack of M104 (the Sombrero Galaxy) with synthetic flat-fielding and dispersion fix, showing an evenly flattened background across the entire frame">
  <figcaption>Full-sensor 90-frame EM + synthetic flat-field stack of M104 (raw frames courtesy of Nick Rahne). Sky noise (MAD) drops from 4.14 (20f) to 2.00 (90f), matching the exact \(\sqrt{90/20} = 2.12\times\) Poisson limit.</figcaption>
</figure>

### Pulling the Ring Nebula (M57) Out of Pure Static

Push the noise all the way until a single frame looks like pure TV static (**peak pixel SNR = `0.22`** across 200 frames). Both star registration (`r = 0.32`) and pairwise FFT cross-correlation (`r = 0.23`) fail completely, while **Soft-EM pulls M57 cleanly out of the noise (`r = 0.95`)**:

<figure>
  <img src="/images/2026-12-02-em-m57-n200.png" alt="Six-panel photon-starved M57 Ring Nebula benchmark across 200 frames at peak pixel SNR 0.22: (a) Ground Truth M57; (b) single raw frame looks like pure static (r=0.03); (c) unaligned mean is a featureless blob (r=0.32); (d) star registration fails (12.6 px error, r=0.32); (e) pairwise FFT cross-correlation fails (18.0 px error, r=0.23); (f) Soft-EM reconstructs the Ring Nebula cleanly (3.77 px error, r=0.95)">
  <figcaption>200-frame photon-starved M57 benchmark (peak single-frame pixel SNR = 0.22). Star registration (d) and pairwise FFT (e) both collapse; Soft-EM (f) recovers the ring out of pure static (\(r = 0.95\)).</figcaption>
</figure>

The same holds on **real** Canon EOS 1100D frames of M57 stressed with `+1500 ADU` of extra noise (`0/18` locked for star registration vs. **`16/18` locked at `1.53 px`** for EM):

<figure>
  <img src="/images/2026-12-02-em-m57-real-1500.png" alt="Three-panel real-sky M57 Ring Nebula stress test with +1500 ADU synthetic skyglow noise: left panel shows a single noisy frame with 0 stars detected; middle panel shows star registration failing (0/18 locked, 19.4 px error); right panel shows EM registration locking 16/18 frames with 1.53 px error">
  <figcaption>Real Canon EOS 1100D frames of M57 with +1500 ADU added noise: star registration fails (0/18 locked, 19.4 px error), while EM locks 16/18 frames directly on the nebula (1.53 px error).</figcaption>
</figure>

### When EM Goes Wrong: The Floating Ghost Galaxy

EM is not magic. When our first M104 run capped the coarse shift search at `±160 px`, the final 30 frames (which had drifted `-266` to `-359 px` after a mid-session break) couldn't reach the main galaxy. Instead of blurring out, **those 30 frames locked onto each other**, forming a floating ghost galaxy above M104! Widening the search to `±512 px` on the same `1024×1024` FFT canvas killed the ghost completely at zero extra FFT cost:

<figure>
  <img src="/images/2026-12-02-em-m104-ghost.jpg" alt="Crop of the 90-frame M104 stack when the coarse EM search radius was capped at plus-or-minus 160 pixels: a crisp purple ghost image of the Sombrero Galaxy floats above the main galaxy because the final 30 drifted frames locked onto each other in a secondary cluster">
  <figcaption>Multi-modal EM ghosting under a clamped \(\pm 160\text{ px}\) search cap: the final 30 drifted frames locked onto each other in a secondary local maximum, creating a ghost galaxy above M104.</figcaption>
</figure>

### Sanity Check on Star-Rich Fields (M31, M51, & M42)

When plenty of bright stars *are* in view, EM and star registration agree to **`0.11 px`** and virtually identical SNR (`114.88` vs. `113.95` on M31; `87.0` vs. `86.1` on M51), so **star registration still wins on bright starfields** because it is ~`250×` faster and handles arbitrary `360°` flips:

<figure>
  <img src="/images/2026-12-02-em-m31-comparison.jpg?v=2" alt="Three-panel comparison of 21 real frames of M31 (Andromeda Galaxy): Star-Reg + Winsorized (SNR 114.88), Full-Image EM-Reg + EM (SNR 113.95), and the Residual EM minus Star (±8 ADU) showing 0.106 px agreement">
  <figcaption>Real-sky M31 (21 frames, Canon EOS 1100D): Star-Reg (114.88) vs. Full-Image EM (113.95) and their residual (±8 ADU), agreeing to 0.106 px.</figcaption>
</figure>

<figure>
  <img src="/images/2026-12-02-em-m51-crop.jpg" alt="Real-sky stack of M51, the Whirlpool Galaxy (4 x 300s, ISO 1600, Canon EOS 1100D at Custer Observatory), showing crisp spiral arms, companion galaxy, and plenty of bright field stars">
  <figcaption>Real-sky M51 (4 × 300 s, Canon EOS 1100D, Custer Observatory): star registration and EM produce identical SNR (87.0 vs. 86.1).</figcaption>
</figure>

<figure>
  <img src="/images/2026-12-02-em-m42-crop.jpg?v=2" alt="Real-sky EM-aligned crop of M42 (the Orion Nebula) captured at Custer Observatory (11 x 29s + 2 x 59s, Canon EOS 1100D), showing the bright Trapezium stars and surrounding gas clouds">
  <figcaption>Real-sky M42 (Orion Nebula, 11 × 29 s + 2 × 59 s, Canon EOS 1100D, Custer Observatory), aligned cleanly with EM across over 100 px of drift.</figcaption>
</figure>

---

## 4. Under the Hood (For the Curious)

If you want to see *why* EM iterates and how the math connects back to cross-correlation, here is the short version (full details in [`em_registration.cpp`](https://github.com/jrmlhermitte/astro_stacker/blob/main/cpp_stacker/src/em_registration.cpp) and the [PDF](/pdfs/2026-12-02-streaming-em-m104-paper.pdf)):

**Step 1 (E-step: recalculate shift weights $$q_k(\delta)$$):** Holding the current consensus template $$\hat{S}^{(t)}$$ fixed, cross-correlate frame $$I_k$$ via 2D [FFT](https://en.wikipedia.org/wiki/Fast_Fourier_transform) against the **leave-one-out** stack $$\hat{S}^{(t)}_{-k}$$ (excluding frame $$k$$ so it never locks onto its own shot noise, avoiding "Einstein from noise"). Under Gaussian skyglow variance $$\sigma_k^2$$, the log-likelihood of shift $$\delta$$ is directly proportional to the cross-correlation $$C_k(\delta) = \sum_x I_k(x + \delta)\,\hat{S}^{(t)}_{-k}(x)$$, giving soft weights:

$$
q_k^{(t)}(\delta) \propto \exp\!\left(\frac{C_k(\delta) - C_{\max}}{\sigma_k^2}\right)
$$

**Step 2 (M-step: recalculate a cleaner template $$\hat{S}^{(t+1)}$$):** Holding $$q_k^{(t)}(\delta)$$ fixed, shift and average all frames weighted by $$q_k^{(t)}(\delta)$$ to cancel out skyglow noise and produce a sharper template $$\hat{S}^{(t+1)}$$.

**Why iterate?** Because $$\hat{S}^{(1)}$$ is now much cleaner than the noisy starting guess $$\hat{S}^{(0)}$$, re-running the E-step gives **sharper shift weights** $$q_k^{(1)}(\delta)$$, which yields an even sharper $$\hat{S}^{(2)}$$. Mathematically, each pass climbs a guaranteed lower-bound hill ([ELBO](https://en.wikipedia.org/wiki/Expectation%E2%80%93maximization_algorithm#Proof_of_correctness)) toward a *local* likelihood peak (like walking toward a dim beacon in thick fog: each step closer makes the beacon clearer, though a cramped search window can trap frames in a local "ghost" peak).

- **Fundamental limit:** Even optimal EM still hits the Multi-Reference Alignment sample-complexity wall at very low SNR ($$N \propto 1/\text{SNR}^4$$ for symmetric/known shapes, up to $$1/\text{SNR}^6$$ for arbitrary unknown shapes; [Perry et al., 2019](https://arxiv.org/abs/1707.01282)).
- **Practical rule of thumb:** Use **star registration** on bright starfields (`250×` faster), **EM alignment** when stars disappear (M104, narrowband, photon-starved data), and **temporal EM mixture stacking** once aligned as a soft, noise-weighted upgrade to Winsorized sigma clipping.
