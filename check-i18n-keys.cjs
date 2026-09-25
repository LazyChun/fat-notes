// 临时脚本：检查 basic 组件使用的 i18n key 在 core locale 中的覆盖情况
const fs = require("fs");
const path = require("path");

function collectFiles(dir, ext, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collectFiles(p, ext, out);
    else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

const coreLocaleDir = "d:/works/myworks/fat-notes-core/src/frontend/locales";
const coreAll = collectFiles(coreLocaleDir, ".ts")
  .map((f) => fs.readFileSync(f, "utf8"))
  .join("\n");

// 收集 basic 组件里的 i18n key（含模板字符串前缀）
const basicDir = "d:/works/myworks/fat-notes/src/views/components/basic";
const srcFiles = collectFiles(basicDir, ".tsx").concat(
  collectFiles(basicDir, ".ts"),
);
const keyRe = /i18n\.text\(\s*["'`]([^"'`]+)["'`]/g;
const used = new Set();
for (const f of srcFiles) {
  const s = fs.readFileSync(f, "utf8");
  let m;
  while ((m = keyRe.exec(s))) {
    let k = m[1];
    if (k.startsWith("widget.")) k = "block." + k.slice("widget.".length);
    used.add(k);
  }
}

// 动态 key 家族：common.cronSecond.preset.* / filter.operator.* / block.flow.zoom.*
const families = [
  /^common\.cronSecond\.preset\./,
  /^filter\.operator\./,
  /^block\.flow\.zoom\./,
];

const missing = [];
for (const k of used) {
  if (families.some((re) => re.test(k))) continue; // 家族 key 单独检查
  if (!coreAll.includes('"' + k + '"')) missing.push(k);
}
console.log("=== Missing static keys in CORE ===");
missing.forEach((k) => console.log(k));

// fat-notes 中这些家族拥有的 key
const fatAll = ["d:/works/myworks/fat-notes/src/views/locales/zh_CN.ts"]
  .map((f) => fs.readFileSync(f, "utf8"))
  .join("\n");
for (const fam of ["common.cronSecond.preset.", "filter.operator."]) {
  const re = new RegExp('"(' + fam.replace(/\./g, "\\.") + '[^"]+)"', "g");
  let m;
  const fatKeys = [];
  while ((m = re.exec(fatAll))) fatKeys.push(m[1]);
  const miss = fatKeys.filter((k) => !coreAll.includes('"' + k + '"'));
  console.log(
    `=== Family ${fam}: fat=${fatKeys.length} missing in core=${miss.length} ===`,
  );
  miss.forEach((k) => console.log(k));
}

// en_US 覆盖检查
const enAll = collectFiles(coreLocaleDir, ".ts")
  .filter((f) => f.includes("en_US"))
  .map((f) => fs.readFileSync(f, "utf8"))
  .join("\n");
const missEn = [];
for (const k of used) {
  if (families.some((re) => re.test(k))) continue;
  if (!enAll.includes('"' + k + '"')) missEn.push(k);
}
console.log("=== Missing in CORE en_US ===");
missEn.forEach((k) => console.log(k));

// 动态 key 上下文
console.log("=== dynamic usage sites ===");
for (const f of srcFiles) {
  const s = fs.readFileSync(f, "utf8");
  if (/i18n\.text\(\s*`/.test(s)) console.log(f);
}
