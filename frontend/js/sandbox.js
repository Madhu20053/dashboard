/**
 * js/sandbox.js
 * What-If Detailing Optimization Sandbox Engine.
 * Simulates call volume changes and rep quality shifts using the causal response formula.
 */

import { State, clamp, fmt } from './data-loader.js';

export function initSandbox() {
  const callsSlider = document.getElementById('sandbox-calls-slider');
  const qualitySlider = document.getElementById('sandbox-quality-slider');

  if (!callsSlider || !qualitySlider) return;

  // Bind change events
  callsSlider.addEventListener('input', handleSandboxChange);
  qualitySlider.addEventListener('input', handleSandboxChange);

  // Initial calculation
  calculateProjections();
}

function handleSandboxChange() {
  const callsSlider = document.getElementById('sandbox-calls-slider');
  const qualitySlider = document.getElementById('sandbox-quality-slider');
  const callsVal = document.getElementById('sandbox-calls-val');
  const qualityVal = document.getElementById('sandbox-quality-val');

  if (callsSlider && callsVal) {
    callsVal.textContent = `${parseFloat(callsSlider.value).toFixed(1)}x`;
  }
  if (qualitySlider && qualityVal) {
    qualityVal.textContent = parseFloat(qualitySlider.value).toFixed(2);
  }

  calculateProjections();
}

function calculateProjections() {
  const callsSlider = document.getElementById('sandbox-calls-slider');
  const qualitySlider = document.getElementById('sandbox-quality-slider');

  if (!callsSlider || !qualitySlider) return;

  const mC = parseFloat(callsSlider.value);
  const qR = parseFloat(qualitySlider.value);

  const hcps = State.filteredHcps.length > 0 ? State.filteredHcps : State.hcps;
  if (!hcps.length) return;

  let totalProjComp = 0;
  let totalProjLift = 0;
  let totalBaseLift = 0;

  hcps.forEach((h) => {
    // 1. Projected calls
    const targetCalls = h.Target_Calls || 6;
    const baseActualCalls = h.Actual_Calls || 0;
    const projActualCalls = baseActualCalls * mC;

    // 2. Projected compliance (capped at 110%)
    const projComp = clamp((projActualCalls / Math.max(1, targetCalls)) * 100, 0, 110);
    totalProjComp += projComp;

    // 3. Projected samples
    const baseSamples = h.Samples_Dropped || 0;
    const projSamples = baseSamples * mC;

    // 4. Projected causal lift
    // Causal Formula: Rx_Lift_Pct = 0.5 + 2.4 * RepQuality * ln(1 + ActualCalls) + 1.2 * sqrt(SamplesDropped)
    const projLift = 0.5 + 2.4 * qR * Math.log1p(projActualCalls) + 1.2 * Math.sqrt(projSamples);
    totalProjLift += Math.max(-3.0, Math.min(18.0, projLift)); // apply same bounds as generator

    totalBaseLift += h.Rx_Lift_Pct || 0;
  });

  const meanProjComp = totalProjComp / hcps.length;
  const meanProjLift = totalProjLift / hcps.length;
  const meanBaseLift = totalBaseLift / hcps.length;
  const liftGrowth = meanProjLift - meanBaseLift;

  // Update UI outputs
  const compEl = document.getElementById('sandbox-proj-comp');
  const liftEl = document.getElementById('sandbox-proj-lift');
  const growthEl = document.getElementById('sandbox-proj-growth');

  if (compEl) {
    compEl.textContent = fmt.pct(meanProjComp);
  }
  if (liftEl) {
    liftEl.textContent = fmt.pct2(meanProjLift);
  }
  if (growthEl) {
    const growthSign = liftGrowth >= 0 ? '+' : '';
    growthEl.textContent = `${growthSign}${liftGrowth.toFixed(2)}%`;
    growthEl.style.color = liftGrowth >= 0 ? 'var(--green)' : 'var(--red)';
  }
}
