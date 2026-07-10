// Exposure-science statistics for the ExposomeUranium analytics modules.
// Methods follow standard occupational-hygiene decision analysis (AIHA
// exposure categories, lognormal exceedance fraction, one-sided tolerance
// limits) and screening-level environmental/bioassay calculations. Values are
// decision-support estimates and must be confirmed against the site radiation
// management plan and a qualified professional before regulatory use.

export function erf(x: number): number {
  // Abramowitz & Stegun 7.1.26 approximation.
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

// Acklam-style inverse normal CDF (quantile function).
export function normalQuantile(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number;
  let r: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) *
        q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return (
    -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

export function parseSamples(raw: string): number[] {
  return raw
    .split(/[\s,;\n\t]+/)
    .map((token) => Number.parseFloat(token))
    .filter((value) => Number.isFinite(value) && value > 0);
}

export type LognormalSummary = {
  n: number;
  min: number;
  max: number;
  mean: number;
  gm: number;
  gsd: number;
  muLog: number;
  sigmaLog: number;
  p95: number;
  utl95: number;
  exceedanceFraction: number;
  category: number;
  categoryLabel: string;
};

// AIHA exposure category from the 95th-percentile-to-OEL ratio.
export function aihaCategory(ratio: number): { category: number; label: string } {
  if (ratio < 0.01) return { category: 0, label: "Category 0 - Highly controlled" };
  if (ratio < 0.1) return { category: 1, label: "Category 1 - Well controlled" };
  if (ratio < 0.5) return { category: 2, label: "Category 2 - Controlled" };
  if (ratio < 1) return { category: 3, label: "Category 3 - Poorly controlled" };
  return { category: 4, label: "Category 4 - Uncontrolled" };
}

// Natrella approximation of the one-sided normal tolerance factor for the
// 95th percentile at 95% confidence.
export function toleranceFactor(n: number, p = 0.95, gamma = 0.95): number {
  if (n < 2) return normalQuantile(p);
  const zp = normalQuantile(p);
  const zg = normalQuantile(gamma);
  const a = 1 - (zg * zg) / (2 * (n - 1));
  const b = zp * zp - (zg * zg) / n;
  return (zp + Math.sqrt(Math.max(zp * zp - a * b, 0))) / a;
}

export function summariseLognormal(
  samples: number[],
  oel: number,
): LognormalSummary | null {
  const n = samples.length;
  if (n < 1 || !(oel > 0)) return null;
  const logs = samples.map((value) => Math.log(value));
  const muLog = logs.reduce((sum, value) => sum + value, 0) / n;
  const variance =
    n > 1
      ? logs.reduce((sum, value) => sum + (value - muLog) ** 2, 0) / (n - 1)
      : 0;
  const sigmaLog = Math.sqrt(variance);
  const gm = Math.exp(muLog);
  const gsd = Math.exp(sigmaLog);
  const mean = samples.reduce((sum, value) => sum + value, 0) / n;
  const p95 = Math.exp(muLog + 1.645 * sigmaLog);
  const k = toleranceFactor(n);
  const utl95 = Math.exp(muLog + k * sigmaLog);
  const exceedanceFraction =
    sigmaLog > 0 ? 1 - normalCdf((Math.log(oel) - muLog) / sigmaLog) : mean > oel ? 1 : 0;
  const ratio = p95 / oel;
  const { category, label } = aihaCategory(ratio);
  return {
    n,
    min: Math.min(...samples),
    max: Math.max(...samples),
    mean,
    gm,
    gsd,
    muLog,
    sigmaLog,
    p95,
    utl95,
    exceedanceFraction,
    category,
    categoryLabel: label,
  };
}

export type MonteCarloResult = {
  iterations: number;
  probExceedance: number;
  p50: number;
  p95: number;
  p99: number;
  histogram: { bin: number; count: number }[];
};

// Monte Carlo simulation of a lognormal exposure profile against an OEL.
export function monteCarlo(
  muLog: number,
  sigmaLog: number,
  oel: number,
  iterations = 20000,
): MonteCarloResult {
  const draws: number[] = new Array(iterations);
  let exceed = 0;
  for (let i = 0; i < iterations; i += 1) {
    // Box-Muller standard normal.
    const u1 = Math.random() || 1e-12;
    const u2 = Math.random();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const value = Math.exp(muLog + sigmaLog * z);
    draws[i] = value;
    if (value > oel) exceed += 1;
  }
  draws.sort((a, b) => a - b);
  const quantile = (q: number) =>
    draws[Math.min(iterations - 1, Math.floor(q * iterations))];
  const p99 = quantile(0.99);
  const upper = Math.max(p99, oel) * 1.1;
  const bins = 24;
  const histogram = Array.from({ length: bins }, (_, index) => ({
    bin: (upper / bins) * (index + 0.5),
    count: 0,
  }));
  for (const value of draws) {
    const index = Math.min(bins - 1, Math.floor((value / upper) * bins));
    if (index >= 0) histogram[index].count += 1;
  }
  return {
    iterations,
    probExceedance: exceed / iterations,
    p50: quantile(0.5),
    p95: quantile(0.95),
    p99,
    histogram,
  };
}

// Regularised incomplete beta function (Numerical Recipes betacf/betai).
function betacf(a: number, b: number, x: number): number {
  const fpmin = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpmin) d = fpmin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 200; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-7) break;
  }
  return h;
}

function logGamma(x: number): number {
  const cof = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j += 1) {
    y += 1;
    ser += cof[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

export function betaCdf(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) +
      a * Math.log(x) +
      b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export type BayesianResult = {
  priorMean: number;
  posteriorAlpha: number;
  posteriorBeta: number;
  posteriorMean: number;
  probAboveThreshold: number;
  credibleLow: number;
  credibleHigh: number;
};

// Beta-Binomial Bayesian update of the exceedance fraction, with the AIHA
// 5% decision threshold. Prior encodes professional judgement of control.
export function bayesianExceedance(
  priorAlpha: number,
  priorBeta: number,
  exceedances: number,
  samples: number,
  threshold = 0.05,
): BayesianResult {
  const posteriorAlpha = priorAlpha + exceedances;
  const posteriorBeta = priorBeta + Math.max(samples - exceedances, 0);
  const posteriorMean = posteriorAlpha / (posteriorAlpha + posteriorBeta);
  const probAboveThreshold = 1 - betaCdf(threshold, posteriorAlpha, posteriorBeta);
  // Bisection on the Beta CDF for a 90% credible interval.
  const invBeta = (target: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (betaCdf(mid, posteriorAlpha, posteriorBeta) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return {
    priorMean: priorAlpha / (priorAlpha + priorBeta),
    posteriorAlpha,
    posteriorBeta,
    posteriorMean,
    probAboveThreshold,
    credibleLow: invBeta(0.05),
    credibleHigh: invBeta(0.95),
  };
}

export type ControlPoint = {
  index: number;
  value: number;
  outOfControl: boolean;
};

export type ControlChart = {
  centre: number;
  upper: number;
  lower: number;
  points: ControlPoint[];
  outCount: number;
};

// Shewhart individuals (I) chart on log-transformed data (exposures are
// lognormal), returned on the original scale.
export function controlChart(samples: number[]): ControlChart | null {
  if (samples.length < 2) return null;
  const logs = samples.map((value) => Math.log(value));
  const mean = logs.reduce((sum, value) => sum + value, 0) / logs.length;
  let movingRangeSum = 0;
  for (let i = 1; i < logs.length; i += 1) {
    movingRangeSum += Math.abs(logs[i] - logs[i - 1]);
  }
  const mrBar = movingRangeSum / (logs.length - 1);
  const sigma = mrBar / 1.128; // d2 for n=2
  const upperLog = mean + 3 * sigma;
  const lowerLog = mean - 3 * sigma;
  const points = samples.map((value, index) => {
    const logValue = logs[index];
    return {
      index: index + 1,
      value,
      outOfControl: logValue > upperLog || logValue < lowerLog,
    };
  });
  return {
    centre: Math.exp(mean),
    upper: Math.exp(upperLog),
    lower: Math.exp(lowerLog),
    points,
    outCount: points.filter((point) => point.outOfControl).length,
  };
}

// Screening-level Gaussian plume centreline concentration (ug/m3) at a
// ground-level receptor downwind, Pasquill-Gifford neutral (D) dispersion.
export function fenceLineConcentration(
  emissionRateGramPerSec: number,
  windSpeed: number,
  distanceMetres: number,
): number {
  if (windSpeed <= 0 || distanceMetres <= 0) return 0;
  const x = distanceMetres / 1000; // km for P-G curves
  const sigmaY = 68 * Math.pow(x, 0.894);
  const sigmaZ = 44 * Math.pow(x, 0.516);
  // Ground-level, ground source, centreline: C = Q / (pi u sy sz)
  const concGramPerM3 =
    emissionRateGramPerSec / (Math.PI * windSpeed * sigmaY * sigmaZ);
  return concGramPerM3 * 1e6; // ug/m3
}

// Annual public effective dose (mSv/y) from a gamma dose rate (uSv/h) plus a
// radon concentration (Bq/m3), given fractional occupancy.
export function publicAnnualDose(
  gammaDoseRateMicroSvPerH: number,
  radonBqPerM3: number,
  occupancyFraction: number,
): { gamma: number; radon: number; total: number } {
  const hoursPerYear = 8760 * Math.min(Math.max(occupancyFraction, 0), 1);
  const gamma = (gammaDoseRateMicroSvPerH * hoursPerYear) / 1000; // mSv
  // UNSCEAR: 1 Bq/m3 annual, equilibrium 0.4, dose coeff 9 nSv per Bq h/m3.
  const radon =
    (radonBqPerM3 * 0.4 * hoursPerYear * 9) / 1e6; // nSv -> mSv
  return { gamma, radon, total: gamma + radon };
}

// Uranium intake pathway screening: water + food daily intake (ug/day) vs the
// WHO tolerable daily intake for uranium (chemical), and a hazard quotient.
export function uraniumIntake(
  waterConcMicrogramPerL: number,
  waterLitresPerDay: number,
  foodMicrogramPerDay: number,
  bodyMassKg: number,
): { intake: number; intakePerKg: number; hazardQuotient: number } {
  const intake = waterConcMicrogramPerL * waterLitresPerDay + foodMicrogramPerDay;
  const mass = bodyMassKg > 0 ? bodyMassKg : 70;
  const intakePerKg = intake / mass;
  const tdi = 0.6; // ug/kg bw/day (WHO tolerable daily intake, chemical)
  return { intake, intakePerKg, hazardQuotient: intakePerKg / tdi };
}

// Uranium-in-urine bioassay interpretation and rough intake reconstruction.
export function bioassayInterpret(
  uraniumMicrogramPerGramCreatinine: number,
): { status: Status; band: string; action: string } {
  if (uraniumMicrogramPerGramCreatinine < 0.05) {
    return {
      status: "Compliant",
      band: "Background",
      action: "Routine schedule; no repeat trigger.",
    };
  }
  if (uraniumMicrogramPerGramCreatinine < 0.3) {
    return {
      status: "Watch",
      band: "Elevated above background",
      action: "Confirm sampling technique; trend against baseline.",
    };
  }
  if (uraniumMicrogramPerGramCreatinine < 3) {
    return {
      status: "Watch",
      band: "Investigation level",
      action: "Repeat within 48 hours; review RPE and task controls.",
    };
  }
  return {
    status: "Exceedance",
    band: "Renal action level",
    action: "Immediate repeat, renal markers and occupational physician review.",
  };
}

// Committed effective dose integration (mSv): external + internal.
export function integratedDose(
  externalMilliSv: number,
  intakeBecquerel: number,
  doseCoefficientSvPerBq: number,
): { external: number; internal: number; total: number } {
  const internal = (intakeBecquerel * doseCoefficientSvPerBq) * 1000; // Sv -> mSv
  return {
    external: externalMilliSv,
    internal,
    total: externalMilliSv + internal,
  };
}

export type Status = "Compliant" | "Watch" | "Exceedance";
