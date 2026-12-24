// 빌드 결과물 검사: 타입 검사와 lint로는 잡히지 않는 문제를 확인합니다.
import { existsSync, readFileSync } from "node:fs";
import { Script } from "node:vm";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(`../${path}`, import.meta.url));
const errors = [];

const manifest = JSON.parse(read("dist/manifest.json"));
const contentFiles = (manifest.content_scripts ?? []).flatMap((entry) => entry.js);

const files = [
  manifest.background?.service_worker,
  ...contentFiles,
  ...Object.values(manifest.icons ?? {}),
  ...(manifest.web_accessible_resources ?? []).flatMap((entry) => entry.resources),
  "index.html",
].filter(Boolean);

for (const file of files) {
  if (!exists(`dist/${file}`)) errors.push(`dist/${file} is missing`);
}

// content script는 classic script이므로 최상위 import/export가 있으면 로드에 실패합니다.
for (const file of contentFiles) {
  if (!exists(`dist/${file}`)) continue;
  try {
    new Script(read(`dist/${file}`), { filename: file });
  } catch (error) {
    errors.push(`dist/${file} is not a classic script: ${error.message}`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("dist check passed");
