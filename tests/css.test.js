// 狀態用的短類別名稱只能搭配父層使用，避免影響到別的元件
const css = require("fs").readFileSync(__dirname + "/../site/style.css", "utf8").replace(/\/\*[^]*?\*\//g, "");
const bad = [];
for (const m of css.matchAll(/([^{}]+)\{/g)) for (const s of m[1].split(",")) if (/^\.(yes|no|na|on|all|y|n|right|wrong)$/.test(s.trim())) bad.push(s.trim());
if (bad.length) { console.error("這些類別名稱太通用，請加上父層：", bad); process.exit(1); }
console.log("樣式名稱沒有衝突");
