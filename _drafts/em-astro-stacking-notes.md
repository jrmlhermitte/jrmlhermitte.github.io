---
layout: single
title: "Expectation-Maximization in Astrophotography: Cryo-EM Alignment vs. Temporal Outlier Stacking"
description: "Draft notes for a follow-up post exploring Expectation-Maximization (EM) for astrophotography: why shift-alignment EM is an iterative soft-weighted cross-correlation, its 1/SNR^4 to 1/SNR^6 limits, and where EM actually shines (temporal outlier & frame-quality weighting)."
classes: theme-observatory
---

# Draft Notes: Expectation-Maximization in Astrophotography

## Key Conceptual Point: Shift-Alignment EM *Is* Cross-Correlation
- **Important note to highlight:** At its core, shift-alignment EM counts as **cross-correlation**—specifically, an **iterative, soft-weighted cross-correlation**.
- In the E-step, the log-likelihood of shift $$d$$ for frame $$k$$ is literally the cross-correlation of frame $$I_k$$ against the current master template $$\hat{S}$$:
  $$
  \log w_k(d) = \frac{1}{\sigma^2}\sum_x I_k(x + d)\,\hat{S}(x) + \text{const}
  $$
- Because $$\hat{S}$$ itself is built from the noisy frames $$I_1, \dots, I_N$$, EM is still fundamentally built on quadratic ($$I_k \cdot I_j$$) and higher-order products of the data.
- **How it improves on naive pairwise cross-correlation ($$I_1 \cdot I_2$$):**
  1. **Cleaner template:** Correlates against the $$N$$-frame average $$\hat{S}$$ (suppressing the $$N_1 N_2$$ floor once $$\hat{S}$$ starts to emerge).
  2. **Soft weights instead of hard `argmax`:** Averages over all candidate shifts weighted by $$w_k(d) \propto \exp(\text{cross-corr}/\sigma^2)$$, allowing convergence even below the single-frame detection cliff ($$\text{SNR}_\star \lesssim 3$$) where hard peak-picking breaks down.

## Sample-Complexity Limits (Multi-Reference Alignment)
- **Tracked (known shifts, 1st moment):** $$N \propto 1/\text{SNR}_{\text{single}}^2$$ (`4×` per halving).
- **Untracked EM (known/symmetric shape, 2nd moment):** $$N \propto 1/\text{SNR}_{\text{single}}^4$$ (`16×` per halving).
- **Untracked EM (arbitrary unknown shape, 3rd moment / bispectrum):** $$N \propto 1/\text{SNR}_{\text{single}}^6$$ (`64×` per halving).

## Simulation Findings (Hazy Ring + Guide Star, 400 Frames, SNR★ = 2.0, Zero Read Noise)
- **Unregularized FFT-EM** immediately overfit high-frequency pixel noise ("Einstein from noise", ring corr `0.11`, half-map `r = 0.09`).
- **Regularized FFT-EM** (low-pass filtering the E-step template, like RELION in cryo-EM) pulled the hazy ring cleanly out of pure shot noise (gold-standard odd/even half-map `r = 0.78`) where hard Gaussian fitting missed `53%` of frames and smeared the ring (`corr = 0.43`).
- **Sharpness trade-off:** Soft shift averaging still visibly softened the guide star and ring walls compared to the tracked stack.

## Practical Amateur Astronomy Takeaway
- Unlike cryo-EM (where you cannot put a star tracker on a randomly tumbling molecule), amateur astronomers rarely need EM for spatial `(x, y)` shift alignment—only niche cases like millisecond speckle imaging or blind faint-asteroid hunting truly enter the $$\text{SNR} \ll 1$$ unknown-shift regime.
- **Where EM *does* shine in amateur astro:** **Temporal EM mixture stacking** (already-aligned frames, per-pixel 2-component inlier/outlier mixture + per-frame noise variance $$\sigma_k^2$$) as a principled, soft replacement for hard Winsorized sigma clipping!
