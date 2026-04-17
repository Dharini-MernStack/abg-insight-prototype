# ABG Insight

**ICU Clinical Decision Support Prototype**

An interactive web app that interprets Arterial Blood Gas (ABG) reports and provides clinical suggestions for ICU teams. Built as a prototype to demonstrate how lightweight tooling can augment bedside decision-making.

> ⚠️ **Disclaimer:** This is a prototype for demonstration purposes only. It is **not** a medical device and must not be used for actual clinical decisions. All outputs require validation by a treating physician.

---

## Features

- **Manual ABG Entry** — Input pH, pCO₂, pO₂, HCO₃⁻, Base Excess, Lactate, FiO₂, and SpO₂ values to receive instant interpretation.
- **Load Demo** — One-click populate with a sample post-CABG case to see the full analysis pipeline.
- **Clinical Interpretation Engine** — Automatically identifies:
  - Primary acid-base disorder (respiratory/metabolic acidosis, alkalosis, mixed, compensated)
  - Estimated Anion Gap with MUDPILES hint when elevated
  - P/F Ratio and ARDS severity classification
  - A-a Gradient
  - Lactate severity (tissue hypoperfusion alerts)
  - Base Excess flags
- **Clinical Suggestions** — Context-aware recommendations for ventilator adjustments, fluid resuscitation, prone positioning, and critical escalations.
- **Trends Dashboard** — Mock patient cohort with historical ABG timelines, sparkline charts, trend arrows, and status pills for at-a-glance monitoring.
- **Color-coded Severity** — Normal, low, high, and critical states visually distinct throughout the UI.

