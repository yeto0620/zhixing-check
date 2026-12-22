import { format } from "./solvers.js";
import { verifyTask } from "./engine.js";
import { chartForComponent } from "./charts.js";

const STORAGE_KEY = "zhixing.web.attempts.v1";
const PACK_URL = new URL("../data/offline_pack.json", import.meta.url);
const WEB_VERSION = "Web 体验版 1.0";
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
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.2 12 4l8.5 7.2v8.3h-5.2v-5.2h-6.6v5.2H3.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.6 8.6 4l6.8 2.6L20.5 4v13.4L15.4 20l-6.8-2.6L3.5 20z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.6 4v13.4M15.4 6.6V20" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  history: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 12a7.8 7.8 0 1 0 2.4-5.6M4.2 4.6v4.8h4.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8v4.8l3.2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.1a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 13.8a7.5 7.5 0 0 0 0-3.6l1.6-1.2-1.9-3.3-1.9.8a7.2 7.2 0 0 0-3.1-1.8L13.7 3h-3.4l-.4 1.7a7.2 7.2 0 0 0-3.1 1.8l-1.9-.8-1.9 3.3 1.6 1.2a7.5 7.5 0 0 0 0 3.6l-1.6 1.2 1.9 3.3 1.9-.8a7.2 7.2 0 0 0 3.1 1.8L10.3 21h3.4l.4-1.7a7.2 7.2 0 0 0 3.1-1.8l1.9.8 1.9-3.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5 9 12l6.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10" width="13" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 10V7.8a3.5 3.5 0 0 1 7 0V10" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  share: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="18" cy="18.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m8.2 10.8 7.5-4.1M8.2 13.2l7.5 4.1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`,
  download: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8v11.3M7.7 11l4.3 4.3 4.3-4.3M4.5 20.2h15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" fill="currentColor"/></svg>`,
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
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#FBF8F1" stroke="#10211E" stroke-width="3"/><path d="M19.5 32.5 28 41l17-19" fill="none" stroke="#B4563C" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="43.5" cy="44.5" r="3" fill="#E28B63"/></svg>`;
}

function orbitArt() {
  return `<svg class="orbit-art" viewBox="0 0 180 180" aria-hidden="true">
    <circle cx="92" cy="90" r="76" fill="#E8E1D4" opacity=".82"/>
    <circle cx="92" cy="90" r="62" fill="none" stroke="#CFC7B8" stroke-width="2"/>
    <circle cx="92" cy="90" r="45" fill="none" stroke="#D8D1C2" stroke-width="2"/>
    <path d="M31 92h122M92 16v148M47 49l89 84M137 48 48 133" stroke="#D9D2C3" stroke-width="2"/>
    <circle cx="92" cy="90" r="8" fill="#10211E"/>
    <circle cx="64" cy="49" r="8" fill="#1C5C4E"/>
    <circle cx="144" cy="78" r="8" fill="#B4563C"/>
    <circle cx="91" cy="148" r="8" fill="#1C5C4E"/>
    <circle cx="64" cy="49" r="20" fill="#D6E4DE" opacity=".45"/>
    <circle cx="144" cy="78" r="20" fill="#F1E6DE" opacity=".85"/>
  </svg>`;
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
    secure: "当前情境已验证",
    insufficient_evidence: "证据不足",
    weak_reasoning: "答案正确但依据不充分",
    procedural_error: "过程有偏差",
    misconception: "发现具体误区",
  }[outcome] || "验证结果";
}

function statusLabel(attempt) {
  if (attempt.outcome === "secure") return "已验证";
  if (attempt.diagnosis?.status === "confirmed") return "重复证据";
  if (attempt.diagnosis?.status === "insufficient") return "证据不足";
  return "待复核假设";
}

function caseProgress(caseId) {
  const item = caseById(caseId);
  if (!item) return { tone: "none", label: "未开始" };
  const primary = latestAttempt(item.primary_task_id);
  const retest = latestAttempt(item.retest_task_id);
  const primarySecure = primary?.outcome === "secure";
  const retestSecure = retest?.outcome === "secure";
  if (primarySecure && retestSecure) return { tone: "verified", label: "已完成" };
  if (primarySecure) return { tone: "warn", label: "待复测" };
  if (primary || retest) return { tone: "gap", label: "待修复" };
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
  return `<a class="${classes}" href="${href}" ${active === key ? 'aria-current="page"' : ""}><span class="nav-icon">${ICONS[key]}</span><span>${label}</span></a>`;
}

function bottomNav(active) {
  return [
    navItem(active, "home", "#/", "检验"),
    navItem(active, "map", "#/map", "地图"),
    navItem(active, "history", "#/history", "记录"),
    navItem(active, "settings", "#/settings", "设置"),
  ].join("");
}

function topbarBrand() {
  return `<a class="brand" href="#/" aria-label="知行检验首页">${logoMark(42)}<span class="wordmark"><strong>知行检验</strong><small>ZHIXING CHECK</small></span></a><span class="top-chip">Web 体验版</span>`;
}

function topbarTitle(title, chip = "离线缓存") {
  return `<div class="page-heading"><h1 class="page-title">${esc(title)}</h1></div><span class="top-chip">${esc(chip)}</span>`;
}

function topbarSub(title, backTo, chip = "离线缓存") {
  return `<a class="back-button" href="${backTo}" aria-label="返回">${ICONS.arrow}</a><div class="subheading"><h1 class="sub-title">${esc(title)}</h1></div><span class="top-chip">${esc(chip)}</span>`;
}

function renderChrome(view) {
  els.topbar.innerHTML = view.topbar;
  els.view.innerHTML = view.body;
  els.nav.innerHTML = view.nav || "";
  els.nav.hidden = !view.nav;
  els.action.innerHTML = view.action || "";
  els.action.hidden = !view.action;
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
      return viewCase(route.args[0]);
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
  const cards = webCases().map(({ caseItem, concept }) => {
    const progress = caseProgress(caseItem.case_id);
    const done = caseCompletedTasks(caseItem.case_id);
    const primary = taskById(caseItem.primary_task_id);
    const retest = taskById(caseItem.retest_task_id);
    return `<a class="case-card" href="#/case/${encodeURIComponent(caseItem.case_id)}" data-testid="case-${caseItem.case_id}">
      <div class="case-card-top"><span class="subject-tag">${esc(caseItem.subject)}</span><span class="status-pill ${progress.tone}">${esc(progress.label)}</span></div>
      <h3 class="case-title">${esc(caseItem.title)}</h3>
      <p class="case-desc">${esc(caseItem.description)}</p>
      <div class="case-meta"><span>${esc(primary?.spec.challenge_label || "")}</span><span>→</span><span>${esc(retest?.spec.challenge_label || "")}</span><span class="meta-progress">${done}/2 已验证</span></div>
    </a>`;
  }).join("");

  const wrong = attempts.filter((item) => item.outcome !== "secure" && item.misconceptionId).slice(0, 3);
  const recent = attempts.slice(0, 2);
  const progressBlock = attempts.length
    ? `<section class="section">
        <div class="section-head"><div><h2>继续刚才的检验</h2><p class="section-sub">条件证据会留在本机；换设备不会同步。</p></div><a class="quiet-link" href="#/map">看地图 ${ICONS.chevron}</a></div>
        <div class="mini-stats">
          <div><strong>${attempts.length}</strong><span>作答记录</span></div>
          <div><strong>${attempts.filter((item) => item.outcome === "secure").length}</strong><span>已验证</span></div>
          <div><strong>${new Set(attempts.filter((item) => item.misconceptionId).map((item) => item.misconceptionId)).size}</strong><span>待复核误区</span></div>
        </div>
        ${recent.map((item) => `<a class="recent-card" href="#/result/${encodeURIComponent(item.attemptId)}"><div><span class="status-pill ${outcomeTone(item.outcome)}">${esc(shortOutcome(item.outcome))}</span><span class="recent-date">${esc(formatDate(item.createdAt))}</span></div><strong>${esc(item.title)}</strong></a>`).join("")}
      </section>`
    : "";

  const bugsBlock = wrong.length
    ? `<section class="section">
        <div class="section-head"><h2>待验证的认知漏洞</h2><a class="quiet-link" href="#/map">查看</a></div>
        <p class="section-sub">记录的是条件，而不是掌握百分比</p>
        <div class="misconception-list">${wrong.map((item) => `<div class="misconception-row"><span class="dot coral"></span><div><strong>${esc(item.outcomeLabel)}</strong><small>${esc(item.title)}</small></div></div>`).join("")}</div>
      </section>`
    : "";

  return {
    title: "知行检验 · 看懂，不等于会用",
    topbar: topbarBrand(),
    nav: bottomNav("home"),
    action: "",
    body: `<section class="hero">
      <div class="hero-copy">
        <p class="kicker">AI 学习 · 迁移检验</p>
        <h1 class="display">看懂，<br>不等于会用。</h1>
        <p class="lead">不再只给你答案。先改变条件，再让你预测、操作、验证，看看知识是否真的能被你带走。</p>
      </div>
      <div class="hero-visual">${orbitArt()}</div>
    </section>
    <button class="btn btn-primary btn-hero" type="button" data-action="scroll-cases">开始一次知识检验</button>
    <div class="notice-card">
      <div class="notice-title"><span class="dot coral"></span><strong>离线体验已就绪</strong></div>
      <p>本网页使用 4 学科、8 个已通过确定性检查的缓存任务，<strong>不调用 AI 模型</strong>，也不把输入发到服务器。完整实时功能在 Android 客户端。</p>
      <a class="quiet-link" href="#/settings">了解 Web 体验版 ${ICONS.chevron}</a>
    </div>
    ${progressBlock}
    <section class="section" id="case-list">
      <div class="section-head"><div><h2>选择刚刚看懂的材料</h2><p class="section-sub">先锁定预测，再看图形和独立结果。</p></div></div>
      <div class="case-list">${cards}</div>
    </section>
    ${bugsBlock}
    <footer class="page-footer">知行团队 · ${WEB_VERSION} · 2026</footer>`,
  };
}

function viewCase(caseId) {
  const item = caseById(caseId);
  if (!item) {
    return {
      title: "案例未找到 · 知行检验",
      topbar: topbarSub("案例未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这个离线案例</h2><p>回到首页重新选择一个刚刚看懂的材料。</p><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const knowledge = item.knowledge;
  const variables = Object.entries(knowledge.variables || {})
    .map(([key, value]) => `<span class="variable-chip">${esc(VARIABLE_LABELS[key] || key)} <strong>${esc(displayVariable(value))}</strong></span>`)
    .join("");
  const misconceptions = (knowledge.likely_misconceptions || [])
    .map((item) => `<li><strong>${esc(item.label)}</strong><span>${esc(item.description)}</span></li>`)
    .join("");

  return {
    title: `${item.title} · 知行检验`,
    topbar: topbarSub("确认知识", "#/"),
    nav: "",
    action: `<div class="action-note">离线案例为只读；确认后开始同一条检验路径。</div><a class="btn btn-primary" href="#/plan/${encodeURIComponent(item.case_id)}">确认并查看检验路径</a>`,
    body: `<section class="page-intro">
      <p class="kicker">${esc(item.subject)} · ${esc(knowledge.concept_name)}</p>
      <h1 class="page-display">${esc(item.title)}</h1>
      <p class="lead">系统先把材料理解为一张可检查的知识卡。离线演示为只读，避免现场识别误差干扰检验；实时模式可以修改条件和变量。</p>
    </section>
    <article class="knowledge-card">
      <div class="card-heading"><div><p class="eyebrow">知识卡</p><h2>${esc(knowledge.title)}</h2></div><span class="status-pill verified">已预检</span></div>
      <div class="knowledge-section"><h3>已知条件</h3><ul class="plain-list">${(knowledge.known_conditions || []).map((text) => `<li>${esc(text)}</li>`).join("")}</ul></div>
      <div class="knowledge-section"><h3>目标结论</h3><p>${esc(knowledge.target_conclusion)}</p></div>
      <div class="knowledge-section"><h3>适用边界与隐含假设</h3><ul class="plain-list">${[...(knowledge.scope_conditions || []), ...(knowledge.implicit_assumptions || [])].map((text) => `<li>${esc(text)}</li>`).join("")}</ul></div>
      <div class="knowledge-section"><h3>变量</h3><div class="chip-wrap">${variables || `<span class="muted">未抽取到数值变量</span>`}</div></div>
      ${misconceptions ? `<div class="knowledge-section"><h3>可能需要在挑战中特别检验的误区</h3><ul class="misconception-candidates">${misconceptions}</ul></div>` : ""}
    </article>
    <p class="case-note">这一步不是答题。它只表示：系统愿意在生成挑战前，把条件及其边界摊开给你确认。</p>`,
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
      body: `<div class="empty-state"><h2>没有找到这个检验路径</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const primary = taskById(item.primary_task_id);
  const retest = taskById(item.retest_task_id);
  const primaryAttempt = latestAttempt(item.primary_task_id);
  const retestAttempt = latestAttempt(item.retest_task_id);
  const primarySecure = primaryAttempt?.outcome === "secure";
  const retestSecure = retestAttempt?.outcome === "secure";

  let recommended = primary;
  let cta = "开始第一道挑战";
  if (primarySecure && !retestSecure && retest) {
    recommended = retest;
    cta = "继续复测";
  } else if (primarySecure && retestSecure && primary) {
    recommended = primary;
    cta = "再练一次";
  }

  const stepCard = (task, index, allowed) => {
    if (!task) return "";
    const attempt = latestAttempt(task.task_id);
    const status = attempt?.outcome === "secure" ? "已验证" : attempt ? "待复核" : "未开始";
    const tone = attempt?.outcome === "secure" ? "verified" : attempt ? "warn" : "none";
    return `<article class="plan-step">
      <div class="step-index">${String(index).padStart(2, "0")}</div>
      <div class="step-body">
        <div class="step-top"><span class="subject-tag">${esc(task.spec.challenge_label)}</span><span class="status-pill ${tone}">${status}</span></div>
        <h2>${esc(task.spec.title)}</h2>
        <p>${esc(task.spec.condition_label || task.spec.challenge_label)} · ${esc(task.spec.learning_objective || "")}</p>
        ${allowed ? `<a class="quiet-link" href="#/challenge/${encodeURIComponent(task.task_id)}">进入本步 ${ICONS.chevron}</a>` : `<span class="locked-note">完成第一道后进入</span>`}
      </div>
    </article>`;
  };

  return {
    title: "检验路径 · 知行检验",
    topbar: topbarSub("检验路径", `#/case/${encodeURIComponent(item.case_id)}`),
    nav: "",
    action: `<div class="action-note">先预测，锁定后才揭示受力图、函数图像、阶跃响应或供需曲线。</div><a class="btn btn-primary" href="#/challenge/${encodeURIComponent(recommended.task_id)}">${cta}</a>`,
    body: `<section class="page-intro">
      <p class="kicker">${esc(item.subject)}</p>
      <h1 class="page-display">${esc(item.title)}</h1>
      <p class="lead">${esc(item.description)}</p>
    </section>
    <div class="path-rule"><span class="dot verdigris"></span><span>先做适用条件变化，再用一个表现或情境复测；系统不把“记住上一题答案”当作迁移。</span></div>
    <div class="plan-steps">${stepCard(primary, 1, true)}${stepCard(retest, 2, primarySecure)}</div>`,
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

function viewChallenge(taskId) {
  const task = taskById(taskId);
  const challenge = ensureChallenge(taskId);
  if (!task || !challenge) {
    return {
      title: "挑战未找到 · 知行检验",
      topbar: topbarSub("挑战未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这个任务</h2><p>它可能不在当前离线演示包中。</p><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const item = caseForTask(task);
  const sections = task.spec.components.map((component) => renderChallengeSection(component, task)).join("");
  const locked = challenge.locked;
  const note = locked ? "参数已冻结。查看图形后提交验证。" : "先填写预测并选择依据，再锁定；锁定后参数冻结。";
  const button = locked
    ? `<button class="btn btn-primary" type="button" data-action="submit-challenge" data-testid="challenge-submit">提交验证</button>`
    : `<button class="btn btn-primary" type="button" data-action="lock-challenge" data-testid="challenge-lock">锁定预测</button>`;
  return {
    title: `${task.spec.title} · 知行检验`,
    topbar: topbarSub("挑战", `#/plan/${encodeURIComponent(task.case_id)}`),
    nav: "",
    action: `<div class="action-note">${note}</div>${button}`,
    body: `<section class="challenge-intro">
      <p class="kicker">${esc(task.spec.challenge_label)} · ${esc(task.spec.concept_name)}</p>
      <h1 class="challenge-title">${esc(task.spec.title)}</h1>
      <div class="challenge-progress"><span class="progress-step ${locked ? "done" : "active"}">01 预测与依据</span><span class="progress-line"></span><span class="progress-step ${locked ? "active" : ""}">02 锁定后验证</span></div>
    </section>
    ${item ? `<div class="challenge-meta">离线缓存 · ${esc(item.subject)}${task.spec.condition_label ? ` · ${esc(task.spec.condition_label)}` : ""}</div>` : ""}
    <div class="challenge-sections" ${locked ? 'data-revealed="true"' : ""}>
      ${sections}
    </div>`,
  };
}

function lockChallenge() {
  const challenge = app.challenge;
  if (!challenge) return;
  const task = challenge.task;
  const valueType = task.spec.prediction_requirement?.value_type || "numeric";
  const hasPrediction = valueType === "numeric"
    ? challenge.prediction !== null && challenge.prediction !== undefined && Number.isFinite(Number(challenge.prediction))
    : challenge.prediction !== null && challenge.prediction !== undefined && challenge.prediction !== "";
  if (!hasPrediction) {
    toast("请先填写你的预测，再锁定。");
    return;
  }
  if (!challenge.reasoningOption) {
    toast("请先选择你的依据，再锁定。");
    return;
  }
  challenge.locked = true;
  renderCurrent();
  window.requestAnimationFrame(() => {
    const firstChart = els.view.querySelector(".chart-card");
    if (firstChart) {
      window.requestAnimationFrame(() => firstChart.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  });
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
  if (attempt.outcome === "secure") {
    if (next) {
      return `<div class="action-note">换一个表现或情境再检验。</div><a class="btn btn-primary" href="#/challenge/${encodeURIComponent(next.task_id)}">继续换情境</a>`;
    }
    return `<div class="action-note">这张条件证据已经记下。</div><a class="btn btn-primary" href="#/map/${encodeURIComponent(attempt.conceptId)}">回到地图</a>`;
  }
  return `<div class="action-note">先看看这次预测、依据和独立结果之间的关系。</div><a class="btn btn-primary" href="#/diagnosis/${encodeURIComponent(attempt.attemptId)}">查看认知诊断</a>`;
}

function viewResult(attemptId) {
  const attempt = findAttempt(attemptId);
  if (!attempt) {
    return {
      title: "结果未找到 · 知行检验",
      topbar: topbarSub("结果未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>这条结果不在本机记录里</h2><p>它可能是在另一个浏览器或清除记录之前生成的。</p><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const task = taskById(attempt.taskId);
  const outcome = attempt.outcome;
  const afterVerifyCharts = task
    ? task.spec.components
        .filter((component) => chartTypes.has(component.type) && component.visibility === "after_verify")
        .map((component) => renderChartCard(component, task, attempt.controls))
        .join("")
    : "";
  const tone = outcomeTone(outcome);
  const title = outcome === "secure" ? "当前情境已验证" : attempt.outcomeLabel;
  const next = attempt.nextTaskId ? taskById(attempt.nextTaskId) : null;

  return {
    title: `${title} · 知行检验`,
    topbar: topbarSub("验证结果", `#/plan/${encodeURIComponent(attempt.caseId)}`),
    nav: "",
    action: resultAction(attempt),
    body: `<section class="result-intro">
      <div class="chip-row"><span class="status-pill ${tone}">${esc(shortOutcome(outcome))}</span><span class="status-pill neutral">独立检查器</span></div>
      <h1 class="page-display">${esc(title)}</h1>
      <p class="lead">${esc(attempt.outcomeMessage)}</p>
    </section>
    ${afterVerifyCharts}
    <section class="compare-card">
      <div class="compare-grid">
        <div><span>你的预测</span><strong>${esc(attempt.userDisplay)}</strong></div>
        <div><span>独立检查器期望</span><strong>${esc(attempt.expectedDisplay)}</strong></div>
      </div>
      <div class="truth-list">${(attempt.truthDisplay || []).map((row) => `<div class="truth-row"><span>${esc(row.label)}</span><strong>${esc(row.value)}</strong></div>`).join("")}</div>
      <div class="verification-note"><span class="dot ${tone === "verified" ? "verdigris" : "coral"}"></span><span>${esc(attempt.verificationNote || "预测与依据由离线确定性检查器校验；不是模型判断。")}</span></div>
    </section>
    <section class="result-diagnosis">
      <div class="section-head"><h2>本次证据</h2><span class="status-pill ${tone}">${esc(statusLabel(attempt))}</span></div>
      <p>${esc(attempt.outcomeLabel)}</p>
      <p class="subtle">${esc(attempt.diagnosis?.misconceptionId ? "这次结果只作为待复核假设；重复出现才会成为更多证据。" : (outcome === "secure" ? "一次成功只说明这个条件下的一次证据。" : "系统不会用一个标签替代下次验证。"))}</p>
    </section>
    <div class="result-secondary">
      <a class="btn btn-secondary" href="#/diagnosis/${encodeURIComponent(attemptId)}">查看认知诊断</a>
      ${next && outcome !== "secure" ? `<a class="btn btn-secondary" href="#/challenge/${encodeURIComponent(next.task_id)}">直接复测</a>` : `<a class="btn btn-secondary" href="#/map/${encodeURIComponent(attempt.conceptId)}">回到地图</a>`}
    </div>`,
  };
}

function viewDiagnosis(attemptId) {
  const attempt = findAttempt(attemptId);
  if (!attempt) {
    return {
      title: "诊断未找到 · 知行检验",
      topbar: topbarSub("诊断未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这条诊断</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const tone = outcomeTone(attempt.outcome);
  const isSecure = attempt.outcome === "secure";
  const title = isSecure ? "这一步，<br>你把它带走了。" : attempt.outcome === "insufficient_evidence" ? "先别急着下结论，<br>把依据补齐。" : "不是“你不会”，<br>是“这里还没带走”。";
  const next = attempt.nextTaskId ? taskById(attempt.nextTaskId) : null;
  const action = isSecure
    ? (next ? `<a class="btn btn-primary" href="#/challenge/${encodeURIComponent(next.task_id)}">继续换情境</a>` : `<a class="btn btn-primary" href="#/map/${encodeURIComponent(attempt.conceptId)}">回到地图</a>`)
    : `<a class="btn btn-primary" href="#/repair/${encodeURIComponent(attemptId)}">查看针对性修复</a>`;
  return {
    title: "认知诊断 · 知行检验",
    topbar: topbarSub("认知诊断", `#/result/${encodeURIComponent(attemptId)}`),
    nav: "",
    action: `<div class="action-note">${isSecure ? "不是永久标签，只是一条已验证的条件证据。" : "先修复条件边界，再用一个陌生情境复测。"}</div>${action}`,
    body: `<section class="diagnosis-intro">
      <div class="chip-row"><span class="status-pill ${tone}">${esc(shortOutcome(attempt.outcome))}</span><span class="status-pill neutral">${esc(statusLabel(attempt))}</span></div>
      <h1 class="page-display">${title}</h1>
      <p class="lead">${esc(attempt.outcomeMessage)}</p>
    </section>
    <section class="diagnosis-card">
      <div class="card-heading"><div><h2>诊断假设</h2><p class="card-sub">${attempt.diagnosis?.misconceptionId ? "错误认知线索 · 只作为可修订假设" : (isSecure ? "独立检查器与你的预测、依据一致" : "本次结果还需要更多证据")}</p></div><span class="evidence-number">第 ${esc(attempt.diagnosis?.evidenceCount || 1)} 条证据</span></div>
      <h2 class="diagnosis-label">${esc(attempt.outcomeLabel)}</h2>
      <div class="chip-row"><span class="soft-chip">预测：${esc(attempt.userDisplay)}</span><span class="soft-chip green">独立结果：${esc(attempt.expectedDisplay)}</span></div>
    </section>
    <section class="evidence-section">
      <h2>证据链</h2>
      <div class="evidence-card">${(attempt.diagnosis?.evidence || []).map((line, index) => `<div class="evidence-row"><span class="evidence-index">${String(index + 1).padStart(2, "0")}</span><p>${esc(line)}</p></div>`).join("")}</div>
    </section>
    <p class="boundary-note">证据边界：一次错误不被视为永久性认知缺陷；重复出现也要允许你质疑、修订。系统不会给出没有来源的掌握百分比。</p>
    <section class="next-step-card">
      <p class="eyebrow">下一步建议</p>
      <h2>${esc(attempt.repair?.title || "回到关系本身")}</h2>
      <p>${esc(attempt.repair?.microExplanation || "")}</p>
    </section>`,
  };
}

function viewRepair(attemptId) {
  const attempt = findAttempt(attemptId);
  if (!attempt) {
    return {
      title: "修复未找到 · 知行检验",
      topbar: topbarSub("修复未找到", "#/"),
      nav: "",
      action: "",
      body: `<div class="empty-state"><h2>没有找到这条修复</h2><a class="btn btn-primary" href="#/">回到首页</a></div>`,
    };
  }
  const next = attempt.nextTaskId ? taskById(attempt.nextTaskId) : null;
  const repair = attempt.repair || {};
  return {
    title: "针对性修复 · 知行检验",
    topbar: topbarSub("针对性修复", `#/diagnosis/${encodeURIComponent(attemptId)}`),
    nav: "",
    action: `<div class="action-note">读完后换一个不同表现的任务，再检验自己是否真的能迁移。</div>${next ? `<a class="btn btn-primary" href="#/challenge/${encodeURIComponent(next.task_id)}">立即复测</a>` : `<a class="btn btn-primary" href="#/map/${encodeURIComponent(attempt.conceptId)}">回到地图</a>`}`,
    body: `<section class="page-intro">
      <p class="kicker">最短修复 · ${esc(attempt.title)}</p>
      <h1 class="page-display">${esc(repair.title || "回到关系本身")}</h1>
      <p class="lead">${esc(repair.microExplanation || "")}</p>
    </section>
    <div class="repair-grid">
      <article class="repair-card"><span class="repair-label">关键条件</span><p>${esc(repair.keyCondition || "")}</p></article>
      <article class="repair-card"><span class="repair-label">对照</span><p>${esc(repair.contrast || "")}</p></article>
      <article class="repair-card"><span class="repair-label">反例</span><p>${esc(repair.counterexample || "")}</p></article>
      <article class="repair-card"><span class="repair-label">追问</span><p>${esc(repair.followupQuestion || "")}</p></article>
    </div>
    ${next ? "" : `<p class="case-note">这是一条离线复测路径的终点。回到地图，看看其他条件是否也留下了证据。</p>`}`,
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
    const active = concept === pack.concepts[activeId];
    return `<a class="map-tab ${active ? "active" : ""}" href="#/map/${encodeURIComponent(caseItem.concept_id)}">${esc(concept.short_name)}</a>`;
  }).join("");
}

function viewMap() {
  const conceptId = app.mapConceptId || webCases()[0]?.concept.concept_id;
  const caseEntry = webCases().find(({ caseItem }) => caseItem.concept_id === conceptId) || webCases()[0];
  const concept = caseEntry.concept;
  const conceptName = caseEntry.caseItem.concept_id;
  const conditions = concept.conditions || [];
  const positions = orbitPositions(conditions.length);
  const lines = positions.map((point) => `<line x1="50" y1="50" x2="${point.x.toFixed(2)}" y2="${point.y.toFixed(2)}" stroke="#D8D2C2" stroke-width="1.2" vector-effect="non-scaling-stroke" />`).join("");
  const nodes = conditions.map((condition, index) => {
    const status = attemptsForCondition(conceptId, condition.key);
    const latest = status[0];
    const tone = !latest ? "none" : latest.outcome === "secure" ? "verified" : latest.outcome === "insufficient_evidence" ? "insufficient" : "gap";
    const label = !latest ? "尚无证据" : latest.outcome === "secure" ? "已验证" : latest.outcome === "insufficient_evidence" ? "证据不足" : "漏洞";
    const selected = app.mapConditionKey === condition.key;
    const pos = positions[index];
    return `<button type="button" class="orbit-node ${tone} ${selected ? "selected" : ""}" style="left:${pos.x.toFixed(2)}%;top:${pos.y.toFixed(2)}%" data-action="select-condition" data-condition="${esc(condition.key)}" aria-pressed="${selected}">
      <span class="orbit-dot"></span><span class="orbit-label">${esc(condition.label)}</span><span class="orbit-status">${label}${status.length ? ` · ${status.length}` : ""}</span>
    </button>`;
  }).join("");
  const selectedCondition = conditions.find((condition) => condition.key === app.mapConditionKey) || null;
  const selectedAttempts = selectedCondition ? attemptsForCondition(conceptId, selectedCondition.key) : [];
  const countAll = attempts.filter((item) => item.conceptId === conceptId).length;

  return {
    title: "知识失效地图 · 知行检验",
    topbar: topbarTitle("知识失效地图"),
    nav: bottomNav("map"),
    action: "",
    body: `<section class="page-intro map-intro">
      <h1 class="page-display">记录的是：<br>哪个知识，在哪种条件下，<br>还没有成功运用。</h1>
      <p class="lead">每个节点都对应作答证据。一次错误只是假设，重复出现也只是更多证据，不是永久标签。</p>
    </section>
    <div class="map-tabs" role="tablist" aria-label="学科">${conceptTabs(conceptId)}</div>
    <section class="map-summary">
      <div><p class="eyebrow">${esc(caseEntry.caseItem.subject)}</p><h2>${esc(concept.name)}</h2></div>
      <span class="section-note">${countAll} 条作答证据</span>
    </section>
    <section class="map-panel">
      <div class="orbit-map" aria-label="${esc(concept.name)}条件地图">
        <svg class="orbit-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
        <div class="orbit-center"><strong>${esc(concept.short_name)}</strong><span>知识</span></div>
        ${nodes}
      </div>
      <p class="orbit-help">点击任一条件节点，查看关联的作答证据。</p>
    </section>
    <section class="condition-detail">
      ${selectedCondition
        ? `<div class="section-head"><div><p class="eyebrow">${esc(selectedCondition.label)}</p><h2>${esc(selectedCondition.description || "")}</h2></div><span class="section-note">${selectedAttempts.length} 条</span></div>
          ${selectedAttempts.length
            ? `<div class="evidence-attempts">${selectedAttempts.map((item) => `<a class="attempt-row" href="#/result/${encodeURIComponent(item.attemptId)}"><span class="status-pill ${outcomeTone(item.outcome)}">${esc(shortOutcome(item.outcome))}</span><div><strong>${esc(item.title)}</strong><small>${esc(formatDate(item.createdAt))} · 预测 ${esc(item.userDisplay)} · 结果 ${esc(item.expectedDisplay)}</small></div>${ICONS.chevron}</a>`).join("")}</div>`
            : `<div class="empty-inline">这个条件还没有证据。回到首页，从对应任务开始。</div>`}`
        : `<div class="empty-inline">点击任一条件节点，查看关联的作答证据。</div>`}
    </section>`,
  };
}

function viewHistory() {
  const list = attempts.length
    ? `<div class="history-list">${attempts.map((item) => `<a class="history-item" href="#/result/${encodeURIComponent(item.attemptId)}">
        <div class="history-meta"><span class="status-pill ${outcomeTone(item.outcome)}">${esc(shortOutcome(item.outcome))}</span><span>${esc(formatDate(item.createdAt))}</span></div>
        <h2>${esc(item.title)}</h2>
        <p>预测 ${esc(item.userDisplay)} → 独立结果 ${esc(item.expectedDisplay)}</p>
        <div class="history-foot"><span>${esc(item.challengeLabel || "")}</span><span>${esc(item.conceptName || "")}</span>${ICONS.chevron}</div>
      </a>`).join("")}</div>`
    : `<div class="empty-state"><p class="eyebrow">还没有记录</p><h2>先做一次检验，看看你在哪个条件下还没有带走。</h2><p>预测、依据、诊断与时间会记在本机浏览器里；清除记录后无法恢复。</p><a class="btn btn-primary" href="#/">开始一次知识检验</a></div>`;
  return {
    title: "学习记录 · 知行检验",
    topbar: topbarTitle("学习记录"),
    nav: bottomNav("history"),
    action: "",
    body: `<section class="page-intro">
      <h1 class="page-display">每一次预测，<br>都留下一条证据。</h1>
      <p class="lead">本页记录只保存在当前浏览器。这里不显示没有来源的掌握百分比。</p>
    </section>
    ${list}`,
  };
}

function viewSettings() {
  const installButton = installPrompt
    ? `<button class="settings-action" type="button" data-action="install" data-testid="install-pwa">${ICONS.download}<span>安装到主屏幕</span></button>`
    : "";
  return {
    title: "设置 · 知行检验",
    topbar: topbarTitle("设置"),
    nav: bottomNav("settings"),
    action: "",
    body: `<section class="page-intro">
      <h1 class="page-display">这里是 Web 体验版。</h1>
      <p class="lead">它把完整 Android 产品中的离线迁移闭环搬到浏览器：4 学科、8 个缓存任务、确定性检查与条件级记录。它不调用模型，也不连接后端。</p>
    </section>
    <section class="settings-section">
      <h2>本机数据</h2>
      <div class="settings-card">
        <div class="settings-row"><strong>${attempts.length} 条作答记录</strong><span>存储在当前浏览器；不上传服务器。</span></div>
        <button class="settings-action danger" type="button" data-action="clear-records" data-testid="clear-records">清除本机记录</button>
      </div>
    </section>
    <section class="settings-section">
      <h2>离线与分享</h2>
      <div class="settings-card">
        ${installButton}
        <button class="settings-action" type="button" data-action="share">${ICONS.share}<span>分享这个网站</span></button>
        <p class="settings-note">安装为 PWA 后，可在手机主屏幕像应用一样打开；首次加载后由浏览器缓存离线体验。</p>
      </div>
    </section>
    <section class="settings-section">
      <h2>在手机上打开</h2>
      <div class="settings-card qr-card">
        <img class="site-qr" src="./icons/site-qr.png" alt="知行检验 Web 体验版二维码" />
        <div><strong>手机扫码打开</strong><span>也可以把链接直接发到飞书、微信或群里。</span><code>https://yeto0620.github.io/zhixing-check/</code></div>
      </div>
    </section>
    <section class="settings-section">
      <h2>Android 完整版</h2>
      <div class="settings-card">
        <p class="settings-note">网页版只包含离线四学科的 8 个任务；完整 Android 版还有五学科、编程隐藏测试、实时新材料与可选模型。</p>
        <a class="settings-action" href="${ANDROID_RELEASE_URL}" target="_blank" rel="noreferrer">${ICONS.download}<span>查看 Android Beta 下载</span></a>
      </div>
    </section>
    <section class="settings-section">
      <h2>边界</h2>
      <div class="settings-card settings-about">
        <p><strong>实时新材料、OCR/PDF、AI 增强</strong>在 Android 客户端的实时后端模式中；本网页不包含它们，也不会把“网页体验”当作完整产品。</p>
        <p><strong>完整产品版本：</strong>知行检验 0.9.0 Beta，Android 8.0+。</p>
        <p><strong>网页版本：</strong>${WEB_VERSION} · 2026-12-22。</p>
        <p>团队：知行团队。没有学校、成员、指导教师或赛区信息。</p>
      </div>
    </section>
    <p class="page-footer">看懂，不等于会用。</p>`,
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
  if (action === "scroll-cases") {
    event.preventDefault();
    document.getElementById("case-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    title: "知行检验 · 看懂，不等于会用",
    text: "先在手机上做一次知识迁移检验：预测、锁定、验证、诊断、修复、复测。",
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
