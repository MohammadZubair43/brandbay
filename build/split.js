// Splits the app's main script into a core file plus one file per role.
// The core is what every visitor needs (home page, login, shared screens); each role's own
// screens (V.business_*, V.pro_*, V.influencer_*, V.employee_*) move into js/<role>.<hash>.js
// and load only after that person logs in.
// Usage: node build/split.js <in.js> <out.json>
const fs = require("fs");
let acorn;
for (const p of ["acorn", "/opt/node-tools/node_modules/acorn", "/opt/npm-tools/node_modules/acorn"]) {
  try { acorn = require(p); break; } catch (e) {}
}
if (!acorn) { console.error("acorn not found"); process.exit(2); }
const [, , inFile, outFile] = process.argv;
const src = fs.readFileSync(inFile, "utf8");
const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "script" });
const ROLES = ["business", "pro", "influencer", "employee"];
const roleOf = (node) => {
  // V.<role>_<page> = ...   (also chains like V.a_x = V.a_y = ...)
  if (node.type !== "ExpressionStatement") return null;
  let e = node.expression, roles = new Set();
  while (e && e.type === "AssignmentExpression" && e.operator === "=") {
    const l = e.left;
    if (l.type !== "MemberExpression" || l.computed || l.object.type !== "Identifier" || l.object.name !== "V") return null;
    const name = l.property.name || "", r = name.split("_")[0];
    if (!name.includes("_") || !ROLES.includes(r)) return null;
    roles.add(r); e = e.right;
  }
  return roles.size === 1 ? [...roles][0] : null;
};
const chunks = Object.fromEntries(ROLES.map((r) => [r, []]));
const cuts = [];
for (const node of ast.body) {
  const r = roleOf(node);
  if (r) { chunks[r].push(src.slice(node.start, node.end)); cuts.push([node.start, node.end]); }
}
let core = "", pos = 0;
for (const [a, b] of cuts) { core += src.slice(pos, a); pos = b; }
core += src.slice(pos);
const out = { core, chunks: {} };
for (const r of ROLES) if (chunks[r].length) out.chunks[r] = chunks[r].join("\n");
fs.writeFileSync(outFile, JSON.stringify(out));
console.log("split:", Object.entries(out.chunks).map(([r, c]) => `${r} ${c.length}`).join(", "), "| core", core.length);
