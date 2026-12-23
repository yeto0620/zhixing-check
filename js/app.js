import { format } from "./solvers.js";
import { verifyTask } from "./engine.js";
import { chartForComponent } from "./charts.js";

const STORAGE_KEY = "zhixing.web.attempts.v1";
const PACK_URL = new URL("../data/offline_pack.json", import.meta.url);
const WEB_VERSION = "Web 体验版 1.2";
const ANDROID_RELEASE_URL = "https://github.com/yeto0620/zhixing-check/releases/latest";
let pack;
let attempts = [];
let installPrompt = null;

const app = {
  route: { name: "home", args: [] },
  challenge: null,
  mapConceptId: null,
  mapConditionKey: null,
};

const els = {
  shell: document.getElementById("app-shell"),
  topbar: document.getElementById("topbar"),
  view: document.getElementById("view"),
  nav: document.getElementById("bottom-nav"),
  action: document.getElementById("action-bar"),
  toast: document.getElementById("toast"),
};

const chartTypes = new Set([
  "force_diagram",
  "motion_animation",
  "function_plot",
  "step_response_plot",
  "supply_demand_plot",
]);

const VARIABLE_LABELS = {
  mass: "质量",
  applied_force: "水平向右拉力",
  opposing_force: "反向力",
  mu: "动摩擦因数",
  initial_velocity: "初速度",
  duration: "观察时长",
  a3: "三次项 a₃",
  a2: "二次项 a₂",
  a1: "一次项 a₁",
  a0: "常数项 a₀",
  xmin: "区间左端",
  xmax: "区间右端",
  zeta: "阻尼比 ζ",
  omega_n: "自然频率 ωₙ",
  demand_intercept: "需求截距",
  demand_slope: "需求斜率",
  supply_intercept: "供给截距",
  supply_slope: "供给斜率",
  demand_shift: "需求移动",
  supply_shift: "供给移动",
  price_ceiling: "价格上限",
};

const ICONS = {
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.2c-1.9-1.3-4.3-1.8-7.5-1.3v12.3c3.2-.5 5.6 0 7.5 1.3 1.9-1.3 4.3-1.8 7.5-1.3V4.9c-3.2-.5-5.6 0-7.5 1.3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6.2v12.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.6 8.6 4l6.8 2.6L20.5 4v13.4L15.4 20l-6.8-2.6L3.5 20z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.6 4v13.4M15.4 6.6V20" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  history: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 12a7.8 7.8 0 1 0 2.4-5.6M4.2 4.6v4.8h4.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8v4.8l3.2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.1a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 13.8a7.5 7.5 0 0 0 0-3.6l1.6-1.2-1.9-3.3-1.9.8a7.2 7.2 0 0 0-3.1-1.8L13.7 3h-3.4l-.4 1.7a7.2 7.2 0 0 0-3.1 1.8l-1.9-.8-1.9 3.3 1.6 1.2a7.5 7.5 0 0 0 0 3.6l-1.6 1.2 1.9 3.3 1.9-.8a7.2 7.2 0 0 0 3.1 1.8L10.3 21h3.4l.4-1.7a7.2 7.2 0 0 0 3.1-1.8l1.9.8 1.9-3.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5 9 12l6.5 7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  info: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v5.2M12 7.7h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 10V7.8a3.5 3.5 0 0 1 7 0V10" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  share: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="18" cy="18.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m8.2 10.8 7.5-4.1M8.2 13.2l7.5 4.1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  download: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8v11.3M7.7 11l4.3 4.3 4.3-4.3M4.5 20.2h15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" fill="currentColor"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.2 12.4 4.4 4.3 9.2-9.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  sparkles: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 1.7 4.7 4.7 1.7-4.7 1.7L12 16.4l-1.7-4.7L5.6 10l4.7-1.7L12 3.6ZM18.4 15.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1Z" fill="currentColor"/></svg>`,
};

const SUBJECT_ICONS = {
  physics: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="1.3" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.7" fill="none" stroke="currentColor" stroke-width="1.5"/><ellipse cx="12" cy="12" rx="9" ry="3.7" fill="none" stroke="currentColor" stroke-width="1.5" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.7" fill="none" stroke="currentColor" stroke-width="1.5" transform="rotate(120 12 12)"/></svg>`,
  math: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.5 16c2.6-7.4 5.8-9.8 11.5-8.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  control: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 15.5c2.8-7.5 5-7.5 7.8 0s5 7.5 7.8 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M3.5 20h17" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".35"/></svg>`,
  economics: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 5.2 19.8 18.8M19.8 5.2 4.2 18.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="m8.5 18.8 4-3.8M15.5 18.8l-4-3.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".45"/></svg>`,
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

function safeClass(value) {
  return String(value ?? "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function logoMark(size = 44) {
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><rect x="3" y="3" width="58" height="58" rx="15" fill="#007AFF"/><rect x="6.5" y="6.5" width="51" height="51" rx="12" fill="none" stroke="#FFFFFF" stroke-opacity=".18"/><path d="M18.5 33 28 42.5 46.5 22.5" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46.5" cy="45.5" r="3" fill="#FFFFFF" fill-opacity=".9"/></svg>`;
}

function subjectKey(conceptId) {
  return {
    "physics.newton_friction": "physics",
    "math.calculus_extrema": "math",
    "control.second_order_step": "control",
    "economics.supply_demand": "economics",
  }[conceptId] || "physics";
}

function subjectIcon(conceptId) {
  return SUBJECT_ICONS[subjectKey(conceptId)] || SUBJECT_ICONS.physics;
}

function recommendedTask(caseItem) {
  if (!caseItem) return null;
  const primary = taskById(caseItem.primary_task_id);
  const retest = taskById(caseItem.retest_task_id);
  const primaryOk = latestAttempt(caseItem.primary_task_id)?.outcome === "secure";
  const retestOk = latestAttempt(caseItem.retest_task_id)?.outcome === "secure";
  if (primaryOk && retest && !retestOk) return retest;
  return primary || retest;
}

function readAttempts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  } catch {
    return [];
  }
}

function persistAttempts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(attempts));
  } catch {
    // The demo still works in memory when storage is blocked.
  }
}

function taskById(id) {
  return pack?.tasks.find((task) => task.task_id === id) || null;
}

function caseById(id) {
  return pack?.cases.find((item) => item.case_id === id) || null;
}

function caseForTask(task) {
  return caseById(task?.case_id) || null;
}

function webCases() {
  return (pack?.cases || []).map((item) => ({
    caseItem: item,
    concept: pack.concepts[item.concept_id],
  }));
}

function latestAttempt(taskId) {
  return attempts.find((item) => item.taskId === taskId) || null;
}

function attemptsForCondition(conceptId, conditionKey) {
  return attempts.filter((item) => item.conceptId === conceptId && item.conditionKey === conditionKey);
}

function priorMisconceptionCount(misconceptionId) {
  if (!misconceptionId) return 0;
  return attempts.filter((item) => item.misconceptionId === misconceptionId).length;
}

function outcomeTone(outcome) {
  if (outcome === "secure") return "verified";
  if (outcome === "insufficient_evidence") return "insufficient";
  if (outcome === "misconception") return "gap";
  return "warn";
}

function shortOutcome(outcome) {
  return {
    secure: "答对了",
    insufficient_evidence: "没选理由",
    weak_reasoning: "理由不对",
    procedural_error: "算错了",
    misconception: "没想对",
  }[outcome] || "做完了";
}

function statusLabel(attempt) {
  if (attempt.outcome === "secure") return "已通过";
  if (attempt.diagnosis?.status === "confirmed") return "需要再看";
  if (attempt.diagnosis?.status === "insufficient") return "信息不够";
  return "先记下";
}

function caseProgress(caseId) {
  const item = caseById(caseId);
  if (!item) return { tone: "none", label: "未开始" };
  const primary = latestAttempt(item.primary_task_id);
  const retest = latestAttempt(item.retest_task_id);
  const primarySecure = primary?.outcome === "secure";
  const retestSecure = retest?.outcome === "secure";
  if (primarySecure && retestSecure) return { tone: "verified", label: "已完成" };
  if (primarySecure) return { tone: "warn", label: "还有一题" };
  if (primary || retest) return { tone: "gap", label: "继续" };
  return { tone: "none", label: "未开始" };
}

function caseCompletedTasks(caseId) {
  const item = caseById(caseId);
  if (!item) return 0;
  return [item.primary_task_id, item.retest_task_id].filter((id) => latestAttempt(id)?.outcome === "secure").length;
}

function routeFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const parts = raw.split("/").filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
  return { name: parts[0] || "home", args: parts.slice(1) };
}

function navigate(target) {
  const hash = target.startsWith("#") ? target : `#/${String(target).replace(/^\/+/, "")}`;
  if (window.location.hash === hash) {
    renderCurrent();
  } else {
    window.location.hash = hash;
  }
}

function toast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => els.toast.classList.remove("show"), 2600);
}

function formatDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function displayVariable(value) {
  if (typeof value === "number") return format(value, 3);
  return String(value);
}

function svgPlayIcon() {
  return `<span class="inline-icon">${ICONS.play}</span>`;
}

function navItem(active, key, href, label) {
  const classes = ["nav-item", active === key ? "active" : ""].join(" ").trim();
  return `<a class="${classes}" href="${href}" ${active === key ? 'aria-current="page"' : ""}><span class="nav-icon">${ICONS[key]}</span><span class="nav-label">${label}</span></a>`;
}

function bottomNav(active) {
  return [
    navItem(active, "home", "#/", "练习"),
    navItem(active, "map", "#/map", "地图"),
    navItem(active, "history", "#/history", "记录"),
    navItem(active, "settings", "#/settings", "设置"),
  ].join("");
}

function topbarBrand() {
  return `<a class="brand" href="#/" aria-label="知行检验首页">${logoMark(30)}<span class="wordmark"><strong>知行检验</strong></span></a><span class="offline-chip"><span class="status-dot"></span>离线</span>`;
}

function topbarTitle(title) {
  return `<div class="subheading"><h1 class="sub-title">${esc(title)}</h1></div>`;
}

function topbarSub(title, backTo, infoHref = "") {
  return `<a class="back-button" href="${backTo}" aria-label="返回">${ICONS.arrow}</a><div class="subheading"><h1 class="sub-title">${esc(title)}</h1></div>${infoHref ? `<a class="nav-action" href="${infoHref}" aria-label="查看题目来源">${ICONS.info}</a>` : `<span class="topbar-spacer"></span>`}`;
}

function renderChrome(view) {
  els.topbar.innerHTML = view.topbar;
  els.view.innerHTML = view.body;
  els.nav.innerHTML = view.nav || "";
  els.nav.hidden = !view.nav;
  els.action.innerHTML = view.action || "";
  els.action.hidden = !view.action;
  els.shell.classList.toggle("with-nav", Boolean(view.nav));
  els.shell.classList.toggle("with-action", Boolean(view.action));
  document.title = view.title || "知行检验";
}

function renderCurrent(options = {}) {
  const route = routeFromHash();
  app.route = route;

  if (route.name === "map") {
    const requested = route.args[0];
    if (requested && pack.cases.some((item) => item.concept_id === requested)) {
      if (app.mapConceptId !== requested) app.mapConditionKey = null;
      app.mapConceptId = requested;
    } else if (!app.mapConceptId) {
      app.mapConceptId = pack.cases[0]?.concept_id || null;
    }
  }

  if (route.name === "challenge") {
    ensureChallenge(route.args[0]);
  }

  const scrollY = window.scrollY;
  const view = buildView(route);
  renderChrome(view);
  if (options.preserveScroll) {
    window.requestAnimationFrame(() => window.scrollTo(0, scrollY));
  }
}

function buildView(route) {
  switch (route.name) {
    case "case":
      return viewCase(route.args[0], route.args[1]);
    case "plan":
      return viewPlan(route.args[0]);
    case "challenge":
      return viewChallenge(route.args[0]);
    case "result":
      return viewResult(route.args[0]);
    case "diagnosis":
      return viewDiagnosis(route.args[0]);
    case "repair":
      return viewRepair(route.args[0]);
    case "map":
      return viewMap();
    case "history":
      return viewHistory();
    case "settings":
      return viewSettings();
    case "home":
    default:
      return viewHome();
  }
}

function viewHome() {
  const entries = webCases();
  const cards = entries.map(({ caseItem, concept }) => {
    const progress = caseProgress(caseItem.case_id);
    const key = subjectKey(caseItem.concept_id);
    const next = recommendedTask(caseItem);
    return `<a class="topic-row" href="#/challenge/${encodeURIComponent(next?.task_id || "")}" data-testid="case-${caseItem.case_id}">
      <span class="topic-icon ${key}">${subjectIcon(caseItem.concept_id)}</span>
      <span class="topic-copy"><span class="topic-title">${esc(caseItem.title)}</span><span class="topic-sub">${esc(caseItem.subject)}</span></span>
      <span class="topic-trailing"><span class="topic-progress">${esc(progress.label)}</span>${ICONS.chevron}</span>
    </a>`;
  }).join("");

  const startEntry = entries.find(({ caseItem }) => caseCompletedTasks(caseItem.case_id) < 2) || entries[0];
  const startTask = recommendedTask(startEntry?.caseItem);
  const allDone = entries.length > 0 && entries.every(({ caseItem }) => caseCompletedTasks(caseItem.case_id) >= 2);
  const ctaLabel = !startTask ? "开始练习" : allDone ? "再练一次" : attempts.length ? "继续练习" : "开始练习";
  const latest = attempts[0];
  const recent = latest ? `<section class="section">
    <div class="section-head"><h2>继续</h2><a class="quiet-link" href="#/history">全部记录</a></div>
    <a class="recent-row" href="#/result/${encodeURIComponent(latest.attemptId)}">
      <span class="recent-dot ${outcomeTone(latest.outcome)}"></span>
      <span class="recent-copy"><strong>${esc(latest.title)}</strong><span>${esc(shortOutcome(latest.outcome))} · ${esc(formatDate(latest.createdAt))}</span></span>
      ${ICONS.chevron}
    </a>
  </section>` : "";

  return {
    title: "练习 · 知行检验",
    topbar: topbarBrand(),
    nav: bottomNav("home"),
    action: "",
    body: `<section class="home-head">
      <h1 class="large-title">练习</h1>
      <p class="subhead">选一个主题，先猜，再看答案。</p>
    </section>
    ${startTask ? `<a class="btn btn-primary btn-block home-cta" href="#/challenge/${encodeURIComponent(startTask.task_id)}" data-testid="start-practice">${ctaLabel}</a>` : ""}
    ${recent}
    <section class="section">
      <div class="section-head"><h2>主题</h2></div>
      <div class="topic-list">${cards}</div>
    </section>`,
  };
}

function viewCase(caseId, fromTaskId = "") {
  const item = caseById(caseId);
  if (!item) {
    return {
      title: "材料未找到 · 知行检验",
      topbar: topbarSub("材料未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这份材料</h2><p>回到首页重新选一个主题。</p><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const knowledge = item.knowledge;
  const variables = Object.entries(knowledge.variables || {})
    .map(([key, value]) => `<div class="var-chip"><span>${esc(VARIABLE_LABELS[key] || key)}</span><strong>${esc(displayVariable(value))}</strong></div>`)
    .join("");
  const misconceptions = (knowledge.likely_misconceptions || [])
    .map((entry) => `<li><strong>${esc(entry.label)}</strong><span>${esc(entry.description)}</span></li>`)
    .join("");
  const fromTask = fromTaskId ? taskById(fromTaskId) : null;
  const ctaTask = fromTask || taskById(item.primary_task_id);
  return {
    title: `${item.subject} · ${item.title}`,
    topbar: topbarSub("题目来源", fromTaskId ? `#/challenge/${encodeURIComponent(fromTaskId)}` : "#/"),
    nav: "",
    action: ctaTask ? `<div class="action-note"></div><a class="btn btn-primary" href="#/challenge/${encodeURIComponent(ctaTask.task_id)}">${fromTaskId ? "回到这道题" : "开始练习"}</a>` : "",
    body: `<section class="detail-head">
      <p class="eyebrow">${esc(item.subject)}</p>
      <h1 class="large-title">${esc(item.title)}</h1>
      <p class="subhead">${esc(item.description)}</p>
    </section>
    <section class="card">
      <h2 class="card-title">${esc(knowledge.title)}</h2>
      <p class="body-text"><span class="muted">求：</span>${esc(knowledge.target_conclusion || "")}</p>
    </section>
    <section class="section">
      <div class="section-head"><h2>已知条件</h2></div>
      <ul class="condition-list-detail">${(knowledge.known_conditions || []).map((text) => `<li>${esc(text)}</li>`).join("")}</ul>
    </section>
    <details class="details">
      <summary>条件、变量和容易混淆的地方</summary>
      <div class="details-body">
        <p class="body-text">${[...(knowledge.scope_conditions || []), ...(knowledge.implicit_assumptions || [])].map(esc).join(" ")}</p>
        <div class="var-grid">${variables || `<span class="muted">没有数值变量</span>`}</div>
        ${misconceptions ? `<ul class="hint-list">${misconceptions}</ul>` : ""}
      </div>
    </details>
    <a class="quiet-link plan-link" href="#/plan/${encodeURIComponent(item.case_id)}">查看学习路径 ${ICONS.chevron}</a>`,
  };
}

function viewPlan(caseId) {
  const item = caseById(caseId);
  if (!item) {
    return {
      title: "路径未找到 · 知行检验",
      topbar: topbarSub("路径未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这个练习路径</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const primary = taskById(item.primary_task_id);
  const retest = taskById(item.retest_task_id);
  const primaryAttempt = latestAttempt(item.primary_task_id);
  const retestAttempt = latestAttempt(item.retest_task_id);
  const primarySecure = primaryAttempt?.outcome === "secure";
  const retestSecure = retestAttempt?.outcome === "secure";

  let recommended = primary;
  let cta = "开始第一题";
  if (primarySecure && !retestSecure && retest) {
    recommended = retest;
    cta = "继续下一题";
  } else if (primarySecure && retestSecure && primary) {
    recommended = primary;
    cta = "再练一次";
  }

  const stepCard = (task, index, allowed) => {
    if (!task) return "";
    const attempt = latestAttempt(task.task_id);
    const done = attempt?.outcome === "secure";
    const status = done ? "已通过" : attempt ? "继续" : "未开始";
    return `<a class="path-row ${allowed ? "" : "disabled"} ${index === (retest === recommended ? 2 : 1) ? "current" : ""}" ${allowed ? `href="#/challenge/${encodeURIComponent(task.task_id)}"` : 'aria-disabled="true"'}>
      <span class="path-index ${done ? "done" : ""}">${done ? ICONS.check : String(index)}</span>
      <span class="path-copy">
        <span class="path-title">${esc(task.spec.title)}</span>
        <span class="path-sub">${esc(task.spec.challenge_label)} · ${esc(task.spec.condition_label || "")}</span>
      </span>
      <span class="path-status">${allowed ? status : "先做上一题"}</span>
      ${allowed ? ICONS.chevron : ICONS.lock}
    </a>`;
  };

  return {
    title: "学习路径 · 知行检验",
    topbar: topbarSub("学习路径", `#/case/${encodeURIComponent(item.case_id)}`),
    nav: "",
    action: `<div class="action-note"></div><a class="btn btn-primary" href="#/challenge/${encodeURIComponent(recommended.task_id)}">${cta}</a>`,
    body: `<section class="detail-head">
      <p class="eyebrow">${esc(item.subject)}</p>
      <h1 class="large-title">${esc(item.title)}</h1>
      <p class="subhead">${esc(item.description)}</p>
    </section>
    <section class="section">
      <div class="section-head"><h2>两步</h2></div>
      <div class="path-list">${stepCard(primary, 1, true)}${stepCard(retest, 2, primarySecure)}</div>
    </section>`,
  };
}

function ensureChallenge(taskId) {
  const task = taskById(taskId);
  if (!task) {
    app.challenge = null;
    return null;
  }
  if (!app.challenge || app.challenge.taskId !== taskId) {
    app.challenge = {
      taskId,
      task,
      controls: { ...(task.spec.control_defaults || {}) },
      prediction: null,
      predictionText: "",
      reasoningOption: null,
      explanation: "",
      locked: false,
    };
  }
  return app.challenge;
}

function predictionComponent(task) {
  const id = task.spec.prediction_requirement?.component_id;
  return task.spec.components.find((item) => item.id === id) || null;
}

function reasoningComponent(task) {
  const id = task.spec.reasoning_requirement?.component_id;
  return task.spec.components.find((item) => item.id === id) || null;
}

function optionLabel(task, componentId, optionId) {
  const component = task.spec.components.find((item) => item.id === componentId);
  return component?.props?.options?.find((item) => item.id === optionId)?.label || optionId;
}

function numericStep(component) {
  const step = Number(component?.props?.step || "any");
  return Number.isFinite(step) && step > 0 ? step : "any";
}

function renderPredictionCard(task, component) {
  const challenge = app.challenge;
  const disabled = challenge.locked ? "disabled" : "";
  const valueType = task.spec.prediction_requirement?.value_type || "numeric";
  const title = component.title || "你的预测";
  const prompt = task.spec.prediction_requirement?.prompt || component.props?.label || "";
  const sub = component.subtitle || "";
  if (component.type === "numeric_input") {
    return `<section class="card prediction-card ${challenge.locked ? "locked" : ""}">
      <div class="card-heading"><div><h2>${esc(title)}</h2>${sub ? `<p class="card-sub">${esc(sub)}</p>` : ""}</div>${challenge.locked ? `<span class="status-pill locked-pill">已锁定</span>` : ""}</div>
      <p class="prediction-prompt">${esc(prompt)}</p>
      <label class="input-line" for="prediction-input"><input id="prediction-input" type="number" inputmode="decimal" step="${esc(numericStep(component))}" placeholder="${esc(component.props?.placeholder || "输入数值")}" value="${esc(challenge.predictionText)}" ${disabled} aria-label="${esc(prompt)}"/><span class="input-unit">${esc(component.props?.unit || "")}</span></label>
      ${component.props?.hint ? `<p class="field-hint">${esc(component.props.hint)}</p>` : ""}
    </section>`;
  }
  const options = component.props?.options || [];
  return `<section class="card prediction-card ${challenge.locked ? "locked" : ""}">
    <div class="card-heading"><div><h2>${esc(title)}</h2>${sub ? `<p class="card-sub">${esc(sub)}</p>` : ""}</div>${challenge.locked ? `<span class="status-pill locked-pill">已锁定</span>` : ""}</div>
    <p class="prediction-prompt">${esc(prompt)}</p>
    <div class="choice-group direction-group ${component.type === "direction_picker" ? "direction-choices" : ""}" role="${component.type === "direction_picker" ? "group" : "radiogroup"}" aria-label="${esc(prompt)}">
      ${options.map((option) => `<label class="choice ${component.type === "direction_picker" ? "direction-choice" : ""} ${challenge.prediction === option.id ? "selected" : ""}">
        <input type="radio" name="prediction" value="${esc(option.id)}" ${challenge.prediction === option.id ? "checked" : ""} ${disabled} />
        <span class="choice-mark"></span><span class="choice-text">${esc(option.label)}</span>
      </label>`).join("")}
    </div>
  </section>`;
}

function renderReasoningCard(task, component) {
  const challenge = app.challenge;
  const options = component.props?.options || [];
  const disabled = challenge.locked ? "disabled" : "";
  return `<section class="card reasoning-card">
    <div class="card-heading"><div><h2>${esc(component.title || "你的依据")}</h2>${component.subtitle ? `<p class="card-sub">${esc(component.subtitle)}</p>` : ""}</div></div>
    <p class="prediction-prompt">${esc(task.spec.reasoning_requirement?.prompt || "你依据哪一条推理作出判断？")}</p>
    <div class="choice-group" role="radiogroup" aria-label="你的依据">
      ${options.map((option) => `<label class="choice ${challenge.reasoningOption === option.id ? "selected" : ""}">
        <input type="radio" name="reasoning" value="${esc(option.id)}" ${challenge.reasoningOption === option.id ? "checked" : ""} ${disabled} />
        <span class="choice-mark"></span><span class="choice-text">${esc(option.label)}</span>
      </label>`).join("")}
    </div>
  </section>`;
}

function renderExplanationCard(component) {
  const challenge = app.challenge;
  return `<section class="card explanation-card">
    <div class="card-heading"><div><h2>${esc(component.title || "用自己的话补一句")}</h2>${component.subtitle ? `<p class="card-sub">${esc(component.subtitle)}</p>` : ""}</div></div>
    <label class="textarea-label"><span class="sr-only">${esc(component.props?.prompt || "说明")}</span><textarea id="explanation-input" rows="3" placeholder="${esc(component.props?.placeholder || "可选")}" ${challenge.locked ? "" : ""}>${esc(challenge.explanation)}</textarea></label>
    <p class="field-hint">${esc(component.props?.prompt || "可选补充")} 自由文本只作辅助证据。</p>
  </section>`;
}

function renderChartCard(component, task, controls) {
  const chart = chartForComponent(component, task, controls);
  if (!chart) return "";
  return `<section class="card chart-card">
    <div class="card-heading"><div><h2>${esc(component.title || "图形验证")}</h2>${component.subtitle ? `<p class="card-sub">${esc(component.subtitle)}</p>` : ""}</div></div>
    ${chart}
  </section>`;
}

function renderSliders(task, component) {
  const challenge = app.challenge;
  const locked = challenge.locked;
  const rows = (component.props?.parameters || []).map((param) => {
    const value = Number(challenge.controls[param.key] ?? param.default ?? param.min ?? 0);
    const unit = param.unit ? ` ${esc(param.unit)}` : "";
    return `<div class="range-row">
      <div class="range-head"><label for="control-${esc(param.key)}">${esc(param.label)}</label><output data-control-output="${esc(param.key)}">${esc(format(value, 3))}${unit}</output></div>
      <input class="range" id="control-${esc(param.key)}" type="range" min="${esc(param.min)}" max="${esc(param.max)}" step="${esc(param.step)}" value="${esc(value)}" data-control-key="${esc(param.key)}" ${locked ? "disabled" : ""} aria-label="${esc(param.label)}" />
    </div>`;
  }).join("");
  return `<section class="card controls-card ${locked ? "locked" : ""}">
    <div class="card-heading"><div><h2>${esc(component.title || "调整情境条件")}</h2>${component.subtitle ? `<p class="card-sub">${esc(component.subtitle)}</p>` : ""}</div>${locked ? `<span class="status-pill locked-pill">参数已冻结</span>` : ""}</div>
    ${rows}
  </section>`;
}

function renderChallengeSection(component, task) {
  const challenge = app.challenge;
  if (!challenge) return "";
  if (component.type === "text_brief") {
    return `<section class="card brief-card">
      <div class="card-heading"><div><h2>${esc(component.title || "情境")}</h2></div></div>
      ${(component.props?.paragraphs || []).map((paragraph) => `<p>${esc(paragraph)}</p>`).join("")}
    </section>`;
  }
  if (component.type === "formula") {
    return `<section class="card formula-card">
      <div class="formula-main">${esc(component.props?.expression || "")}</div>
      <p class="card-sub">${esc(component.props?.caption || "")}</p>
    </section>`;
  }
  if (component.type === "parameter_sliders") return renderSliders(task, component);
  if (component.type === "numeric_input" && component.id === task.spec.prediction_requirement?.component_id) return renderPredictionCard(task, component);
  if (component.type === "single_choice" && component.id === task.spec.prediction_requirement?.component_id) return renderPredictionCard(task, component);
  if (component.type === "direction_picker") return renderPredictionCard(task, component);
  if (component.type === "single_choice" && component.id === task.spec.reasoning_requirement?.component_id) return renderReasoningCard(task, component);
  if (component.type === "explanation") return renderExplanationCard(component);
  if (chartTypes.has(component.type)) {
    if (component.visibility === "after_prediction" && !challenge.locked) return "";
    if (component.visibility === "after_verify") return "";
    return renderChartCard(component, task, challenge.controls);
  }
  return "";
}

function problemCard(task) {
  const brief = task.spec.components.find((component) => component.type === "text_brief");
  const formula = task.spec.components.find((component) => component.type === "formula");
  const controls = task.spec.components.find((component) => component.type === "parameter_sliders");
  const paragraphs = (brief?.props?.paragraphs || []).map((paragraph) => `<p class="body-text">${esc(paragraph)}</p>`).join("");
  const formulaBlock = formula?.props?.expression
    ? `<div class="formula-box">${esc(formula.props.expression)}</div>`
    : "";
  let controlBlock = "";
  if (controls) {
    const rows = (controls.props?.parameters || []).map((param) => {
      const value = Number(app.challenge?.controls[param.key] ?? param.default ?? param.min ?? 0);
      const unit = param.unit ? ` ${esc(param.unit)}` : "";
      return `<div class="range-row">
        <div class="range-head"><label for="control-${esc(param.key)}">${esc(param.label)}</label><output data-control-output="${esc(param.key)}">${esc(format(value, 3))}${unit}</output></div>
        <input class="range" id="control-${esc(param.key)}" type="range" min="${esc(param.min)}" max="${esc(param.max)}" step="${esc(param.step)}" value="${esc(value)}" data-control-key="${esc(param.key)}" aria-label="${esc(param.label)}" />
      </div>`;
    }).join("");
    controlBlock = `<details class="details"><summary>调整条件</summary><div class="range-list">${rows}</div></details>`;
  }
  return `<section class="problem-card">
    ${paragraphs}
    ${formulaBlock}
    ${controlBlock}
  </section>`;
}

function answerField(task) {
  const challenge = app.challenge;
  const component = predictionComponent(task);
  if (!component) return "";
  if (component.type === "numeric_input") {
    return `<label class="answer-field" for="prediction-input"><input id="prediction-input" type="number" inputmode="decimal" step="${esc(numericStep(component))}" placeholder="${esc(component.props?.placeholder || "输入数字")}" value="${esc(challenge.predictionText)}" aria-label="你的答案"/><span class="answer-unit">${esc(component.props?.unit || "")}</span></label>`;
  }
  const options = component.props?.options || [];
  return `<div class="choice-group ${component.type === "direction_picker" ? "direction-choices" : ""}" role="radiogroup" aria-label="${esc(task.spec.prediction_requirement?.prompt || "你的答案")}">
    ${options.map((option) => `<label class="choice ${component.type === "direction_picker" ? "direction-choice" : ""} ${challenge.prediction === option.id ? "selected" : ""}">
      <input type="radio" name="prediction" value="${esc(option.id)}" ${challenge.prediction === option.id ? "checked" : ""} />
      <span class="choice-mark"></span><span class="choice-text">${esc(option.label)}</span>
    </label>`).join("")}
  </div>`;
}

function reasonField(task) {
  const challenge = app.challenge;
  const component = reasoningComponent(task);
  if (!component) return "";
  return `<section class="answer-block">
    <h2 class="answer-label">为什么这么想？</h2>
    <div class="choice-group" role="radiogroup" aria-label="为什么这么想">
      ${(component.props?.options || []).map((option) => `<label class="choice ${challenge.reasoningOption === option.id ? "selected" : ""}">
        <input type="radio" name="reasoning" value="${esc(option.id)}" ${challenge.reasoningOption === option.id ? "checked" : ""} />
        <span class="choice-mark"></span><span class="choice-text">${esc(option.label)}</span>
      </label>`).join("")}
    </div>
  </section>`;
}

function explanationField(task) {
  const component = task.spec.components.find((entry) => entry.type === "explanation");
  if (!component) return "";
  return `<details class="details"><summary>再补一句（可选）</summary><textarea id="explanation-input" class="text-area" rows="3" placeholder="想到什么就写什么">${esc(app.challenge?.explanation || "")}</textarea></details>`;
}

function viewChallenge(taskId) {
  const task = taskById(taskId);
  const challenge = ensureChallenge(taskId);
  if (!task || !challenge) {
    return {
      title: "任务未找到 · 知行检验",
      topbar: topbarSub("未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这道题</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const prompt = task.spec.prediction_requirement?.prompt || task.spec.title;
  const infoHref = `#/case/${encodeURIComponent(task.case_id)}/${encodeURIComponent(task.task_id)}`;
  return {
    title: `${task.spec.title} · 知行检验`,
    topbar: topbarSub(task.spec.subject || "做题", "#/", infoHref),
    nav: "",
    action: `<div class="action-note"></div><button class="btn btn-primary" type="button" data-action="reveal-answer" data-testid="challenge-reveal">看答案</button>`,
    body: `<section class="challenge-head">
      <p class="eyebrow">${esc(task.spec.challenge_label || task.spec.concept_name)}</p>
      <h1 class="large-title">${esc(prompt)}</h1>
    </section>
    ${problemCard(task)}
    <section class="answer-card">
      ${answerField(task)}
      ${reasonField(task)}
      ${explanationField(task)}
    </section>`,
  };
}

function lockChallenge() {
  // Kept for older cached pages; the current one-step flow calls revealAnswer.
  revealAnswer();
}

function revealAnswer() {
  const challenge = app.challenge;
  if (!challenge) return;
  const task = challenge.task;
  const valueType = task.spec.prediction_requirement?.value_type || "numeric";
  const hasPrediction = valueType === "numeric"
    ? challenge.prediction !== null && challenge.prediction !== undefined && Number.isFinite(Number(challenge.prediction))
    : challenge.prediction !== null && challenge.prediction !== undefined && challenge.prediction !== "";
  if (!hasPrediction) {
    toast("先填一个答案。");
    return;
  }
  if (!challenge.reasoningOption) {
    toast("选一个理由。");
    return;
  }
  challenge.locked = true;
  submitChallenge();
}

function submitChallenge() {
  const challenge = app.challenge;
  if (!challenge || !challenge.locked) return;
  const task = challenge.task;
  const misconception = task.check.reasoning?.misconception_map?.[challenge.reasoningOption] || null;
  const priorCount = priorMisconceptionCount(misconception);
  const response = {
    prediction: challenge.prediction,
    predictionText: challenge.predictionText,
    controls: { ...challenge.controls },
    reasoningOption: challenge.reasoningOption,
    explanation: challenge.explanation || "",
  };
  const result = verifyTask({ pack, task, response, priorMisconceptionCount: priorCount });
  const attemptId = `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const attempt = {
    attemptId,
    taskId: task.task_id,
    caseId: task.case_id,
    conceptId: task.spec.concept_id,
    subject: task.spec.subject,
    title: task.spec.title,
    conceptName: task.spec.concept_name,
    challengeLabel: task.spec.challenge_label,
    conditionKey: task.spec.condition_key || task.check.condition_key || "",
    engine: task.check.engine,
    createdAt: new Date().toISOString(),
    prediction: response.prediction,
    predictionText: response.predictionText,
    controls: response.controls,
    reasoningOption: response.reasoningOption,
    reasoningLabel: result.reasoningLabel,
    explanation: response.explanation,
    priorMisconceptionCount: priorCount,
    ...result,
  };
  attempts.unshift(attempt);
  persistAttempts();
  app.challenge = null;
  navigate(`result/${encodeURIComponent(attemptId)}`);
}

function findAttempt(attemptId) {
  return attempts.find((item) => item.attemptId === attemptId) || null;
}

function resultAction(attempt) {
  const next = attempt.nextTaskId ? taskById(attempt.nextTaskId) : null;
  if (next) {
    return `<a class="btn btn-primary" href="#/challenge/${encodeURIComponent(next.task_id)}">再来一题</a>`;
  }
  return `<a class="btn btn-primary" href="#/">回到首页</a>`;
}

function viewResult(attemptId) {
  const attempt = findAttempt(attemptId);
  if (!attempt) {
    return {
      title: "结果未找到 · 知行检验",
      topbar: topbarSub("结果", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>这条结果不在了</h2><p>可能是在另一个浏览器或清除记录之前生成的。</p><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const task = taskById(attempt.taskId);
  const outcome = attempt.outcome;
  const secure = outcome === "secure";
  const charts = task
    ? task.spec.components.filter((component) => chartTypes.has(component.type)).map((component) => renderChartCard(component, task, attempt.controls)).join("")
    : "";
  const headline = secure
    ? "答对了"
    : outcome === "insufficient_evidence"
      ? "还差一个理由"
      : outcome === "procedural_error"
        ? "思路对，算错了"
        : "差一点";
  const subhead = secure ? "换个条件，再试一次。" : "看看哪里没想对，再试一题。";
  const repair = attempt.repair || {};
  return {
    title: `${headline} · 知行检验`,
    topbar: topbarSub("结果", "#/"),
    nav: "",
    action: resultAction(attempt),
    body: `<section class="result-head">
      <div class="result-mark ${secure ? "good" : "try"}">${secure ? ICONS.check : ICONS.sparkles}</div>
      <p class="eyebrow">${esc(attempt.subject || "")}${attempt.challengeLabel ? ` · ${esc(attempt.challengeLabel)}` : ""}</p>
      <h1 class="large-title">${headline}</h1>
      <p class="subhead">${subhead}</p>
    </section>
    <section class="compare-card">
      <div class="compare-row"><span>你的答案</span><strong>${esc(attempt.userDisplay)}</strong></div>
      <div class="compare-row correct"><span>正确答案</span><strong>${esc(attempt.expectedDisplay)}</strong></div>
    </section>
    ${charts}
    ${!secure && repair.title ? `<section class="explain-card">
      <h2 class="card-title">${esc(repair.title)}</h2>
      <p class="body-text">${esc(repair.microExplanation || attempt.outcomeMessage || "")}</p>
    </section>` : ""}
    <div class="result-links">
      <a class="quiet-link" href="#/diagnosis/${encodeURIComponent(attemptId)}">看详细解释 ${ICONS.chevron}</a>
    </div>`,
  };
}

function plainResultText(attempt) {
  return {
    secure: "这题答对了。换个条件，再试一次。",
    weak_reasoning: "答案对了，但理由还没对上。",
    procedural_error: "思路对，计算或代入差了一点。",
    misconception: "答案和理由都偏了，看看问题出在哪。",
    insufficient_evidence: "没选理由，暂时看不出哪里没懂。",
  }[attempt.outcome] || "";
}

function viewDiagnosis(attemptId) {
  const attempt = findAttempt(attemptId);
  if (!attempt) {
    return {
      title: "解释未找到 · 知行检验",
      topbar: topbarSub("解释", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这条作答</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const secure = attempt.outcome === "secure";
  const next = attempt.nextTaskId ? taskById(attempt.nextTaskId) : null;
  const action = secure
    ? (next ? `<div class="action-note"></div><a class="btn btn-primary" href="#/challenge/${encodeURIComponent(next.task_id)}">再来一题</a>` : "")
    : `<div class="action-note"></div><a class="btn btn-primary" href="#/repair/${encodeURIComponent(attemptId)}">看怎么补</a>`;
  return {
    title: "详细解释 · 知行检验",
    topbar: topbarSub("详细解释", `#/result/${encodeURIComponent(attemptId)}`),
    nav: "",
    action,
    body: `<section class="detail-head">
      <p class="eyebrow">${esc(attempt.subject || "")} · ${esc(shortOutcome(attempt.outcome))}</p>
      <h1 class="large-title">${secure ? "再看一眼" : "哪里没想对"}</h1>
      <p class="subhead">${esc(plainResultText(attempt))}</p>
    </section>
    <section class="compare-card">
      <div class="compare-row"><span>你的答案</span><strong>${esc(attempt.userDisplay)}</strong></div>
      <div class="compare-row correct"><span>正确答案</span><strong>${esc(attempt.expectedDisplay)}</strong></div>
    </section>
    ${attempt.diagnosis?.label && !secure ? `<section class="card">
      <h2 class="card-title">可能卡在这里</h2>
      <p class="body-text">${esc(attempt.diagnosis.label)}</p>
    </section>` : ""}
    <details class="details">
      <summary>算一算</summary>
      <div class="detail-list">${(attempt.truthDisplay || []).map((row) => `<div class="detail-row"><span>${esc(row.label)}</span><strong>${esc(row.value)}</strong></div>`).join("")}</div>
    </details>
    <details class="details">
      <summary>这次是怎么判断的</summary>
      <div class="evidence-lines">${(attempt.diagnosis?.evidence || []).map((line) => `<p>${esc(line)}</p>`).join("")}</div>
    </details>`,
  };
}

function viewRepair(attemptId) {
  const attempt = findAttempt(attemptId);
  if (!attempt) {
    return {
      title: "补充未找到 · 知行检验",
      topbar: topbarSub("补充", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这条作答</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const next = attempt.nextTaskId ? taskById(attempt.nextTaskId) : null;
  const repair = attempt.repair || {};
  const action = next
    ? `<div class="action-note"></div><a class="btn btn-primary" href="#/challenge/${encodeURIComponent(next.task_id)}">再来一题</a>`
    : `<div class="action-note"></div><a class="btn btn-primary" href="#/">回到首页</a>`;
  return {
    title: "补一下 · 知行检验",
    topbar: topbarSub("补一下", `#/diagnosis/${encodeURIComponent(attemptId)}`),
    nav: "",
    action,
    body: `<section class="detail-head">
      <p class="eyebrow">${esc(attempt.subject || "")}</p>
      <h1 class="large-title">${esc(repair.title || "再看看这一步")}</h1>
      <p class="subhead">${esc(repair.microExplanation || "")}</p>
    </section>
    <section class="takeaway-list">
      <div class="takeaway-row"><h2>关键条件</h2><p>${esc(repair.keyCondition || "")}</p></div>
      <div class="takeaway-row"><h2>对照</h2><p>${esc(repair.contrast || "")}</p></div>
      <div class="takeaway-row"><h2>反例</h2><p>${esc(repair.counterexample || "")}</p></div>
      <div class="takeaway-row"><h2>想一想</h2><p>${esc(repair.followupQuestion || "")}</p></div>
    </section>`,
  };
}

function orbitPositions(count) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (-90 + (360 * index) / count) * Math.PI / 180;
    return {
      x: 50 + 36 * Math.cos(angle),
      y: 50 + 32 * Math.sin(angle),
    };
  });
}

function conceptTabs(activeId) {
  return webCases().map(({ concept, caseItem }) => {
    const active = caseItem.concept_id === activeId;
    return `<a class="segment ${active ? "active" : ""}" href="#/map/${encodeURIComponent(caseItem.concept_id)}" role="tab" aria-selected="${active}">${esc(concept.short_name)}</a>`;
  }).join("");
}

function viewMap() {
  const conceptId = app.mapConceptId || webCases()[0]?.caseItem.concept_id;
  const caseEntry = webCases().find(({ caseItem }) => caseItem.concept_id === conceptId) || webCases()[0];
  if (!caseEntry) {
    return { title: "地图 · 知行检验", topbar: topbarBrand(), nav: bottomNav("map"), action: "", body: `<div class="empty-state"><h2>还没有地图</h2></div>` };
  }
  const concept = caseEntry.concept;
  const availableKeys = new Set(
    pack.tasks.filter((task) => task.spec.concept_id === conceptId).map((task) => task.spec.condition_key),
  );
  const conditions = (concept.conditions || []).filter((condition) => availableKeys.has(condition.key));
  const summary = conditions.map((condition) => {
    const items = attemptsForCondition(conceptId, condition.key);
    const latest = items[0];
    const tone = !latest ? "none" : latest.outcome === "secure" ? "verified" : latest.outcome === "insufficient_evidence" ? "insufficient" : "gap";
    const label = !latest ? "还没做" : latest.outcome === "secure" ? "会了" : latest.outcome === "insufficient_evidence" ? "还差一句" : "再练";
    return { condition, items, latest, tone, label };
  });
  const done = summary.filter((row) => row.latest?.outcome === "secure").length;
  const pending = summary.length - done;
  const preferred = app.mapConditionKey ? summary.find((row) => row.condition.key === app.mapConditionKey) : null;
  const recent = summary
    .filter((row) => row.items.length)
    .sort((a, b) => String(b.items[0]?.createdAt || "").localeCompare(String(a.items[0]?.createdAt || "")))[0];
  const selected = preferred || recent || summary[0];
  const selectedAttempts = selected?.items || [];
  return {
    title: "地图 · 知行检验",
    topbar: topbarBrand(),
    nav: bottomNav("map"),
    action: "",
    body: `<section class="home-head">
      <h1 class="large-title">地图</h1>
      <p class="subhead">哪些会了，哪些还要再练。</p>
    </section>
    <div class="segmented" role="tablist" aria-label="学科">${conceptTabs(conceptId)}</div>
    <section class="map-summary-card">
      <p class="eyebrow">${esc(caseEntry.caseItem.subject)}</p>
      <h2>${esc(concept.name)}</h2>
      <p class="map-count">会了 ${done} 个条件${pending ? `，还要练 ${pending} 个` : "。"}</p>
    </section>
    <section class="section">
      <div class="condition-list">
        ${summary.map((row) => `<button class="condition-row ${row.tone} ${selected?.condition.key === row.condition.key ? "selected" : ""}" type="button" data-action="select-condition" data-condition="${esc(row.condition.key)}" aria-pressed="${selected?.condition.key === row.condition.key}">
          <span class="condition-mark">${row.latest?.outcome === "secure" ? ICONS.check : ""}</span>
          <span class="condition-copy"><span class="condition-title">${esc(row.condition.label)}</span><span class="condition-sub">${esc(row.label)}${row.items.length ? ` · 做过 ${row.items.length} 次` : ""}</span></span>
          ${ICONS.chevron}
        </button>`).join("")}
      </div>
    </section>
    ${selected ? `<section class="section condition-detail">
      <div class="section-head"><h2>${esc(selected.condition.label)}</h2><span class="section-note">${selectedAttempts.length} 次</span></div>
      <p class="subhead">${esc(selected.condition.description || "")}</p>
      ${selectedAttempts.length
        ? `<div class="attempt-list">${selectedAttempts.map((item) => `<a class="attempt-row" href="#/result/${encodeURIComponent(item.attemptId)}">
          <span class="attempt-status ${outcomeTone(item.outcome)}">${esc(shortOutcome(item.outcome))}</span>
          <span class="attempt-copy"><strong>${esc(item.title)}</strong><span>${esc(formatDate(item.createdAt))} · 你的答案 ${esc(item.userDisplay)}，正确答案 ${esc(item.expectedDisplay)}</span></span>
          ${ICONS.chevron}
        </a>`).join("")}</div>`
        : `<div class="empty-inline">这个条件还没做过。</div>`}
    </section>` : ""}`,
  };
}

function viewHistory() {
  const list = attempts.length
    ? `<div class="attempt-list">${attempts.map((item) => `<a class="attempt-row" href="#/result/${encodeURIComponent(item.attemptId)}">
        <span class="attempt-status ${outcomeTone(item.outcome)}">${esc(shortOutcome(item.outcome))}</span>
        <span class="attempt-copy"><strong>${esc(item.title)}</strong><span>你的答案 ${esc(item.userDisplay)}，正确答案 ${esc(item.expectedDisplay)}</span><span>${esc(formatDate(item.createdAt))}${item.challengeLabel ? ` · ${esc(item.challengeLabel)}` : ""}</span></span>
        ${ICONS.chevron}
      </a>`).join("")}</div>`
    : `<div class="empty-state">
        <h2>还没有做过题</h2>
        <p>做过的题会保存在这台设备上。</p>
        <a class="btn btn-primary" href="#/">开始练习</a>
      </div>`;
  return {
    title: "记录 · 知行检验",
    topbar: topbarBrand(),
    nav: bottomNav("history"),
    action: "",
    body: `<section class="home-head">
      <h1 class="large-title">记录</h1>
      <p class="subhead">做过的题都在这儿。</p>
    </section>
    ${list}`,
  };
}

function viewSettings() {
  const installButton = installPrompt
    ? `<button class="settings-action" type="button" data-action="install" data-testid="install-pwa">${ICONS.download}<span>添加到主屏幕</span></button>`
    : "";
  return {
    title: "设置 · 知行检验",
    topbar: topbarBrand(),
    nav: bottomNav("settings"),
    action: "",
    body: `<section class="home-head">
      <h1 class="large-title">设置</h1>
      <p class="subhead">离线体验版，随时可以开始。</p>
    </section>
    <section class="settings-section">
      <h2>本机记录</h2>
      <div class="settings-group">
        <div class="settings-row"><strong>${attempts.length} 条记录</strong><span>只存在这台设备上</span></div>
        <button class="settings-action danger" type="button" data-action="clear-records" data-testid="clear-records">清除本机记录</button>
      </div>
    </section>
    <section class="settings-section">
      <h2>分享</h2>
      <div class="settings-group">
        ${installButton}
        <button class="settings-action" type="button" data-action="share">${ICONS.share}<span>分享这个网站</span></button>
      </div>
    </section>
    <section class="settings-section">
      <h2>在手机上打开</h2>
      <div class="settings-group">
        <div class="qr-card">
          <img class="site-qr" src="./icons/site-qr.png" alt="知行检验 Web 体验版二维码" />
          <div><strong>手机扫码</strong><span>也可以把链接直接发到飞书或微信。</span><code>https://yeto0620.github.io/zhixing-check/</code></div>
        </div>
      </div>
    </section>
    <section class="settings-section">
      <h2>Android 版</h2>
      <div class="settings-group">
        <a class="settings-action" href="${ANDROID_RELEASE_URL}" target="_blank" rel="noreferrer">${ICONS.download}<span>下载 Android Beta</span></a>
      </div>
    </section>
    <section class="settings-section">
      <h2>关于</h2>
      <div class="settings-group settings-about">
        <p>这是演示版：4 个主题、8 道离线题，不调用 AI，也不连接后端。</p>
        <details class="details">
          <summary>完整版和边界</summary>
          <div class="details-body">
            <p>完整 Android 版有五个学科、编程题、实时新材料、OCR/PDF 和本地 Qwen 模型。网页版不会替代完整产品。</p>
            <p>版本：${WEB_VERSION} · 2026-12-23</p>
            <p>团队：知行团队。</p>
          </div>
        </details>
      </div>
    </section>`,
  };
}

function animateMotion(button) {
  const wrapper = button.closest("[data-motion]");
  if (!wrapper || wrapper.dataset.static === "true" || wrapper.dataset.playing === "true") return;
  const block = wrapper.querySelector("[data-motion-block]");
  const caption = wrapper.querySelector("[data-motion-caption]");
  if (!block) return;
  const v0 = Number(wrapper.dataset.v0 || 0);
  const a = Number(wrapper.dataset.a || 0);
  const duration = Number(wrapper.dataset.duration || 1) || 1;
  const minX = Number(wrapper.dataset.xmin || 0);
  const maxX = Number(wrapper.dataset.xmax || 0);
  const left = Number(wrapper.dataset.pxLeft || 100);
  const right = Number(wrapper.dataset.pxRight || 300);
  const span = maxX - minX;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const normalize = (x) => {
    if (Math.abs(span) < 1e-9) return (left + right) / 2;
    return left + ((x - minX) / span) * (right - left);
  };
  const setPosition = (t) => {
    const x = v0 * t + 0.5 * a * t * t;
    const center = normalize(x);
    block.setAttribute("transform", `translate(${center - 30}, 58)`);
    if (caption) caption.textContent = `t = ${t.toFixed(2)} s`;
  };
  if (reduced) {
    setPosition(duration);
    button.textContent = "已显示末位置";
    return;
  }
  wrapper.dataset.playing = "true";
  button.disabled = true;
  const start = performance.now();
  const run = (now) => {
    if (!wrapper.isConnected) return;
    const elapsed = Math.min((now - start) / 1000, duration);
    setPosition(elapsed);
    if (elapsed < duration) {
      window.requestAnimationFrame(run);
    } else {
      wrapper.dataset.playing = "false";
      button.disabled = false;
      button.textContent = "↻ 重播运动";
    }
  };
  window.requestAnimationFrame(run);
}

function syncChoiceGroup(name) {
  document.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.closest("label")?.classList.toggle("selected", input.checked);
  });
}

function handleClick(event) {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  if (action === "reveal-answer") {
    event.preventDefault();
    revealAnswer();
  } else if (action === "lock-challenge") {
    event.preventDefault();
    lockChallenge();
  } else if (action === "submit-challenge") {
    event.preventDefault();
    submitChallenge();
  } else if (action === "select-condition") {
    event.preventDefault();
    app.mapConditionKey = target.dataset.condition || null;
    renderCurrent({ preserveScroll: true });
  } else if (action === "play-motion") {
    event.preventDefault();
    animateMotion(target);
  } else if (action === "clear-records") {
    event.preventDefault();
    if (!window.confirm("清除当前浏览器里的全部检验记录？此操作无法恢复。")) return;
    attempts = [];
    persistAttempts();
    renderCurrent({ preserveScroll: true });
    toast("本机记录已清除。");
  } else if (action === "share") {
    event.preventDefault();
    shareSite();
  } else if (action === "install") {
    event.preventDefault();
    installSite();
  }
}

function handleChange(event) {
  const challenge = app.challenge;
  if (!challenge) return;
  const target = event.target;
  if (target.name === "prediction" && target.type === "radio") {
    challenge.prediction = target.value;
    challenge.predictionText = optionLabel(challenge.task, challenge.task.spec.prediction_requirement.component_id, target.value);
    syncChoiceGroup("prediction");
  } else if (target.name === "reasoning" && target.type === "radio") {
    challenge.reasoningOption = target.value;
    syncChoiceGroup("reasoning");
  } else if (target.id === "prediction-input") {
    challenge.predictionText = target.value;
    const parsed = Number(target.value);
    challenge.prediction = target.value.trim() === "" || !Number.isFinite(parsed) ? null : parsed;
  } else if (target.id === "explanation-input") {
    challenge.explanation = target.value;
  }
}

function handleInput(event) {
  const challenge = app.challenge;
  if (!challenge) return;
  const target = event.target;
  if (target.dataset.controlKey) {
    const key = target.dataset.controlKey;
    const value = Number(target.value);
    challenge.controls[key] = value;
    const output = document.querySelector(`[data-control-output="${CSS.escape(key)}"]`);
    if (output) {
      const component = challenge.task.spec.components.find((item) => item.type === "parameter_sliders");
      const parameter = component?.props?.parameters?.find((item) => item.key === key);
      output.textContent = `${format(value, 3)}${parameter?.unit ? ` ${parameter.unit}` : ""}`;
    }
  } else if (target.id === "prediction-input") {
    challenge.predictionText = target.value;
    const parsed = Number(target.value);
    challenge.prediction = target.value.trim() === "" || !Number.isFinite(parsed) ? null : parsed;
  } else if (target.id === "explanation-input") {
    challenge.explanation = target.value;
  }
}

async function shareSite() {
  const shareData = {
    title: "知行检验 · 先猜再看答案",
    text: "选一道题，先猜，再看答案。做完还能再练一题。",
    url: window.location.href.split("#")[0],
  };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareData.url);
      toast("链接已复制，可以发到飞书或微信。");
    } else {
      toast(shareData.url);
    }
  } catch {
    // User dismissed the share sheet; that is not an error.
  }
}

async function installSite() {
  if (!installPrompt) {
    toast("当前浏览器可通过菜单“添加到主屏幕”。");
    return;
  }
  installPrompt.prompt();
  try {
    await installPrompt.userChoice;
  } finally {
    installPrompt = null;
  }
}

async function init() {
  try {
    const response = await fetch(PACK_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    pack = await response.json();
  } catch (error) {
    els.view.innerHTML = `<div class="empty-state"><h2>离线任务加载失败</h2><p>请通过 HTTP/HTTPS 打开页面，或检查 data/offline_pack.json 是否已发布。本页面不使用 file:// 直接加载。</p></div>`;
    return;
  }
  attempts = readAttempts();
  window.addEventListener("hashchange", () => {
    const route = routeFromHash();
    if (route.name !== "challenge") app.challenge = null;
    if (route.name !== "map") app.mapConditionKey = null;
    window.scrollTo(0, 0);
    renderCurrent();
  });
  document.addEventListener("click", handleClick);
  document.addEventListener("change", handleChange);
  document.addEventListener("input", handleInput);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    if (routeFromHash().name === "settings") renderCurrent({ preserveScroll: true });
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    toast("已添加到主屏幕。");
  });
  if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
    navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch(() => {});
  }
  const route = routeFromHash();
  if (route.name === "map" && !app.mapConceptId) {
    app.mapConceptId = pack.cases[0]?.concept_id || null;
  }
  renderCurrent();
}

init();
