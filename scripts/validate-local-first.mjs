import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(path, "utf8");
const html = read("app/static/index.html");
const app = read("app/static/app.js");
const local = read("app/static/local-ai.js");
const sw = read("app/static/sw.js");
const workflow = read(".github/workflows/validate.yml");

const expectedModels = [
  "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
  "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  "Qwen2.5-3B-Instruct-q4f16_1-MLC"
];

for (const model of expectedModels) {
  assert.ok(local.includes(model), `Missing local model: ${model}`);
  assert.ok(html.includes(model), `Missing model selector option: ${model}`);
}

assert.match(html, /<script type="module" src="\/local-ai\.js"><\/script>/,
  "Local inference module must be loaded by the app");
assert.match(sw, /"\/local-ai\.js"/,
  "Local inference module must be included in the offline app shell");

const localBranch = app.indexOf('if ((modelSelect?.value || "local") === "local")');
const cloudRequest = app.indexOf('fetch("/api/chat"', localBranch);
assert.notEqual(localBranch, -1, "Local mode branch is missing");
assert.notEqual(cloudRequest, -1, "Cloud request path is missing");
const localBranchEnd = app.indexOf('\n      }', localBranch);
assert.ok(localBranchEnd > localBranch && localBranchEnd < cloudRequest,
  "Local mode must finish and return before the cloud request path");
assert.match(app.slice(localBranch, localBranchEnd), /window\.swordLocalAI\.reply/,
  "Local mode must call the local inference engine");
assert.match(app.slice(localBranch, localBranchEnd), /return;/,
  "Successful local responses must not continue into the cloud path");

const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(inlineScripts.length > 0, "Expected inline initialization script");
for (const [, source] of inlineScripts) new vm.Script(source);

assert.match(workflow, /swordgpt-local-rebuild/,
  "Push validation must run on the local rebuild branch");

console.log("Local-first validation passed: model IDs, app shell, local routing, and inline script syntax.");
