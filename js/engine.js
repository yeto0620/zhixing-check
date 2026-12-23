// Local deterministic verification for the static offline demo.
// Mirrors backend/app/core/verifier.py and Android OfflineVerifier.kt for the
// eight offline tasks shipped in data/offline_pack.json.

import { control, economics, format, math, physics } from "./solvers.js";

export function computeTruth(check, controls = {}) {
  const engine = check.engine;
  const metrics = {};
  const displays = [];
  let truth = null;

  if (engine === "physics") {
    truth = physics(controls);
    metrics.acceleration = truth.acceleration;
    metrics.direction = truth.direction;
    metrics.net_force = truth.netForce;
    metrics.friction_force = truth.frictionForce;
    metrics.initial_velocity = truth.initialVelocity;
    displays.push({ label: "摩擦力", value: `${format(Math.abs(truth.frictionForce), 2)} N` });
    displays.push({ label: "合外力", value: `${format(truth.netForce, 2)} N` });
    displays.push({ label: "加速度", value: `${format(truth.acceleration, 2)} m/s²` });
    displays.push({
      label: "加速度方向",
      value: truth.direction === "left" ? "向左" : truth.direction === "right" ? "向右" : "零",
    });
  } else if (engine === "math") {
    const coeffs = check.coeffs_override
      ? Object.fromEntries(
          Object.entries(check.coeffs_override).map(([key, value]) => [key, Number(value) || 0]),
        )
      : null;
    truth = math(controls, {
      openLeft: Boolean(check.open_left || check.openLeft),
      openRight: Boolean(check.open_right || check.openRight),
      coeffsOverride: coeffs,
    });
    metrics.max_exists = truth.maxExists;
    metrics.max_y = truth.max ? truth.max.y : null;
    metrics.max_x = truth.max ? truth.max.x : null;
    metrics.min_y = truth.min ? truth.min.y : null;
    metrics.stationary_count = truth.stationaryCount;
    metrics.max_minus_min_y = truth.max && truth.min ? truth.max.y - truth.min.y : null;
    displays.push({ label: "驻点数", value: String(truth.stationaryCount) });
    displays.push({ label: "最大值", value: truth.max ? format(truth.max.y, 4) : "不存在" });
    displays.push({ label: "最小值", value: truth.min ? format(truth.min.y, 4) : "不存在" });
  } else if (engine === "control") {
    truth = control(controls);
    metrics.overshoot_percent = truth.overshootPercent;
    metrics.damping_class = truth.dampingClass;
    displays.push({ label: "阻尼状态", value: truth.dampingLabel });
    displays.push({
      label: "超调量",
      value: truth.overshootPercent === null ? "无有限超调" : `${format(truth.overshootPercent, 2)}%`,
    });
  } else if (engine === "economics") {
    truth = economics(controls);
    metrics.equilibrium_price = truth.price;
    metrics.shortage = truth.shortage;
    metrics.equilibrium_quantity = truth.quantity;
    displays.push({ label: "均衡价格", value: `${format(truth.price, 2)} 元` });
    displays.push({ label: "均衡数量", value: format(truth.quantity, 2) });
    displays.push({ label: "短缺", value: format(truth.shortage, 2) });
  }

  return { engine, truth, metrics, displays };
}

function optionLabel(spec, componentId, optionId) {
  const component = spec.components.find((item) => item.id === componentId);
  const options = component?.props?.options || [];
  const found = options.find((item) => item.id === optionId);
  return found?.label || optionId;
}

function userDisplay(spec, kind, response, optionId) {
  if (kind === "single") return optionLabel(spec, spec.prediction_requirement.component_id, optionId);
  if (kind === "multi") {
    return (response.prediction || [])
      .map((item) => optionLabel(spec, spec.prediction_requirement.component_id, item))
      .join("、");
  }
  return response.predictionText !== undefined && response.predictionText !== null
    ? String(response.predictionText)
    : String(response.prediction ?? "");
}

function rawMetricKey(value) {
  if (value === null || value === undefined) return "none";
  if (value === true) return "true";
  if (value === false) return "false";
  return String(value);
}

function normalizeRepair(value) {
  if (!value) return null;
  return {
    title: value.title || "",
    microExplanation: value.microExplanation ?? value.micro_explanation ?? "",
    keyCondition: value.keyCondition ?? value.key_condition ?? "",
    contrast: value.contrast || "",
    counterexample: value.counterexample || "",
    followupQuestion: value.followupQuestion ?? value.followup_question ?? "",
  };
}

function buildRepair(pack, outcome, misconception, engine) {
  if (outcome === "secure") {
    return {
      title: "当前情境通过，继续换情境",
      microExplanation: "一次成功只说明这个条件下的证据；下一步换一个表现或真实场景。",
      keyCondition: "换条件后还能独立推出结论吗？",
      contrast: "同一知识在不同条件下可能表现不同。",
      counterexample: "记住上一道题答案不等于能迁移。",
      followupQuestion: "换一种问法，你还能解释吗？",
    };
  }
  if (outcome === "insufficient_evidence") {
    return {
      title: "先把依据说清楚，再判断",
      microExplanation: "先选一个理由，别只写答案。",
      keyCondition: "先猜，再说理由",
      contrast: "答案与推理是两类证据。",
      counterexample: "猜中选项不代表能解释。",
      followupQuestion: "你会怎样说明自己的理由？",
    };
  }
  if (misconception && pack.repairs?.[misconception]) return normalizeRepair(pack.repairs[misconception]);
  if (pack.generic_repairs?.[engine]) return normalizeRepair(pack.generic_repairs[engine]);
  return {
    title: "回到关系本身",
    microExplanation: "先写清楚条件、对象和目标，再重新推导。",
    keyCondition: "不要跳过题设条件。",
    contrast: "记住题型不等于理解关系。",
    counterexample: "换一个参数后，原答案未必成立。",
    followupQuestion: "下一次你会先检查哪一个条件？",
  };
}

export function verifyTask({ pack, task, response, priorMisconceptionCount = 0 }) {
  const spec = task.spec;
  const check = task.check;
  const controls = { ...(spec.control_defaults || {}), ...(response.controls || {}) };
  const { metrics, displays } = computeTruth(check, controls);
  const predictionInfo = check.prediction || {};
  const kind = predictionInfo.kind;
  const tolerance = Number(predictionInfo.tolerance ?? check.tolerance ?? 0);
  let expected = null;

  if (kind === "numeric") {
    expected = metrics[predictionInfo.metric] ?? null;
  } else if (kind === "single") {
    expected = predictionInfo.expected_option;
    if (!expected) {
      const key = rawMetricKey(metrics[predictionInfo.metric]);
      expected = predictionInfo.option_map?.[key] || "";
    }
  } else if (kind === "multi") {
    expected = predictionInfo.expected_options || [];
  }

  const numericExpected = kind === "numeric" && expected !== null ? Number(expected) : null;
  const numericPrediction = Number(response.prediction);
  let match = false;
  if (kind === "numeric") {
    match = Number.isFinite(numericPrediction) && numericExpected !== null && Math.abs(numericPrediction - numericExpected) <= tolerance + 1e-9;
  } else if (kind === "single") {
    match = response.prediction !== null && response.prediction !== undefined && response.prediction === expected;
  } else if (kind === "multi") {
    match = JSON.stringify([...(response.prediction || [])].map(String).sort()) === JSON.stringify((expected || []).map(String).sort());
  }

  const reasoningOption = response.reasoningOption || null;
  const reasoning = check.reasoning || {};
  const correctOption = reasoning.correct_option;
  const reasoningOk = reasoningOption !== null && reasoningOption === correctOption;
  const misconceptionMap = reasoning.misconception_map || {};
  const selectedMisconception = reasoningOption ? misconceptionMap[reasoningOption] || null : null;

  let outcome;
  if (match && reasoningOk) outcome = "secure";
  else if (reasoningOption === null) outcome = "insufficient_evidence";
  else if (match && !reasoningOk) outcome = "weak_reasoning";
  else if (!match && reasoningOk) outcome = "procedural_error";
  else outcome = "misconception";

  const specific = outcome === "weak_reasoning" || outcome === "misconception" ? selectedMisconception : null;
  let label;
  if (outcome === "secure") label = "答对了";
  else if (outcome === "insufficient_evidence") label = "还差一个理由";
  else if (outcome === "weak_reasoning") label = specific ? pack.misconception_labels?.[specific] || "理由不对" : "理由不对";
  else if (outcome === "procedural_error") label = "思路对，算错了";
  else label = specific ? pack.misconception_labels?.[specific] || "没想对" : "没想对";

  const outcomeMessage = {
    secure: "这题答对了。换个条件，再试一次。",
    weak_reasoning: "答案对了，但理由还差一点。",
    procedural_error: "思路是对的，计算或代入出了偏差。",
    insufficient_evidence: "先选一个理由，才能看看你是不是真懂。",
    misconception: "答案和理由都偏了，看看问题出在哪。",
  }[outcome];

  let status;
  if (outcome === "secure") status = "confirmed";
  else if (outcome === "insufficient_evidence") status = "insufficient";
  else if (specific === null) status = "hypothesis";
  else if (priorMisconceptionCount > 0) status = "confirmed";
  else status = "hypothesis";

  let expectedDisplay = "";
  if (kind === "numeric") {
    expectedDisplay = expected === null || expected === undefined ? "—" : `${format(expected, 4)} ${predictionInfo.unit || ""}`.trim();
  } else if (kind === "single") {
    expectedDisplay = optionLabel(spec, spec.prediction_requirement.component_id, expected);
  } else if (kind === "multi") {
    expectedDisplay = (expected || []).map((item) => optionLabel(spec, spec.prediction_requirement.component_id, item)).join("、");
  }
  const shownPrediction = userDisplay(spec, kind, response, response.prediction);

  const evidence = [
    `任务：${spec.title}`,
    `你的答案：${shownPrediction}；正确答案：${expectedDisplay}。`,
    `理由：${reasoningOption ? optionLabel(spec, spec.reasoning_requirement.component_id, reasoningOption).replace(/[。；;，,]$/, "") : "没选"}。`,
    `这道题已经提前算过答案：${task.validated ? "是" : "否"}。`,
  ];
  if (response.explanation && response.explanation.trim()) {
    evidence.push("自由文本说明已记录，仅作为辅助证据。");
  }
  if (specific && priorMisconceptionCount > 0) {
    evidence.push(`同一误区此前已有 ${priorMisconceptionCount} 条离线证据，本轮更新为 ${priorMisconceptionCount + 1} 条。`);
  }

  const repair = buildRepair(pack, outcome, specific, check.engine);
  const nextTask = task.next_task_id ? pack.tasks.find((item) => item.task_id === task.next_task_id) : null;

  return {
    correctPrediction: match,
    predictionMatch: match,
    expectedPrediction: expected,
    expectedDisplay,
    userDisplay: shownPrediction,
    truthDisplay: displays,
    reasoningOk,
    reasoningExpected: correctOption,
    reasoningExpectedDisplay: correctOption
      ? optionLabel(spec, spec.reasoning_requirement.component_id, correctOption)
      : "",
    reasoningOption,
    reasoningLabel: reasoningOption
      ? optionLabel(spec, spec.reasoning_requirement.component_id, reasoningOption)
      : "未选择",
    outcome,
    outcomeLabel: label,
    outcomeMessage,
    independentVerification: true,
    diagnosis: {
      status,
      label,
      errorType: outcome === "secure" ? "none" : outcome === "procedural_error" ? "procedural" : "concept_confusion",
      explanation: outcomeMessage,
      evidence,
      misconceptionId: specific,
      confidence: status === "confirmed" ? (outcome === "secure" ? 0.8 : 0.72) : status === "insufficient" ? 0.12 : 0.42,
      evidenceCount: specific ? priorMisconceptionCount + 1 : 1,
      challenged: false,
    },
    repair,
    nextTaskId: nextTask?.task_id || null,
    nextChallengeType: nextTask?.spec?.challenge_type || spec.challenge_type,
    nextChallengeLabel: nextTask?.spec?.challenge_label || spec.challenge_label,
    nextAction: outcome === "secure" ? "continue_transfer" : outcome === "insufficient_evidence" ? "retest" : "repair",
    controls,
  };
}
