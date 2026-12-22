import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyTask } from "../js/engine.js";

const pack = JSON.parse(
  readFileSync(new URL("../data/offline_pack.json", import.meta.url), "utf8")
);

function response(task, prediction, reasoningOption) {
  return {
    prediction,
    predictionText: String(prediction),
    controls: {},
    reasoningOption,
    explanation: "",
  };
}

function firstWrongReasoning(task) {
  const component = task.spec.components.find(
    (item) => item.id === task.spec.reasoning_requirement.component_id
  );
  const correct = task.check.reasoning.correct_option;
  return component.props.options.find((item) => item.id !== correct)?.id || null;
}

let secureCount = 0;
let wrongReasoningCount = 0;
let proceduralCount = 0;
let misconceptionCount = 0;

for (const task of pack.tasks) {
  const probe = verifyTask({
    pack,
    task,
    response: response(task, null, null),
    priorMisconceptionCount: 0,
  });
  const expected = probe.expectedPrediction;
  const correctReasoning = task.check.reasoning.correct_option;
  const correct = verifyTask({
    pack,
    task,
    response: response(task, expected, correctReasoning),
    priorMisconceptionCount: 0,
  });
  assert.equal(correct.outcome, "secure", `${task.task_id} should be secure`);
  secureCount += 1;

  const wrongReasoningId = firstWrongReasoning(task);
  assert.ok(wrongReasoningId, `${task.task_id} should expose a wrong reasoning option`);
  const wrongReasoning = verifyTask({
    pack,
    task,
    response: response(task, expected, wrongReasoningId),
    priorMisconceptionCount: 0,
  });
  assert.ok(
    ["weak_reasoning", "misconception"].includes(wrongReasoning.outcome),
    `${task.task_id} wrong reasoning outcome ${wrongReasoning.outcome}`
  );
  wrongReasoningCount += 1;

  const predictionOptions =
    task.spec.components.find(
      (item) => item.id === task.spec.prediction_requirement.component_id
    )?.props?.options || [];
  const wrongPrediction =
    task.check.prediction?.kind === "numeric"
      ? Number(expected) + 100
      : predictionOptions.find((item) => item.id !== expected)?.id || "__wrong__";
  const procedural = verifyTask({
    pack,
    task,
    response: response(task, wrongPrediction, correctReasoning),
    priorMisconceptionCount: 0,
  });
  assert.equal(procedural.outcome, "procedural_error", `${task.task_id} procedural`);
  proceduralCount += 1;

  const mapping = task.check.reasoning.misconception_map || {};
  const mappedWrong = Object.keys(mapping).find((id) => id !== correctReasoning);
  if (mappedWrong) {
    const misconception = verifyTask({
      pack,
      task,
      response: response(task, wrongPrediction, mappedWrong),
      priorMisconceptionCount: 0,
    });
    assert.equal(misconception.outcome, "misconception", `${task.task_id} misconception`);
    misconceptionCount += 1;
  }

  console.log(
    `PASS ${task.task_id} => secure, weak_reasoning, procedural_error${mappedWrong ? ", misconception" : ""}`
  );
}

assert.equal(secureCount, pack.tasks.length);
console.log(
  `SUMMARY ${secureCount}/${pack.tasks.length} tasks secure; wrong_reasoning=${wrongReasoningCount}; procedural=${proceduralCount}; misconception=${misconceptionCount}`
);
