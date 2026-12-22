
import { readFileSync, writeFileSync } from "node:fs";
import { verifyTask } from "../js/engine.js";
const pack = JSON.parse(readFileSync(new URL("../data/offline_pack.json", import.meta.url), "utf8"));
const rows = [];
for (const task of pack.tasks) {
  const probe = verifyTask({pack, task, response: {prediction: null, predictionText: "", controls: {}, reasoningOption: null, explanation: ""}, priorMisconceptionCount: 0});
  const component = task.spec.components.find(c => c.id === task.spec.reasoning_requirement.component_id);
  const correct = task.check.reasoning.correct_option;
  rows.push({
    task_id: task.task_id,
    case_id: task.case_id,
    title: task.spec.title,
    prediction_kind: task.check.prediction?.kind,
    expected_prediction: probe.expectedPrediction,
    expected_display: probe.expectedDisplay,
    correct_reasoning_option: correct,
    correct_reasoning_label: component.props.options.find(o=>o.id===correct)?.label,
    prediction_component_id: task.spec.prediction_requirement?.component_id,
    prediction_options: task.spec.components.find(c=>c.id===task.spec.prediction_requirement?.component_id)?.props?.options || null,
  });
}
writeFileSync(new URL("./expected_paths.json", import.meta.url), JSON.stringify(rows, null, 2));
console.log(rows.length);
