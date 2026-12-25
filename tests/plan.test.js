const { makePlan, REFS, FIELDS } = require("../site/plan.js");
const assert = require("assert");
let n = 0;
const opt = i => FIELDS[i][2].map(x => x[0]);
for (const money of opt(0)) for (const years of opt(1)) for (const risk of opt(2)) for (const goal of opt(3)) {
  const p = makePlan({ money, years, risk, goal }); n++;
  assert(years === "short" ? p.stock === null : [20, 40, 60, 80].includes(p.stock));
  if (years === "mid") assert.equal(p.stock, 20);
  assert.equal(!!p.first, money !== "ok");
  for (const [t, r] of [p.why, ...p.tips, ...(p.first ? [[p.first[1], p.first[2]]] : [])]) { assert(t); assert(r.length && r.every(k => REFS[k])); }
}
console.log(n, "種組合都有配置與來源");
