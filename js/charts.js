// Small, dependency-free SVG charts for the offline web demo.

import { control, economics, format, math, physics } from "./solvers.js";

const INK = "#10211E";
const MUTED = "#5C6660";
const SAND = "#D8D2C2";
const GRID = "#EAE3D6";
const VERDIGRIS = "#1C5C4E";
const CORAL = "#B4563C";
const BLUE = "#4E7184";

function chartShell(content, label, viewBox = "0 0 360 220") {
  return `<svg class="chart-svg" viewBox="${viewBox}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
}

function axisLabel(x, y, text, anchor = "middle") {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="10.5" fill="${MUTED}">${text}</text>`;
}

export function forceDiagram(component, task, controls) {
  const truth = physics(controls);
  const props = component.props || {};
  const uid = `${task.task_id}-${component.id}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const applied = truth.appliedForce;
  const friction = truth.frictionForce;
  const net = truth.netForce;
  const maxForce = Math.max(Math.abs(applied), Math.abs(friction), Math.abs(net), 1);
  const arrowLength = (value) => Math.max(22, 96 * Math.abs(value) / maxForce);
  const appliedLen = arrowLength(applied);
  const frictionLen = arrowLength(friction);
  const netLen = arrowLength(net);
  const bx = 165;
  const by = 125;
  const bw = 70;
  const bh = 48;
  const ground = 166;

  const parts = [];
  parts.push(`<defs>
    <marker id="arr-dark-${uid}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${INK}"/></marker>
    <marker id="arr-coral-${uid}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${CORAL}"/></marker>
    <marker id="arr-green-${uid}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${VERDIGRIS}"/></marker>
    <marker id="arr-blue-${uid}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${BLUE}"/></marker>
  </defs>`);
  parts.push(`<line x1="42" y1="${ground}" x2="322" y2="${ground}" stroke="${INK}" stroke-width="2" />
    <line x1="42" y1="${ground + 7}" x2="322" y2="${ground + 7}" stroke="${SAND}" stroke-width="1" />`);
  parts.push(`<rect x="${bx - bw / 2}" y="${by - bh / 2}" width="${bw}" height="${bh}" rx="9" fill="#DCE9E3" stroke="${VERDIGRIS}" stroke-width="2" />`);
  parts.push(`<text x="${bx - 28}" y="${by + 4}" font-size="12" fill="${INK}">m=${format(truth.mass, 1)} kg</text>`);

  if (applied > 0.001) {
    const start = bx + bw / 2 + 4;
    parts.push(`<line x1="${start}" y1="${by}" x2="${start + appliedLen}" y2="${by}" stroke="${INK}" stroke-width="2.5" marker-end="url(#arr-dark-${uid})" />`);
    parts.push(`<text x="${start + 6}" y="${by - 12}" font-size="11" fill="${INK}">F=${format(applied, 1)} N</text>`);
  }
  if (Math.abs(friction) > 0.001) {
    const start = bx - bw / 2 - 4;
    parts.push(`<line x1="${start}" y1="${ground - 14}" x2="${start - frictionLen}" y2="${ground - 14}" stroke="${CORAL}" stroke-width="2.5" marker-end="url(#arr-coral-${uid})" />`);
    parts.push(`<text x="${start - frictionLen / 2 - 2}" y="${ground - 25}" text-anchor="middle" font-size="11" fill="${CORAL}">f=${format(Math.abs(friction), 1)} N</text>`);
  }
  if (Math.abs(net) > 0.001) {
    const start = bx;
    const direction = net > 0 ? 1 : -1;
    parts.push(`<line x1="${start}" y1="${by - bh / 2 - 18}" x2="${start + direction * netLen}" y2="${by - bh / 2 - 18}" stroke="${VERDIGRIS}" stroke-width="3" marker-end="url(#arr-green-${uid})" />`);
    parts.push(`<text x="${start - direction * 2}" y="${by - bh / 2 - 30}" text-anchor="${direction > 0 ? "start" : "end"}" font-size="11" fill="${VERDIGRIS}">F合=${format(net, 1)} N</text>`);
  }
  if (props.show_velocity || truth.initialVelocity > 1e-6) {
    const x1 = 70;
    parts.push(`<line x1="${x1}" y1="40" x2="${x1 + 54}" y2="40" stroke="${BLUE}" stroke-width="2" marker-end="url(#arr-blue-${uid})" />`);
    parts.push(`<text x="${x1 - 6}" y="44" text-anchor="end" font-size="10.5" fill="${BLUE}">v</text>`);
  }
  if (Math.abs(net) <= 0.001) {
    parts.push(`<text x="${bx}" y="${by - bh / 2 - 22}" text-anchor="middle" font-size="11" fill="${VERDIGRIS}">F合=0 N</text>`);
  }

  let caption;
  if (Math.abs(truth.acceleration) < 1e-7 && truth.initialVelocity < 1e-6) caption = "合外力为零，保持静止";
  else if (Math.abs(truth.acceleration) < 1e-7) caption = "速度向右，合外力为零（匀速）";
  else if (truth.initialVelocity > 1e-6) {
    caption = truth.direction === "right"
      ? "初速度向右，合外力与加速度向右"
      : "初速度向右，合外力与加速度向左";
  } else {
    caption = truth.direction === "right"
      ? "由静止释放，合外力与加速度向右"
      : "由静止释放，合外力与加速度向左";
  }

  return chartShell(parts.join(""), "动态受力图", "0 0 360 200") + `<div class="chart-caption">${caption}</div>`;
}

export function motionAnimation(component, task, controls) {
  const truth = physics(controls);
  const duration = Number(component.props?.duration ?? controls.duration ?? 1) || 1;
  const v0 = truth.initialVelocity;
  const a = truth.acceleration;
  const samples = [];
  for (let i = 0; i <= 60; i += 1) {
    const t = (duration * i) / 60;
    samples.push(v0 * t + 0.5 * a * t * t);
  }
  const minX = Math.min(...samples);
  const maxX = Math.max(...samples);
  const staticScene = Math.abs(maxX - minX) < 1e-6 && Math.abs(v0) < 1e-6;
  const left = 100;
  const right = 300;
  const centerAt = (x) => (staticScene || Math.abs(maxX - minX) < 1e-9 ? (left + right) / 2 : left + ((x - minX) / (maxX - minX)) * (right - left));
  const startCenter = centerAt(0);
  const uid = `${task.task_id}-${component.id}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const block = `<g data-motion-block transform="translate(${startCenter - 30}, 58)">
      <rect width="60" height="44" rx="8" fill="#DCE9E3" stroke="${VERDIGRIS}" stroke-width="2" />
      <text x="30" y="27" text-anchor="middle" font-size="12" fill="${INK}">m</text>
    </g>`;
  const parts = `<line x1="46" y1="116" x2="322" y2="116" stroke="${INK}" stroke-width="2" />
    <line x1="46" y1="123" x2="322" y2="123" stroke="${SAND}" />
    ${block}`;
  const chart = chartShell(parts, "运动回放", "0 0 360 170");
  if (staticScene) {
    return `<div class="motion-chart" data-motion data-static="true">${chart}<div class="chart-caption">初速度为 0 且合外力为 0，物体保持静止。</div></div>`;
  }
  const button = `<button class="text-button" type="button" data-action="play-motion" data-motion-suffix="${uid}">▶ 播放运动</button>`;
  return `<div class="motion-chart" data-motion data-v0="${v0}" data-a="${a}" data-duration="${duration}" data-xmin="${minX}" data-xmax="${maxX}" data-px-left="${left}" data-px-right="${right}" data-motion-suffix="${uid}">
    ${chart}
    <div class="motion-footer">${button}<span class="chart-caption" data-motion-caption>t = 0.00 s</span></div>
  </div>`;
}

export function functionPlot(component, task, controls) {
  const check = task.check;
  const truth = math(controls, {
    openLeft: Boolean(check.open_left || check.openLeft),
    openRight: Boolean(check.open_right || check.openRight),
  });
  const n = 150;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const x = truth.xmin + ((truth.xmax - truth.xmin) * i) / (n - 1);
    const y = ((truth.a3 * x + truth.a2) * x + truth.a1) * x + truth.a0;
    samples.push({ x, y });
  }
  const ys = samples.map((p) => p.y);
  let ymin = Math.min(...ys);
  let ymax = Math.max(...ys);
  if (Math.abs(ymax - ymin) < 1e-9) {
    ymin -= 1;
    ymax += 1;
  }
  const pad = (ymax - ymin) * 0.12;
  ymin -= pad;
  ymax += pad;
  const W = 360;
  const H = 220;
  const L = 42;
  const R = 20;
  const T = 24;
  const B = 36;
  const sx = (x) => L + ((x - truth.xmin) / (truth.xmax - truth.xmin || 1)) * (W - L - R);
  const sy = (y) => T + (1 - (y - ymin) / (ymax - ymin || 1)) * (H - T - B);
  const points = samples.map((p) => `${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join(" ");
  const zeroY = sy(0);
  const parts = [];
  parts.push(`<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${GRID}" />`);
  parts.push(`<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${SAND}" />`);
  if (zeroY >= T && zeroY <= H - B) {
    parts.push(`<line x1="${L}" y1="${zeroY}" x2="${W - R}" y2="${zeroY}" stroke="${GRID}" />`);
  }
  parts.push(`<polyline points="${points}" fill="none" stroke="${VERDIGRIS}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`);
  if (truth.openLeft) {
    const x = sx(truth.xmin);
    const y = sy(((truth.a3 * truth.xmin + truth.a2) * truth.xmin + truth.a1) * truth.xmin + truth.a0);
    parts.push(`<circle cx="${x}" cy="${y}" r="4" fill="${INK}" stroke="${INK}" /><circle cx="${x}" cy="${y}" r="2.2" fill="#FBF8F1" />`);
  }
  if (truth.openRight) {
    const x = sx(truth.xmax);
    const y = sy(((truth.a3 * truth.xmax + truth.a2) * truth.xmax + truth.a1) * truth.xmax + truth.a0);
    parts.push(`<circle cx="${x}" cy="${y}" r="4" fill="${INK}" stroke="${INK}" /><circle cx="${x}" cy="${y}" r="2.2" fill="#FBF8F1" />`);
  }
  parts.push(axisLabel(sx(truth.xmin), H - 12, format(truth.xmin, 2)));
  parts.push(axisLabel(sx(truth.xmax), H - 12, format(truth.xmax, 2)));
  parts.push(axisLabel(W / 2, H - 12, "x", "middle"));
  parts.push(axisLabel(L - 8, H / 2, "f(x)", "middle"));
  const chart = chartShell(parts.join(""), "函数图像", `0 0 ${W} ${H}`);
  const domain = `[${format(truth.xmin, 2)}, ${format(truth.xmax, 2)}${truth.openRight ? ")" : "]"}`;
  return chart + `<div class="chart-caption">定义域：${domain} · 横轴为 x，纵轴为 f(x)</div>`;
}

export function stepResponsePlot(component, task, controls) {
  const truth = control(controls);
  const points = truth.points;
  const ys = points.map((p) => p.y);
  let ymin = Math.min(0, ...ys);
  let ymax = Math.max(1, ...ys);
  const range = Math.max(1e-6, ymax - ymin);
  ymax += range * 0.08;
  ymin -= range * 0.08;
  const W = 360;
  const H = 220;
  const L = 44;
  const R = 18;
  const T = 22;
  const B = 34;
  const sx = (t) => L + (t / (truth.tMax || 1)) * (W - L - R);
  const sy = (y) => T + (1 - (y - ymin) / (ymax - ymin || 1)) * (H - T - B);
  const pointsStr = points.map((p) => `${sx(p.t).toFixed(2)},${sy(p.y).toFixed(2)}`).join(" ");
  const zeroY = sy(0);
  const parts = [];
  parts.push(`<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${GRID}" />`);
  parts.push(`<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${SAND}" />`);
  if (zeroY >= T && zeroY <= H - B) parts.push(`<line x1="${L}" y1="${zeroY}" x2="${W - R}" y2="${zeroY}" stroke="${GRID}" />`);
  const steadyY = sy(1);
  if (steadyY >= T && steadyY <= H - B) {
    parts.push(`<line x1="${L}" y1="${steadyY}" x2="${W - R}" y2="${steadyY}" stroke="${MUTED}" stroke-dasharray="4 4" opacity="0.55" />`);
  }
  parts.push(`<polyline points="${pointsStr}" fill="none" stroke="${VERDIGRIS}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`);
  parts.push(axisLabel(L - 8, H / 2, "y(t)", "middle"));
  parts.push(axisLabel(W / 2, H - 10, "t / s"));
  parts.push(axisLabel(W - R, H - 10, format(truth.tMax, 1), "end"));
  const chart = chartShell(parts.join(""), "阶跃响应", `0 0 ${W} ${H}`);
  return chart + `<div class="chart-caption">ζ=${format(truth.zeta, 2)}，ωₙ=${format(truth.omegaN, 2)} rad/s；虚线为稳态值 1。</div>`;
}

export function supplyDemandPlot(component, task, controls) {
  const truth = economics(controls);
  const pMax = Math.max(10, truth.price * 1.6, (truth.ceiling || 0) * 1.2);
  const qd0 = truth.demandIntercept;
  const qs0 = truth.supplyIntercept;
  const qdMax = truth.demandIntercept - truth.demandSlope * pMax;
  const qsMax = truth.supplyIntercept + truth.supplySlope * pMax;
  const qMax = Math.max(1, qd0, qsMax, qs0, qdMax) * 1.12;
  const W = 360;
  const H = 220;
  const L = 44;
  const R = 18;
  const T = 22;
  const B = 38;
  const sx = (q) => L + (Math.max(0, q) / qMax) * (W - L - R);
  const sy = (p) => H - B - (p / pMax) * (H - T - B);
  const parts = [];
  parts.push(`<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${GRID}" />`);
  parts.push(`<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${SAND}" />`);
  const demandFrom = { q: qd0, p: 0 };
  const demandTo = { q: qdMax, p: pMax };
  const supplyFrom = { q: qs0, p: 0 };
  const supplyTo = { q: qsMax, p: pMax };
  parts.push(`<line x1="${sx(demandFrom.q)}" y1="${sy(demandFrom.p)}" x2="${sx(demandTo.q)}" y2="${sy(demandTo.p)}" stroke="${CORAL}" stroke-width="2.6" />`);
  parts.push(`<line x1="${sx(supplyFrom.q)}" y1="${sy(supplyFrom.p)}" x2="${sx(supplyTo.q)}" y2="${sy(supplyTo.p)}" stroke="${VERDIGRIS}" stroke-width="2.6" />`);
  parts.push(`<circle cx="${sx(truth.quantity)}" cy="${sy(truth.price)}" r="5" fill="${INK}" />`);
  parts.push(`<text x="${sx(truth.quantity) + 8}" y="${sy(truth.price) - 8}" font-size="11" fill="${INK}">均衡</text>`);
  if (truth.ceiling > 0) {
    const cy = sy(truth.ceiling);
    parts.push(`<line x1="${L}" y1="${cy}" x2="${W - R}" y2="${cy}" stroke="${CORAL}" stroke-dasharray="5 4" opacity="0.8" />`);
    parts.push(`<text x="${W - R - 4}" y="${cy - 6}" text-anchor="end" font-size="10.5" fill="${CORAL}">价格上限 ${format(truth.ceiling, 1)}</text>`);
    if (truth.binding) {
      const qsC = truth.supplyIntercept + truth.supplySlope * truth.ceiling;
      const qdC = truth.demandIntercept - truth.demandSlope * truth.ceiling;
      parts.push(`<rect x="${sx(Math.min(qsC, qdC))}" y="${cy - 2}" width="${Math.max(1, sx(Math.max(qsC, qdC)) - sx(Math.min(qsC, qdC)))}" height="4" fill="${CORAL}" opacity="0.65" />`);
    }
  }
  parts.push(axisLabel(W / 2, H - 10, "Q 数量"));
  parts.push(axisLabel(L - 8, H / 2, "P 价格", "middle"));
  parts.push(axisLabel(W - R, H - 24, `Pmax ${format(pMax, 1)}`, "end"));
  const chart = chartShell(parts.join(""), "供需曲线", `0 0 ${W} ${H}`);
  return chart + `<div class="chart-caption">红线为需求，绿线为供给${truth.ceiling > 0 ? "；虚线为价格上限" : ""}。</div>`;
}

export function chartForComponent(component, task, controls) {
  switch (component.type) {
    case "force_diagram":
      return forceDiagram(component, task, controls);
    case "motion_animation":
      return motionAnimation(component, task, controls);
    case "function_plot":
      return functionPlot(component, task, controls);
    case "step_response_plot":
      return stepResponsePlot(component, task, controls);
    case "supply_demand_plot":
      return supplyDemandPlot(component, task, controls);
    default:
      return "";
  }
}
