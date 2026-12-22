// Deterministic mirrors of the Android/backend checkers, used by the static web demo.
// No network or AI calls happen here.

const G = 9.8;

const num = (value, fallback = 0) => {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const sign = (value) => {
  if (value > 1e-7) return 1;
  if (value < -1e-7) return -1;
  return 0;
};

export function format(value, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const v = Number(value);
  if (Math.abs(v - Math.trunc(v)) < 1e-9) return String(Math.trunc(v));
  let text = v.toFixed(digits);
  if (digits === 0) return text;
  text = text.replace(/0+$/, "").replace(/\.$/, "");
  return text;
}

export function physics(controls = {}) {
  const mass = Math.max(num(controls.mass, 2), 1e-6);
  const applied = num(controls.applied_force, 10);
  const opposing = num(controls.opposing_force, 0);
  const mu = Math.max(num(controls.mu, 0), 0);
  const initialVelocity = Math.max(num(controls.initial_velocity, 0), 0);
  const frictionCap = mu * mass * G;
  const appliedNet = applied - opposing;
  const moving = initialVelocity > 1e-6;
  let frictionForce;
  let netForce;
  let acceleration;

  if (moving) {
    frictionForce = -frictionCap;
    netForce = appliedNet - frictionCap;
    acceleration = netForce / mass;
  } else if (Math.abs(appliedNet) <= frictionCap + 1e-9) {
    frictionForce = -sign(appliedNet) * Math.min(Math.abs(appliedNet), frictionCap);
    netForce = 0;
    acceleration = 0;
  } else {
    frictionForce = -sign(appliedNet) * frictionCap;
    netForce = appliedNet + frictionForce;
    acceleration = netForce / mass;
  }

  const direction = acceleration > 1e-7 ? "right" : acceleration < -1e-7 ? "left" : "none";
  return {
    acceleration,
    netForce,
    frictionForce,
    direction,
    state: moving ? "moving_right" : Math.abs(acceleration) < 1e-7 ? "at_rest" : "moving_right",
    movingRight: moving,
    initialVelocity,
    accelerationDirection: direction,
    mass,
    appliedForce: applied,
    opposingForce: opposing,
    mu,
  };
}

function polyEval(a3, a2, a1, a0, x) {
  return ((a3 * x + a2) * x + a1) * x + a0;
}

function derivativeRoots(a3, a2, a1) {
  const a = 3 * a3;
  const b = 2 * a2;
  const c = a1;
  if (Math.abs(a) < 1e-12) {
    return Math.abs(b) < 1e-12 ? [] : [-c / b];
  }
  const disc = b * b - 4 * a * c;
  if (disc < -1e-10) return [];
  if (Math.abs(disc) < 1e-10) return [-b / (2 * a)];
  const root = Math.sqrt(Math.max(0, disc));
  return [(-b - root) / (2 * a), (-b + root) / (2 * a)].sort((x, y) => x - y);
}

export function math(controls = {}, options = {}) {
  const raw = options.coeffsOverride || controls;
  const a3 = num(raw.a3, 0);
  const a2 = num(raw.a2, 0);
  const a1 = num(raw.a1, 0);
  const a0 = num(raw.a0, 0);
  const xmin = num(controls.xmin, -2);
  const xmax = num(controls.xmax, 2);
  const openLeft = Boolean(options.openLeft);
  const openRight = Boolean(options.openRight);
  const roots = derivativeRoots(a3, a2, a1);
  const stationary = roots.filter((x) => x >= xmin - 1e-9 && x <= xmax + 1e-9);
  const interior = stationary.filter((x) => x > xmin + 1e-9 && x < xmax - 1e-9);
  const attained = [];
  if (!openLeft) attained.push({ x: xmin, y: polyEval(a3, a2, a1, a0, xmin) });
  if (!openRight) attained.push({ x: xmax, y: polyEval(a3, a2, a1, a0, xmax) });
  interior.forEach((x) => attained.push({ x, y: polyEval(a3, a2, a1, a0, x) }));
  const constant = Math.abs(a3) < 1e-12 && Math.abs(a2) < 1e-12 && Math.abs(a1) < 1e-12;
  const candidates = constant ? [{ x: (xmin + xmax) / 2, y: a0 }] : attained;
  const openLimits = [];
  if (openLeft) openLimits.push(polyEval(a3, a2, a1, a0, xmin));
  if (openRight) openLimits.push(polyEval(a3, a2, a1, a0, xmax));

  const maxExists = () => {
    if (!candidates.length) return false;
    const best = Math.max(...candidates.map((c) => c.y));
    return openLimits.every((v) => v <= best + 1e-9);
  };
  const minExists = () => {
    if (!candidates.length) return false;
    const best = Math.min(...candidates.map((c) => c.y));
    return openLimits.every((v) => v >= best - 1e-9);
  };
  const maxCandidate = maxExists() ? candidates.reduce((a, b) => (b.y > a.y ? b : a)) : null;
  const minCandidate = minExists() ? candidates.reduce((a, b) => (b.y < a.y ? b : a)) : null;

  return {
    a3,
    a2,
    a1,
    a0,
    xmin,
    xmax,
    openLeft,
    openRight,
    derivativeRoots: roots,
    stationaryPoints: stationary.map((x) => ({ x, y: polyEval(a3, a2, a1, a0, x) })),
    stationaryCount: stationary.length,
    max: maxCandidate,
    min: minCandidate,
    maxExists: maxExists(),
    minExists: minExists(),
  };
}

function stepResponse(t, zeta, omegaN) {
  if (omegaN <= 0) return 1;
  if (zeta > 1 + 1e-8 || zeta < -1 + 1e-8) {
    const root = Math.sqrt(Math.max(zeta * zeta - 1, 0));
    const s1 = -zeta * omegaN + omegaN * root;
    const s2 = -zeta * omegaN - omegaN * root;
    if (Math.abs(s1 - s2) < 1e-8) return 1 - Math.exp(s1 * t) * (1 - s1 * t);
    const a = (omegaN * omegaN) / (s1 * (s1 - s2));
    const b = (omegaN * omegaN) / (s2 * (s2 - s1));
    return 1 + a * Math.exp(s1 * t) + b * Math.exp(s2 * t);
  }
  if (Math.abs(zeta - 1) < 1e-4) return 1 - Math.exp(-omegaN * t) * (1 + omegaN * t);
  const root = Math.sqrt(Math.max(1 - zeta * zeta, 0));
  const wd = omegaN * root;
  if (wd < 1e-9) return 1;
  return 1 - (Math.exp(-zeta * omegaN * t) / root) * Math.sin(wd * t + Math.acos(Math.min(1, Math.max(-1, zeta))));
}

export function control(controls = {}) {
  const zeta = num(controls.zeta, 0.5);
  const omegaN = Math.max(num(controls.omega_n, 2), 1e-3);
  let dampingClass;
  if (Math.abs(zeta) < 1e-7) dampingClass = "undamped";
  else if (zeta < -1e-7) dampingClass = "unstable";
  else if (zeta < 1 - 1e-5) dampingClass = "underdamped";
  else if (zeta <= 1 + 1e-5) dampingClass = "critically_damped";
  else dampingClass = "overdamped";
  const dampingLabel = {
    unstable: "不稳定",
    undamped: "无阻尼（等幅振荡）",
    underdamped: "欠阻尼",
    critically_damped: "临界阻尼",
    overdamped: "过阻尼",
  }[dampingClass];

  let overshootPercent = null;
  if (zeta >= 0) {
    if (zeta >= 1 - 1e-5) overshootPercent = 0;
    else if (Math.abs(zeta) < 1e-7) overshootPercent = 100;
    else overshootPercent = 100 * Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
  }
  let settlingTime = null;
  if (Math.abs(zeta) >= 1e-7) {
    if (Math.abs(zeta - 1) <= 1e-4) settlingTime = 5.8 / omegaN;
    else if (zeta > 0) settlingTime = 4 / (zeta * omegaN);
  }
  const peakTime = zeta > 0 && zeta < 1 ? Math.PI / (omegaN * Math.sqrt(1 - zeta * zeta)) : null;
  let tMax;
  if (Math.abs(zeta) < 1e-7) tMax = (6 * Math.PI) / omegaN;
  else if (zeta < 0) tMax = Math.min(6, 4 / Math.max(omegaN * Math.abs(zeta), 0.1));
  else tMax = Math.min(16, Math.max(4, 8 / (Math.max(zeta, 0.08) * omegaN)));
  const points = Array.from({ length: 160 }, (_, index) => {
    const t = (tMax * index) / 159;
    return { t, y: stepResponse(t, zeta, omegaN) };
  });
  return {
    zeta,
    omegaN,
    dampingClass,
    dampingLabel,
    overshootPercent,
    settlingTime,
    peakTime,
    stable: zeta > 0,
    marginallyStable: Math.abs(zeta) < 1e-7,
    tMax,
    points,
  };
}

export function economics(controls = {}) {
  const a = num(controls.demand_intercept, 120);
  const b = Math.max(num(controls.demand_slope, 2), 1e-6);
  const c = num(controls.supply_intercept, 20);
  const d = Math.max(num(controls.supply_slope, 2), 1e-6);
  const demandShift = num(controls.demand_shift, 0);
  const supplyShift = num(controls.supply_shift, 0);
  const ceiling = num(controls.price_ceiling, 0);
  const demandIntercept = a + demandShift;
  const supplyIntercept = c + supplyShift;
  const price = (demandIntercept - supplyIntercept) / (b + d);
  const quantity = demandIntercept - b * price;
  const binding = ceiling > 0 && ceiling < price - 1e-9;
  const qdAtCeiling = demandIntercept - b * ceiling;
  const qsAtCeiling = supplyIntercept + d * ceiling;
  return {
    price,
    quantity,
    shortage: binding ? Math.max(0, qdAtCeiling - qsAtCeiling) : 0,
    surplus: binding ? Math.max(0, qsAtCeiling - qdAtCeiling) : 0,
    binding,
    ceiling,
    demandShift,
    supplyShift,
    quantityTradedAtCeiling: binding ? Math.min(qdAtCeiling, qsAtCeiling) : null,
    demandIntercept,
    demandSlope: b,
    supplyIntercept,
    supplySlope: d,
  };
}
