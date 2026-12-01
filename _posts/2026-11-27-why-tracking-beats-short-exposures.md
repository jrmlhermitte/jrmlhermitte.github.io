---
layout: single
title: "Why Tracking Beats Short Exposures: Alignment Noise, Gaussian Cliffs, and the Limits of Stacking"
description: "Averaging stationary frames is easy; aligning drifting frames is not. Using a unified hazy-ring-plus-guide-star simulation, we compare cross-correlation and Gaussian star fitting, show where alignment breaks down exponentially, and explain why tracking wins."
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

**TL;DR:** Short of good tracking, your best bet for sharp astrophotography is star-based alignment, which relies on having bright guide stars in view. Once those guide stars get dim (or disappear altogether), aligning drifting frames from noisy pixels gets dramatically harder, whereas tracking uses Earth's known rotation to keep stacking simple and linear.

> *Note: The core ideas, intuition, and structure of this post are my own, developed with Gemini 4 Neon (Medium) as an assistant for drafting, deriving and validating the equations, generating the plots, and building the interactive simulator. I couldn't have put this together nearly as quickly without it.*

---

## Our Model Scene: A Hazy Ring + One Guide Star

Throughout this post (in every plot and in the interactive simulator below), we'll use the exact same test scene: a **faint, hazy ring nebula** ($$S_{\text{DSO}}$$, like the Ring Nebula M57) with **one bright guide star** ($$S_\star$$) nearby, sitting on top of Poisson skyglow background ($$B$$).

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

Let $$\bar{I}(x) = S(x) + B$$ be the expected (average) single-frame photon count at pixel $$x$$ (target light plus skyglow). Under Poisson photon statistics[^1], summing $$N$$ stationary frames grows the target signal as $$N\,S(x)$$ while the shot noise only grows as $$\sqrt{N\,\bar{I}(x)}$$ (equivalently, averaging $$N$$ frames keeps the signal at $$S(x)$$ and shrinks the noise to $$\sqrt{\bar{I}(x)/N}$$; see [Appendix A1](#appendix-a1)). Either way, your **Signal-to-Noise Ratio (SNR)** improves cleanly as:

$$
\text{SNR}_{\text{final}}(x) = \sqrt{N}\,\text{SNR}_{\text{single}}(x), \qquad \text{where } \text{SNR}_{\text{single}}(x) = \frac{S(x)}{\sqrt{\bar{I}(x)}}
$$

In other words, halving your single-frame SNR takes `4×` as many tracked frames ($$N_{\text{tracked}} \propto 1/\text{SNR}_{\text{single}}^2$$). Short of upgrading your instrumentation (bigger aperture, lower-noise sensor, or darker skies), **this $$\sqrt{N}$$ scaling is the fundamental best you can ever achieve**: noise only enters linearly, and any mechanical mount error is completely decoupled from the photon noise of your target.

---

## 2. Shifting Without Tracking Is Not Easy

Without a tracker, Earth's rotation drags the sky across your sensor. Expose too long and the ring trails into a smear; expose short to freeze the drift and you have to **estimate the shift of every single frame from noisy pixels** before you can average them.

Broadly, there are two ways to estimate that shift:

1. **Gaussian Fitting on a Guide Star (simpler, best for sharp peaks):** Fit a clean mathematical Gaussian to the bright guide star in each frame and use its center to align the faint hazy ring.
2. **Direct Cross-Correlation (best for amorphous / extended images or full fields):** Slide two frames over each other and multiply them pixel-by-pixel to find the maximum overlap. This is great when there are no point-like stars, such as **planetary, lunar, or solar imaging**, or when you want to leverage an entire field of stars at once.

### Method 1: Gaussian Fitting on a Guide Star

Fitting a clean mathematical Gaussian $$G(x - \mu)$$ to a bright guide star in each frame is the simplest way to align starfields. Because $$G$$ is **noiseless**[^2], matching your noisy frame against $$G$$ gives $$(S_\star + N)\,G = S_\star G + N G$$, so noise only enters linearly.

First, two quick definitions:

- **Point Spread Function (PSF):** Even a pinprick star gets blurred by your optics and Earth's atmosphere into a small fuzzy dot called the PSF. We denote its Gaussian width (standard deviation) by $$\sigma_{\text{PSF}}$$.
- **Estimated star center ($$\hat{\mu}$$):** When you fit a Gaussian to a noisy frame, the fitted center $$\hat{\mu}$$ (the hat denotes an *estimate* from noisy data) won't land on the exact true center $$\mu$$; its typical random error is the standard deviation $$\sigma_{\hat{\mu}}$$.

In the skyglow-dominated regime (even with zero read noise), the best-case center uncertainty $$\sigma_{\hat{\mu}}$$ of a Gaussian fit simplifies to a remarkably clean rule (derived mechanically in [Appendix A2](#appendix-a2)):

$$
\sigma_{\hat{\mu}} \ge \frac{\sqrt{2}\,\sigma_{\text{PSF}}}{\text{SNR}_\star}
$$

**Why lower SNR and wider stars hurt position accuracy:** Picture your star's brightness curve wrapped in a vertical $$\pm 1\sigma_{\text{noise}}$$ uncertainty band. At the very peak, the curve is flat (zero slope), so all the information about the star's left-right position comes from its **sloping flanks**. When the star is sharp (small $$\sigma_{\text{PSF}}$$) and the noise band is thin (high $$\text{SNR}_\star$$), even a tiny sideways nudge pokes straight out of the noise band. When the star is wider (shallower flanks) or noisier (a thicker noise band), you can slide the curve much farther left and right while still hiding inside the noise. That horizontal "wiggle room" is literally $$\sigma_{\hat{\mu}} \propto \sigma_{\text{PSF}} / \text{SNR}_\star$$.

<figure>
  <img src="/images/2026-11-29-tracking-a2-intuition.png" alt="Two-panel geometric intuition for sigma_mu proportional to sigma_PSF over SNR: left panel shows a crisp star (sigma 1.6 px) with a thin noise band where even a +0.35 px nudge pokes out of the noise; right panel shows a wider star (sigma 3.0 px) with a thick noise band where a +1.35 px nudge still hides completely inside the noise band">
  <figcaption>Geometric intuition for why center uncertainty scales as \(\sigma_{\text{PSF}} / \text{SNR}_\star\): a crisp, high-SNR star has steep flanks and a thin noise band (left, tiny horizontal wiggle room), whereas a wider or noisier star lets the fitted curve slide much farther sideways inside the noise band (right).</figcaption>
</figure>

When your guide star is bright (say $$\text{SNR}_\star = 50$$ in a single frame), $$\sigma_{\hat{\mu}} \approx 0.03\,\sigma_{\text{PSF}}$$, which is sub-pixel magic! That's why wide-field broadband stacking with bright stars works so well: you're effectively **borrowing position from a bright star so your main camera doubles as its own autoguider.**

#### Low Signal Reduces Star Lock-On Probability

Accounting for whether the fitter actually locks onto the true star rather than a random skyglow clump in your search window, the **effective pairwise alignment SNR** of Gaussian fitting is ([Appendix A4](#appendix-a4) & [A6](#appendix-a6)):

$$
\text{SNR}_{\text{Gauss, eff}} = p(\text{SNR}_\star)\,\frac{\text{SNR}_\star}{\sqrt{2}}
$$

where $$p(s)$$ is the **lock-on factor** (the probability, above blind guessing, that the true peak beats the tallest random skyglow bump in your search window; exact formula in [Appendix A6](#appendix-a6)):

- **High SNR ($$\text{SNR}_\star \gtrsim 5$$):** $$p \approx 1$$, so alignment quality climbs **linearly** with the guide star's brightness ($$\propto \text{SNR}_\star$$).
- **Low SNR ($$\text{SNR}_\star \lesssim 4$$):** Random skyglow spikes start beating the dim star, so $$p(\text{SNR}_\star)$$ plunges and the effective alignment SNR **drops sharply to zero**.

<figure>
  <img src="/images/2026-12-01-tracking-gauss-snr.png" alt="Linear plot of Gaussian-fit effective pairwise alignment SNR versus single-frame guide star SNR: climbs linearly along SNR_star/sqrt(2) above SNR_star around 5, then drops sharply to zero below SNR_star around 4 in the shaded detection cliff zone">
  <figcaption>Gaussian-fit effective pairwise alignment SNR on a linear scale (search box of \(M = 100\) patches). Above \(\text{SNR}_\star \approx 5\), it climbs linearly along \(\text{SNR}_\star / \sqrt{2}\); below \(\sim 4\), it hits the detection cliff and drops sharply to zero.</figcaption>
</figure>

### Method 2: Direct Cross-Correlation (and Its Quadratic Noise Tax)

What if you don't have a single known Gaussian shape to fit, or you want to align two entire frames directly against each other?

Why can't you align two frames with a simple linear sum? Imagine a star of brightness `100` in Frame 1 and `100` in Frame 2:

- **Aligned (overlap):** 1 pixel of brightness `200`.
- **Misaligned (miss):** 2 pixels of brightness `100` each.

Linear addition gives `200` in both cases, so it is blind to overlap. To reward overlap, you must go at least **second-order (quadratic)**, e.g., squaring the stack: $$200^2 = 40{,}000$$ vs. $$100^2 + 100^2 = 20{,}000$$. That extra `+20,000` comes from the cross-correlation term $$2\,I_1 I_2$$ in $$(I_1 + I_2)^2 = I_1^2 + I_2^2 + 2\,I_1 I_2$$ (see [Appendix A3](#appendix-a3)).

Unlike Gaussian fitting (which multiplies your frame by a noiseless template $$G$$), multiplying two noisy frames together creates a **noise-times-noise floor**:

$$
I_1 \cdot I_2 = (S + N_1)(S + N_2) = S^2 + S(N_1 + N_2) + \mathbf{N_1 N_2}
$$

<figure>
  <img src="/images/2026-11-27-tracking-linear-vs-quadratic.png" alt="Two-panel plot: left panel compares Linear Sum (200 vs 200 tie) against Squared Sum (40,000 aligned vs 20,000 misaligned, highlighting the extra 2*I1*I2 overlap term); right panel shows the second-order sharpness curve locks onto the true +12 px shift at high SNR, but breaks down into false peaks driven by N1*N2 noise bumps at low SNR">
  <figcaption>Left: linear addition ties (200 vs. 200) whether two stars overlap or miss; squaring breaks the tie through the \(2\,I_1 I_2\) cross-term. Right: at high SNR (cyan), cross-correlation cleanly finds the +12 px shift; in a noisy short frame (red), the quadratic \(N_1 N_2\) floor creates false peaks.</figcaption>
</figure>

Summing that $$N_1 N_2$$ floor over a region of interest (ROI) of $$P$$ pixels adds a $$+P / \text{SNR}_\star^2$$ penalty to the denominator, giving the **effective pairwise alignment SNR** of raw cross-correlation ([Appendix A4](#appendix-a4) & [A6](#appendix-a6)):

$$
\text{SNR}_{\text{xcorr, eff}} = p(\text{SNR}_{\text{xcorr}})\,\underbrace{\frac{\text{SNR}_\star}{\sqrt{2 + \dfrac{P}{\text{SNR}_\star^2}}}}_{\text{SNR}_{\text{xcorr}}}
$$

Physically, the dimensionless term $$P / \text{SNR}_\star^2$$ measures how many independent noisy pixels ($$P$$) are competing against your star's squared signal-to-noise ($$\text{SNR}_\star^2$$) over the ROI. Double the ROI with **no extra stars** inside, and $$P$$ doubles with no extra signal, so cross-correlation SNR drops (scaling as $$1/\sqrt{P}$$ in the $$N_1 N_2$$-dominated regime). Double the ROI across a **uniform starfield** that captures twice as many stars, however, and the added star signal keeps pixels-per-star constant while boosting the overall SNR by $$\sqrt{2}$$ (as we'll see in Section 3).

- **High SNR ($$\text{SNR}_\star^2 \gg P$$):** The $$P / \text{SNR}_\star^2$$ penalty becomes small, so cross-correlation approaches the same **linear** $$\text{SNR}_\star / \sqrt{2}$$ scaling.
- **Mid to low SNR ($$P / \text{SNR}_\star^2 \gg 2$$):** Empty sky pixels' $$N_1 N_2$$ noise drags the curve down **quadratically** ($$\propto \text{SNR}_\star^2 / \sqrt{P}$$), causing it to lose lock and **drop to zero much earlier** than Gaussian fitting. The wider the ROI (larger $$P$$), the earlier it collapses.

<figure>
  <img src="/images/2026-12-01-tracking-xcorr-snr.png" alt="Linear plot of raw cross-correlation effective pairwise alignment SNR for two ROI sizes: compact 15x15 ROI (P=225) in amber and wider 40x40 ROI (P=1600) in violet, showing quadratic N1*N2 drag below the dashed linear asymptote and early drops to zero around SNR_star 7-9 and 12-15">
  <figcaption>Raw cross-correlation effective pairwise alignment SNR on a linear scale for one guide star (\(M = 100\) search patches). At high SNR (\(\text{SNR}_\star^2 \gg P\)), both curves approach linear scaling; at lower SNR, expanding the ROI for a single star strictly hurts SNR because the extra empty sky pixels add \(N_1 N_2\) noise with zero extra signal, driving the curve to zero much earlier.</figcaption>
</figure>

---

## 3. Comparing the Two: Crossover and the Low-SNR Cliff

### Single Star vs. Multiple Stars: When Is There a Crossover?

Now put the two methods side by side. For a **single guide star**, there is **no crossover**: Gaussian fitting correlates against the *exact, noiseless* shape ($$I_1 \cdot G$$), whereas raw cross-correlation multiplies by a *noisy* copy of that same shape ($$I_1 \cdot (G + N_2)$$) plus $$P$$ empty sky pixels. Cross-correlation can catch up at high SNR, but it can never pass Gaussian fitting.

Where raw cross-correlation genuinely beats even **multi-star Gaussian fitting** is in a **dense field of faint stars** (or rich extended texture like the Moon or planets). Let $$\alpha$$ be the dimensionless structure factor equal to the ROI's total squared-signal energy divided by one guide star's energy (for $$\alpha$$ identical stars; see [Appendix A5](#appendix-a5)). Putting **multi-star Gaussian fitting** and **full-ROI cross-correlation** side by side reveals the crucial difference in *where the lock-on factor $$p(\cdot)$$ sits*:

$$
\text{SNR}_{\text{multi-Gauss, eff}} = p(\mathbf{\text{SNR}_\star})\,\frac{\sqrt{\alpha}\,\text{SNR}_\star}{\sqrt{2}}
$$

vs.

$$
\text{SNR}_{\text{xcorr, eff}} = p(\mathbf{\text{SNR}_{\text{xcorr}}})\,\underbrace{\frac{\sqrt{\alpha}\,\text{SNR}_\star}{\sqrt{2 + \dfrac{P}{\alpha\,\text{SNR}_\star^2}}}}_{\text{SNR}_{\text{xcorr}}}
$$

Look at the argument inside $$p(\cdot)$$ for each method when $$\alpha = 500$$ faint stars sit inside a `100×100` ROI ($$P = 10{,}000$$):

- **Below the crossover ($$\text{SNR}_\star \lesssim 3.8$$):** To fit 500 Gaussians one by one, you first have to *find* each star. When every star sits below the single-star detection cliff (say $$\text{SNR}_\star = 1.5$$), individual fits just lock onto random skyglow clumps ($$p(\text{SNR}_\star) \to 0$$), so averaging 500 garbage shifts collapses. **Cross-correlation pools all 500 stars coherently *before* picking the peak**, so its combined $$\text{SNR}_{\text{xcorr}} \approx 10$$ stays well above the cliff ($$p \approx 1$$) and **cross-correlation wins decisively even when no individual star is visible.**
- **Above the crossover ($$\text{SNR}_\star \gtrsim 3.8$$):** Once individual stars emerge clearly above skyglow, multi-star Gaussian fitting locks onto them reliably, avoids the $$N_1 N_2$$ noise floor, and **crosses back above cross-correlation.**

<figure>
  <img src="/images/2026-11-30-tracking-alpha-crossover.png" alt="Two-panel apples-to-apples linear comparison of Gaussian fitting versus raw cross-correlation: left panel for alpha=1 single guide star shows no crossover; right panel for alpha=500 faint stars in a 100x100 ROI shows full-ROI cross-correlation beating multi-star Gaussian fitting below SNR_star around 3.8 by pooling all 500 faint stars before peak detection, then multi-star Gaussian fitting crossing above once individual stars become visible">
  <figcaption>Apples-to-apples comparison of Gaussian fitting vs. raw cross-correlation. Left (\(\alpha = 1\)): no crossover, since a noisy copy of one star cannot beat a clean template. Right (\(\alpha = 500\) stars in a 100×100 ROI): a true crossover at \(\text{SNR}_\star \approx 3.8\). Below the crossover, individual stars vanish into skyglow while cross-correlation pools all 500 stars coherently before picking the peak; above it, multi-star Gaussian fitting avoids the \(N_1 N_2\) floor and pulls ahead.</figcaption>
</figure>

### Low Guide-Star Intensity: Breaking the $$1/\text{SNR}^2$$ Law

What does that cliff in $$p(\text{SNR}_\star)$$ actually *feel* like in total imaging time?

When the guide star is bright enough that the fitter locks on every frame, untracked stacking follows the same clean inverse-square rule as a tracked mount: halving the brightness means you need `4×` more frames ($$N_{\text{tracked}} \propto 1/\text{SNR}_\star^2$$).

Now dial down the guide star's single-frame brightness (by shooting at a long focal length, adding a narrowband filter, or shortening $$\Delta t$$ to freeze trailing). Once $$\text{SNR}_\star$$ drops below **~3 to 5**, random clumps of Poisson skyglow elsewhere in your search window regularly look *more* like a Gaussian star than your faint guide star does. **The fitter jumps off the star and locks onto shot noise.**

Picture what happens when your fitter only locks onto the true guide star on `10%` of frames and lands on random skyglow on the other `90%`:

- Only `10%` of your frames actually stack the faint hazy ring on top of itself; the other `90%` smear it randomly into the background.
- Yet *all* `100%` of your frames still dump skyglow noise into the final stack.
- Because the aligned signal dropped `10×` while the background noise stayed just as loud, catching back up to a tracked mount doesn't take `10×` more frames. It takes **`100×` more frames**:

$$
N_{\text{needed}} = \frac{1}{p^2}\,N_{\text{tracked}} \propto \frac{1}{p^2\,\text{SNR}_\star^2}
$$

That single $$1/p^2$$ factor is why the clean $$1/\text{SNR}_\star^2$$ scaling breaks down as $$\text{SNR}_\star \to 0$$ (derived in [Appendix A6](#appendix-a6)):

- **Above the cliff ($$\text{SNR}_\star \gtrsim 5$$):** Every frame locks on ($$p \approx 1$$), so you stay on the tracked $$1/\text{SNR}_\star^2$$ line (`4×` more frames per halving).
- **Across the cliff ($$\text{SNR}_\star \sim 4 \to 1$$):** The lock-on rate $$p$$ plunges sharply, and $$1/p^2$$ shoots up by `~100×` to `1,000×`.
- **Near zero ($$\text{SNR}_\star \ll 1$$):** Because $$p$$ drops linearly with brightness ($$p \propto \text{SNR}_\star$$), halving overall brightness now costs `4×` from dimmer signal *plus* another `4×` from rarer lucky lock-ons, locking you onto a **fourth-power law** ($$N_{\text{needed}} \propto 1/\text{SNR}_\star^4$$, or **`16×` more frames per halving**).

<figure>
  <img src="/images/2026-11-28-tracking-gaussian-breakdown.png" alt="Two-panel linear Monte Carlo simulation of 2D Gaussian fitting on a single guide star in pure Poisson skyglow with zero read noise: left panel shows RMS alignment error hugging the ideal sqrt(2)*sigma/SNR curve above SNR 5 then rising to the ~6.5 px random-guess ceiling of the plus-or-minus 8 px search box; right panel shows required frame multiplier 1/p^2 sitting flat at 1x above SNR 4 then shooting up like a vertical wall below SNR 3">
  <figcaption>Monte Carlo simulation of 2D Gaussian fitting on a <strong>single guide star</strong> (\(\sigma_{\text{PSF}} = 1.5\text{ px}\)) in pure Poisson skyglow (zero read noise, 600 trials per point inside a \(\pm 8\text{ px}\) search box), plotted on linear axes. Left: above \(\text{SNR}_\star \approx 5\), the fitter hugs the ideal \(\sqrt{2}\,\sigma_{\text{PSF}} / \text{SNR}_\star\) bound; below ~4 it jumps onto random skyglow clumps and saturates at the finite search-box random-guess ceiling (\(R\sqrt{2/3} \approx 6.5\text{ px}\)). Right: on a linear scale, the extra-frame penalty \(1/p^2\) sits flat at \(1\times\) above ~4 and shoots up like a vertical wall below ~3 toward \(\infty\).</figcaption>
</figure>

Zooming out over a wider SNR range shows the full transition between the two asymptotes: above $$\text{SNR}_\star \approx 5$$, untracked fitting hugs the cyan $$1/S^2$$ tracked line; across the cliff ($$\sim 4 \to 1.2$$), it peels sharply upward by `~100×` to `1,000×`; and near zero, it settles cleanly onto the amber $$1/S^4$$ (`16×` per halving) asymptote.

<figure>
  <img src="/images/2026-12-01-tracking-scurve-cliff.png" alt="Two-panel linear exact transition across the detection cliff for a search box of M=100 patches: left panel shows the classic S-curve of lock-on probability dropping from 100 percent plateau across the cliff to a gentle linear slope near zero; right panel shows total frames needed for target SNR 10 staying tiny for tracked stacking while untracked Gaussian fitting peels sharply upward like a wall below SNR 3">
  <figcaption>Exact transition across the detection cliff for a search box of \(M = 100\) patches, plotted on linear axes. Left: lock-on rate \(p\) follows a classic S-curve from a 100% plateau down to a gentle linear slope near zero. Right: while tracked stacking stays tiny (~44 frames at \(\text{SNR}_\star = 1.5\)), untracked Gaussian fitting peels sharply off the tracked curve below ~4 and shoots up toward the \(1/S^4\) (16× per halving) asymptote.</figcaption>
</figure>

---

## 4. Try It Yourself: Hazy Ring + Guide Star Simulator

Drag the sliders below to test our unified **Hazy Ring + Guide Stars** scene live in your browser (pure Poisson photons + skyglow, assuming **zero read noise**, with zero shortcuts). Switch between **Gaussian Fit** and **Cross-Correlation**, dial down **Guide Star Intensity** (or increase $$N$$) to watch the hazy ring's walls wash out, and then slide **Number of Stars** up toward `20` to see how pooling many faint stars helps cross-correlation recover lock!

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
#astro-tracking-sim .sim-single {
  display: grid;
  grid-template-columns: minmax(220px, 290px) minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}
@media (max-width: 700px) {
  #astro-tracking-sim .sim-single {
    grid-template-columns: 1fr;
  }
}
#astro-tracking-sim .sim-panel {
  background: #070c18;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 9px;
  padding: 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
#astro-tracking-sim .sim-panel h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: #fbbf24;
}
#astro-tracking-sim .sim-panel canvas {
  width: 100%;
  height: auto;
  border-radius: 5px;
  display: block;
}
#astro-tracking-sim .sim-metrics {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.82rem;
  font-family: "IBM Plex Mono", monospace;
  color: #dce6f4;
  background: rgba(12, 20, 38, 0.88);
  border-radius: 6px;
  padding: 0.55rem 0.7rem;
}
#astro-tracking-sim .sim-metrics > div {
  display: flex;
  justify-content: space-between;
  gap: 0.6rem;
}
#astro-tracking-sim .sim-metrics span {
  color: #93a6c2;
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
      <label for="sim-stars">Number of Stars <strong id="sim-stars-val">1 star</strong></label>
      <input id="sim-stars" type="range" min="1" max="20" step="1" value="1">
    </div>
  </div>
  <div class="sim-toolbar">
    <span>Same 60s total integration, zero read noise. Dotted cyan curve = Tracked reference ring cut.</span>
    <div class="sim-actions">
      <select id="sim-method" aria-label="Alignment method">
        <option value="gaussian" selected>Method: Gaussian Fit (Per-Star)</option>
        <option value="xcorr">Method: Raw Cross-Correlation (Full ROI)</option>
      </select>
      <button id="sim-reroll" type="button">↻ Re-roll Noise</button>
    </div>
  </div>
  <div class="sim-single">
    <div class="sim-panel">
      <h4 id="sim-short-title">Untracked Aligned Stack (40 × 1.5s, Gaussian Fit)</h4>
      <canvas id="sim-c2d-short" width="305" height="305"></canvas>
    </div>
    <div class="sim-panel">
      <h4 style="color:#bae6fd;">1D Slice Through Hazy Ring &amp; Metrics</h4>
      <canvas id="sim-c1d-short" width="320" height="145"></canvas>
      <div id="sim-m-short" class="sim-metrics"></div>
    </div>
  </div>
</div>
<script src="/js/tracking-sim.js?v=2"></script>

> **Subtle detail to watch for:** If you drag **Guide Star Intensity** all the way down and **Short Exposures (N)** up to `120`, the hazy ring completely vanishes, yet you still see a bright dot at the guide-star spot! That dot is mostly a **fake star from peak-selection bias**: when the real star is buried in skyglow, the fitter picks the tallest random positive noise spike in the search box on every frame, and shifting them onto the same pixel piles `N` positive noise spikes on top of each other. Watch the **hazy ring** (which is outside the search box) to see whether alignment actually succeeded.

---

## 5. Why Tracking Still Wins

Look at the full progression as a ladder of **external information**:

1. **Cross-correlation ($$I_1 \cdot I_2$$):** Great for bright, amorphous extended targets (planets, Moon); pays the $$N_1 N_2$$ noise floor on faint starfields.
2. **Gaussian fit on a guide star ($$I \cdot G$$):** Kills $$N_1 N_2$$ and feels like sub-pixel magic when single-frame $$\text{SNR}_\star \gtrsim 5$$, then hits an exponential cliff (and $$1/S^4$$ scaling, or `16×` more frames per halving) below ~`3-5`.
3. **Star tracker (+ autoguider):** Brings in **Earth's rotation externally**. Even polar alignment under heavy light pollution stays easy because you only do it *once* at the start of the night on bright stars with multi-second exposures. Pair a mount with a dedicated *unfiltered* guide camera, and your main camera is completely freed to take long, deep exposures of faint narrowband targets, staying in the clean $$1/\text{SNR}_{\text{single}}^2$$ (`4×` per halving) linear world.

### Recap Summary: How the Regimes Compare

The first three rows below assume your guide star is still **fairly bright** in each single frame ($$\text{SNR}_\star \gtrsim 5$$, which is usually true in wide-field broadband shots). The final row shows what happens once the guide star gets too dim to lock onto reliably.

| Method / Regime | Frames per Halving of $$\text{SNR}_{\text{single}}$$ | Position Error $$\sigma_{\text{align}}$$ per Halving of $$\text{SNR}_\star$$ | Effect on Star & Ring Sharpness |
| :--- | :---: | :---: | :--- |
| **Tracked** (known shifts) | **4×** ($$1/\text{SNR}_{\text{single}}^2$$) | **Unchanged** (mount-limited) | Stays crisp; decoupled from target brightness |
| **Gaussian Fit** (bright guide star) | **4×** (for sky noise) | **2× worse** ($$\propto 1/\text{SNR}_\star$$) | Slight alignment jitter ($$\sigma_{\text{align}} \propto 1/\text{SNR}_\star$$) |
| **Raw Cross-Correlation** ($$N_1 N_2$$-dominated ROI) | **4×** above cliff (**16×+** once misses start) | **4× worse** ($$\propto 1/\text{SNR}_\star^2$$) | Blurs much faster and hits false-peak cliff earlier |
| **Below Detection Cliff** ($$\text{SNR}_\star \lesssim 3\text{–}5$$) | **16×+** (steep jump at cliff, then **16×** per halving) | **Breaks down** (locks onto skyglow) | Faint target smears into the background |

---

## Appendix: Derivations

<a id="appendix-a1"></a>
### A1. Poisson Noise Scaling for Tracked Stacking

Let $$\bar{I}(x) = S(x) + B$$ be the expected single-frame photon count at pixel $$x$$ (target light $$S(x)$$ plus skyglow background $$B$$). Under [Poisson photon statistics](https://en.wikipedia.org/wiki/Shot_noise) with zero read noise, each independent frame $$I_k(x)$$ has mean $$\bar{I}(x)$$ and variance $$\text{Var}(I_k(x)) = \bar{I}(x)$$.

- **Summed stack ($$I_{\text{sum}}(x) = \sum_{k=1}^N I_k(x)$$):** Because independent variances add, $$\text{Var}(I_{\text{sum}}(x)) = N\,\bar{I}(x)$$, so the total target signal grows as $$N\,S(x)$$ while the noise (standard deviation) grows as $$\sqrt{N\,\bar{I}(x)}$$.
- **Averaged stack ($$I_{\text{stack}}(x) = \frac{1}{N}\sum_{k=1}^N I_k(x)$$):** Dividing by $$N$$ keeps the expected target signal at $$S(x)$$ and shrinks the noise to $$\frac{\sqrt{N\,\bar{I}(x)}}{N} = \sqrt{\bar{I}(x)/N}$$.

In either case, the stacked Signal-to-Noise Ratio is:

$$
\text{SNR}_{\text{final}}(x) = \frac{N\,S(x)}{\sqrt{N\,\bar{I}(x)}} = \sqrt{N}\,\frac{S(x)}{\sqrt{\bar{I}(x)}} = \sqrt{N}\,\text{SNR}_{\text{single}}(x)
$$

Solving for $$N$$ at a fixed target SNR gives $$N_{\text{tracked}} = (\text{SNR}_{\text{target}} / \text{SNR}_{\text{single}})^2 \propto 1/\text{SNR}_{\text{single}}^2$$. In the skyglow-dominated regime ($$B \gg S(x)$$) used in the following derivations, $$\bar{I}(x) \approx B$$, so the summed noise simplifies to $$\sqrt{N B}$$.

<a id="appendix-a2"></a>
### A2. First-Principles Derivation of $$\sigma_{\hat{\mu}} = \sqrt{2}\,\sigma_{\text{PSF}} / \text{SNR}_\star$$

As a reminder, $$\hat{\mu}$$ is the **estimated star center** obtained by fitting a Gaussian to a single noisy frame, $$\sigma_{\hat{\mu}}$$ is the **standard deviation (typical random error, in pixels)** of that estimated center, and $$\sigma_{\text{PSF}}$$ is the Gaussian width of the star's Point Spread Function (PSF).

To derive the exact bound mechanically, ask **how tiny a shift $$\epsilon$$ you can barely tell apart from background skyglow noise:**

**Step 1: Nudge the star by a tiny shift $$\epsilon$$.** Suppose the true star sits at $$x = 0$$ with brightness profile $$S_\star G(x, y)$$, where $$G(x, y) = \frac{1}{2\pi\sigma_{\text{PSF}}^2} e^{-(x^2+y^2)/(2\sigma_{\text{PSF}}^2)}$$ is a normalized 2D Gaussian. If we nudge the star's center by a tiny amount $$\epsilon$$ along $$x$$, any smooth curve looks like a straight line over a very small step (a first-order [Taylor expansion](https://en.wikipedia.org/wiki/Taylor_series)), so the brightness change $$S_\star\big(G(x - \epsilon, y) - G(x, y)\big)$$ at each pixel is just the local slope times $$-\epsilon$$:

$$
\Delta I(x, y) \approx -\epsilon\,S_\star \frac{\partial G}{\partial x}(x, y)
$$

**Step 2: Measure the SNR of detecting that nudge.** In a skyglow-dominated frame (where each pixel has independent noise variance $$B$$ and zero read noise), the squared signal-to-noise ratio of detecting that difference $$\Delta I$$ across the whole image is the sum of $$(\text{signal change})^2 / (\text{noise variance})$$ over all pixels:

$$
\text{SNR}_{\text{shift}}^2(\epsilon) = \iint \frac{\big(\Delta I(x, y)\big)^2}{B}\,dx\,dy = \epsilon^2 \underbrace{\iint \frac{S_\star^2 \left(\frac{\partial G}{\partial x}\right)^2}{B}\,dx\,dy}_{\mathcal{I}(\mu)\text{ (Fisher information)}}
$$

That bracketed integral $$\mathcal{I}(\mu)$$ is what statisticians call **Fisher information**. Intuitively, Fisher information simply measures **how sharply your image changes when you nudge the unknown parameter (the star's center), compared to the noise level**. A sharp, bright star has huge slopes $$\partial G/\partial x$$, so Fisher information is high; a blurry, dim star barely changes when nudged, so Fisher information is low.

**Step 3: Set $$\text{SNR}_{\text{shift}} = 1$$ (the noise floor).** You can only tell a shift apart from random skyglow noise once $$\text{SNR}_{\text{shift}}(\epsilon) \gtrsim 1$$. Setting $$\epsilon = \sigma_{\hat{\mu}}$$ at $$\text{SNR}_{\text{shift}} = 1$$ and evaluating the Gaussian slope integral ($$\iint (\partial G/\partial x)^2\,dx\,dy = \frac{1}{8\pi\sigma_{\text{PSF}}^4}$$) gives:

$$
\sigma_{\hat{\mu}}^2 = \frac{1}{\mathcal{I}(\mu)} = \frac{8\pi\,\sigma_{\text{PSF}}^4\,B}{S_\star^2} \implies \sigma_{\hat{\mu}} \ge \sqrt{8\pi}\,\frac{\sigma_{\text{PSF}}^2\,\sqrt{B}}{S_\star}
$$

**Step 4: Rewrite in terms of the star's detection SNR.** By the exact same pixel-sum argument (a matched filter with no shift), the star's total detection SNR against skyglow $$B$$ is:

$$
\text{SNR}_\star = \sqrt{\iint \frac{\big(S_\star G(x, y)\big)^2}{B}\,dx\,dy} = \frac{S_\star}{2\sqrt{\pi}\,\sigma_{\text{PSF}}\,\sqrt{B}}
$$

Substituting $$\text{SNR}_\star$$ into $$\sigma_{\hat{\mu}}$$ immediately simplifies to:

$$
\sigma_{\hat{\mu}} \ge \frac{\sqrt{2}\,\sigma_{\text{PSF}}}{\text{SNR}_\star}
$$

<a id="appendix-a3"></a>
### A3. Why Detecting Overlap Is At Least Quadratic

For $$N$$ frames $$I_k(x)$$ shifted by $$d_k$$, total flux $$\sum_x \sum_k I_k(x + d_k)$$ is invariant to shifting. The simplest sharpness metric that rewards overlapping peaks is the sum of squared intensities:

$$
\sum_x \left(\sum_{k=1}^{N} I_k(x + d_k)\right)^2 = \underbrace{\sum_{k=1}^{N} \sum_x I_k(x)^2}_{\text{constant}} + \sum_{j \neq k} \underbrace{\sum_x I_j(x + d_j)\, I_k(x + d_k)}_{\text{pairwise cross-correlation}}
$$

Similarly, minimizing least-squares difference $$\sum_x (I_1(x) - I_2(x+\delta))^2 = \sum I_1^2 + \sum I_2^2 - 2\sum_x I_1(x) I_2(x+\delta)$$ maximizes the exact same cross-correlation term.

<a id="appendix-a4"></a>
### A4. Variance of Raw Cross-Correlation Over a $$P$$-Pixel ROI

Consider two background-subtracted frames $$I_1(x) = S_x + N_{1,x}$$ and $$I_2(x) = S_x + N_{2,x}$$ over a $$P$$-pixel ROI, where $$S_x$$ is the deterministic expected signal (so $$\text{Var}(S_x^2) = 0$$) and $$N_{1,x}, N_{2,x}$$ are independent zero-mean random noise with skyglow-dominated variance $$\text{Var}(N_{1,x}) = \text{Var}(N_{2,x}) \approx B$$. Expanding the zero-lag cross-correlation $$C = \sum_{x=1}^P I_1(x) I_2(x)$$:

$$
C = \sum_{x=1}^P \big(S_x^2 + S_x N_{2,x} + S_x N_{1,x} + N_{1,x} N_{2,x}\big)
$$

- **Expected signal peak:** $$\mathbb{E}[C] = \sum_{x=1}^P S_x^2 \equiv E_{\text{tot}}$$.
- **Noise variance:** Because $$N_{1,x}$$ and $$N_{2,x}$$ are independent and zero-mean, all cross-terms are uncorrelated and their variances add:

$$
\text{Var}(C) = \sum_{x=1}^P \big(2 B S_x^2 + B^2\big) = 2 B E_{\text{tot}} + P B^2
$$

Taking $$\mathbb{E}[C] / \sqrt{\text{Var}(C)}$$ gives the cross-correlation alignment SNR:

$$
\text{SNR}_{\text{xcorr}} = \frac{E_{\text{tot}}}{\sqrt{2 B E_{\text{tot}} + P B^2}}
$$

For our single Gaussian guide star of flux $$S_\star$$ and effective PSF area $$A_{\text{PSF}} = 4\pi\sigma_{\text{PSF}}^2$$, the star's signal energy is $$E_{\text{tot}} = S_\star^2 / A_{\text{PSF}} = B\,\text{SNR}_\star^2$$ (from [Appendix A2](#appendix-a2)). Substituting this in, the $$B$$ factors cancel cleanly:

$$
\text{SNR}_{\text{xcorr}} = \frac{\text{SNR}_\star^2}{\sqrt{2\,\text{SNR}_\star^2 + P}} = \frac{\text{SNR}_\star}{\sqrt{2 + \dfrac{P}{\text{SNR}_\star^2}}}
$$

By contrast, fitting a noiseless Gaussian template $$G$$ eliminates the $$N_{1,x} N_{2,x}$$ term (removing $$P$$), leaving pairwise shift alignment with $$\text{SNR}_{\text{Gauss}} = \text{SNR}_\star / \sqrt{2}$$.

<a id="appendix-a5"></a>
### A5. Scaling With Multiple Stars or Extended Structure ($$\alpha$$)

Recall from [Appendix A4](#appendix-a4) that $$E_{\text{tot}} = \sum_{x=1}^P S_x^2$$ is the total squared-signal energy inside the $$P$$-pixel ROI, and for a single guide star that energy is $$E_\star = S_\star^2 / A_{\text{PSF}} = B\,\text{SNR}_\star^2$$.

When the ROI contains more structured signal than one guide star, write $$E_{\text{tot}} = \alpha\,E_\star = \alpha\,B\,\text{SNR}_\star^2$$, where $$\alpha$$ is a dimensionless structure factor (for $$M$$ identical bright stars, $$\alpha = M$$; for bright extended texture like the Moon or planets, $$\alpha \gg 1$$). Plugging $$E_{\text{tot}} = \alpha\,B\,\text{SNR}_\star^2$$ directly into [Appendix A4](#appendix-a4)'s cross-correlation formula, the $$B$$ factors cancel:

$$
\text{SNR}_{\text{xcorr}} = \frac{\alpha\,B\,\text{SNR}_\star^2}{\sqrt{2\alpha\,B^2\,\text{SNR}_\star^2 + P B^2}} = \frac{\sqrt{\alpha}\,\text{SNR}_\star}{\sqrt{2 + \dfrac{P}{\alpha\,\text{SNR}_\star^2}}}
$$

Meanwhile, fitting Gaussians to $$\alpha$$ identical stars and averaging their $$\alpha$$ independent shift estimates boosts the ideal Gaussian-fit SNR by $$\sqrt{\alpha}$$, **but only if each star is individually detected** (governed by $$p(\text{SNR}_\star)$$). By contrast, full-ROI cross-correlation pools all $$\alpha$$ stars coherently *before* picking a single global shift peak (governed by $$p(\text{SNR}_{\text{xcorr}})$$):

$$
\text{SNR}_{\text{multi-Gauss, eff}} = p(\text{SNR}_\star)\,\frac{\sqrt{\alpha}\,\text{SNR}_\star}{\sqrt{2}}
$$

vs.

$$
\text{SNR}_{\text{xcorr, eff}} = p(\text{SNR}_{\text{xcorr}})\,\frac{\sqrt{\alpha}\,\text{SNR}_\star}{\sqrt{2 + \dfrac{P}{\alpha\,\text{SNR}_\star^2}}}
$$

- **Bright multi-star fields ($$\text{SNR}_\star \gtrsim 4\text{–}5$$):** Every star is individually detectable ($$p(\text{SNR}_\star) \approx 1$$), so multi-star Gaussian fitting strictly beats raw cross-correlation (no $$+P/(\alpha\,\text{SNR}_\star^2)$$ floor from $$N_1 N_2$$, and it also lets you solve for field rotation).
- **Dense faint starfields ($$\text{SNR}_\star \lesssim 3\text{–}4$$, large $$\alpha$$):** Individual star detection fails ($$p(\text{SNR}_\star) \to 0$$), causing multi-star Gaussian fitting to collapse onto skyglow noise. Meanwhile, if $$\alpha\,\text{SNR}_\star^2 \gtrsim \text{few}\times\sqrt{P}$$, cross-correlation's pooled peak stays well above the cliff ($$p(\text{SNR}_{\text{xcorr}}) \approx 1$$), so **cross-correlation wins even when no single star is visible in either frame.**
- **Amorphous extended targets (planets, Moon, solar surface):** There are no Gaussian point peaks to fit, while $$\alpha\,\text{SNR}_\star^2 \gg P$$ makes the $$N_1 N_2$$ penalty negligible, so cross-correlation wins by locking onto the whole textured surface at once.

<a id="appendix-a6"></a>
### A6. The Lock-On Probability $$p(s)$$, the $$1/p^2$$ Penalty, and the $$1/S^4$$ Asymptote

Consider a search window containing $$M$$ independent star-sized patches (1 true star with detection SNR $$s$$, and $$M - 1$$ pure skyglow patches). Assume each star-sized patch is modeled by a Gaussian PSF with pure Poisson photon statistics[^3]. In the skyglow-dominated regime ($$B \gg 1$$ photons per pixel), summing Poisson counts weighted by the Gaussian PSF across the aperture yields matched-filter scores that are tightly normal by the Central Limit Theorem: $$Z_0 + s$$ at the true star, and independent standard normal scores $$Z_1, \dots, Z_{M-1}$$ at the $$M - 1$$ empty skyglow patches.

The exact probability that the true peak beats every random noise bump is:

$$
P_{\text{hit}}(s) = \int_{-\infty}^{\infty} \phi(z - s)\,\Phi(z)^{M-1}\,dz
$$

where $$\phi$$ and $$\Phi$$ are the standard normal PDF and CDF. Because the tallest of $$M - 1$$ independent standard normals concentrates tightly around the extreme-value threshold $$\mu_M \approx \sqrt{2\ln M - \ln(4\pi\ln M)}$$ (with small spread $$\sigma_M \approx \frac{\pi}{\sqrt{6}\sqrt{2\ln M}}$$; for $$M = 100$$, $$\mu_M \approx 2.50$$ and $$\sigma_M \approx 0.43$$), we can approximate that integral cleanly in closed form as a single normal CDF / error function:

$$
P_{\text{hit}}(s) \approx \Phi\!\left(\frac{s - \mu_M}{\sqrt{1 + \sigma_M^2}}\right) = \frac{1}{2}\left[1 + \operatorname{erf}\!\left(\frac{s - \mu_M}{\sqrt{2(1 + \sigma_M^2)}}\right)\right]
$$

For $$M = 100$$, this closed-form estimate matches the exact integral to within `0.002` across all $$s \ge 0$$. (And for a quick back-of-the-envelope version without `erf`, the logistic sigmoid $$P_{\text{hit}}(s) \approx \big[1 + (M - 1)\,e^{-s\ln(M-1)/\mu_M}\big]^{-1}$$ hits $$1/M$$ at $$s = 0$$, crosses `50%` at $$s = \mu_M$$, and tracks the same S-curve.)

Even at $$s = 0$$, the true location still wins by blind luck $$1/M$$ of the time; subtracting that baseline gives the excess lock-on rate used in the main text:

$$
p(s) = \frac{P_{\text{hit}}(s) - \tfrac{1}{M}}{1 - \tfrac{1}{M}}
$$

- **High SNR ($$s \gg \sqrt{2\ln M}$$):** $$p(s) \to 1$$ (reliable lock on every frame).
- **Detection cliff ($$s \sim \sqrt{2\ln M} \approx 3\text{–}4$$ for $$M = 100$$):** $$p(s)$$ drops exponentially as the true peak falls below the typical maximum of $$M - 1$$ random noise patches.
- **Near zero ($$s \ll 1$$):** Differentiating $$P_{\text{hit}}(s)$$ at $$s = 0$$ gives $$P_{\text{hit}}'(0) = \frac{1}{M}\,\mathbb{E}[\max_{1 \le j \le M} Z_j] \approx \frac{\sqrt{2\ln M}}{M}$$, so $$p(s) \approx s / \text{SNR}_c$$ with $$\text{SNR}_c \approx M / \sqrt{2\ln M}$$ (for $$M = 100$$, $$\text{SNR}_c \approx 33$$).

Now suppose a single-frame fitter locks onto the true star with excess rate $$p$$ and smears the remaining frames randomly into the background. Only $$p N$$ frames add aligned target signal while *all* $$N$$ frames contribute background noise:

$$
\text{SNR}_{\text{stack}} \propto \frac{p \cdot N \cdot S_{\text{DSO}}}{\sqrt{N B}} = p\sqrt{N}\,\text{SNR}_{\text{single}} \implies N_{\text{needed}} = \frac{1}{p^2}\,N_{\text{tracked}}
$$

Combining the high-SNR limit ($$p \to 1$$) and near-zero limit ($$p \to \text{SNR}_\star / \text{SNR}_c$$) gives the two-term asymptotic trend:

$$
N_{\text{needed}} \sim N_{\text{tracked}}\left(1 + \frac{\text{SNR}_c^2}{\text{SNR}_\star^2}\right) \propto \frac{1}{\text{SNR}_\star^2} + \frac{\text{SNR}_c^2}{\text{SNR}_\star^4}
$$

[^1]: Random fluctuations partially cancel out when summed: independent variances add linearly as $$N$$, so the standard deviation (noise amplitude) grows as $$\sqrt{N}$$, the same scaling as [Poisson shot noise](https://en.wikipedia.org/wiki/Shot_noise).
[^2]: Technically, the template $$G$$ depends on the star's Point Spread Function (PSF, width $$\sigma_{\text{PSF}}$$), which for distant point sources is set by the telescope's optics through [Fraunhofer diffraction](https://en.wikipedia.org/wiki/Fraunhofer_diffraction) plus atmospheric seeing. To first order, modeling it as a symmetric Gaussian introduces negligible error on the center estimate $$\hat{\mu}$$: $$\sigma_{\text{PSF}}$$ can be averaged accurately across many stars or frames, and by symmetry, small width or shape mismatches are orthogonal to position shifts and only enter at second order.
[^3]: A real telescope star is not an exact Gaussian: it is an [Airy diffraction pattern](https://en.wikipedia.org/wiki/Airy_disk) convolved with atmospheric seeing (often closer to a Moffat profile), and individual pixels follow discrete Poisson statistics rather than a continuous normal distribution. However, once atmospheric seeing blurs the Airy rings and you sum Poisson skyglow counts across the PSF aperture, a Gaussian PSF with normal matched-filter statistics is a very accurate approximation for both the peak SNR and the detection threshold.
