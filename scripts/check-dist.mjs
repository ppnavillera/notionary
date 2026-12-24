// 빌드 결과물 검사: 타입 검사와 lint로는 잡히지 않는 문제를 확인합니다.
import { existsSync, readFileSync } from "node:fs";
import { Script } from "node:vm";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(`../${path}`, import.meta.url));
const errors = [];

const manifest = JSON.parse(read("dist/manifest.json"));
const { version } = JSON.parse(read("package.json"));
if (manifest.version !== version) {
  errors.push(`version differs: manifest ${manifest.version}, package ${version}`);
}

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

// 서비스 워커에는 window, document, require가 없습니다. 가짜 chrome으로 한 번
// 불러와서 로드 시점의 오류를 잡습니다.
const stub = () =>
  new Proxy(function () {}, {
    get: (_, key) => (key === "then" ? undefined : stub()),
    apply: () => Promise.resolve({}),
  });
globalThis.chrome = stub();
const worker = manifest.background?.service_worker;
if (worker && exists(`dist/${worker}`)) {
  try {
    await import(new URL(`../dist/${worker}`, import.meta.url));
  } catch (error) {
    errors.push(`dist/${worker} fails to load: ${error.message}`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("dist check passed");
process.exit(0); // 워커가 연 BroadcastChannel 때문에 종료를 직접 합니다.
