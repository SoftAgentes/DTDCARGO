// Focal explícito: ejecutar solo después de la cesión física acordada.
import { ESLint } from "eslint";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cases = JSON.parse(readFileSync(join(root, "scripts/qa/ocho-enlaces-casos.json"), "utf8"));
const base = "dc2bacf5724fe75bffaa3732eb7d085a61d06f36";
const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
if (execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).trim()) throw Error("Se requiere cabeza limpia");
const eslint = new ESLint({ cwd: root });
const rule = "@next/next/no-html-link-for-pages";
const records = [];
for (const item of cases) {
  const prior = execFileSync("git", ["show", `${base}:${item.file}`], { cwd: root, encoding: "utf8" });
  const current = readFileSync(join(root, item.file), "utf8");
  const before = (await eslint.lintText(prior, { filePath: item.file }))[0];
  const after = (await eslint.lintText(current, { filePath: item.file }))[0];
  // Controles sin excepciones: la regla permanece activa en cada una de las ocho rutas.
  const anchor = `export default function Control(){return <a href=${JSON.stringify(item.href)}>Destino ficticio</a>}`;
  const link = `import Link from "next/link";export default function Control(){return <Link href=${JSON.stringify(item.href)} prefetch={false}>Destino ficticio</Link>}`;
  const negative = (await eslint.lintText(anchor, { filePath: item.file }))[0];
  const positive = (await eslint.lintText(link, { filePath: item.file }))[0];
  const relevant = r => r.messages.filter(m => m.ruleId === rule);
  const suppressed = after.suppressedMessages.filter(m => m.ruleId === rule);
  const otherErrors = r => r.messages.filter(m => m.severity === 2 && m.ruleId !== rule);
  const passed = relevant(before).length === 1 && relevant(after).length === 0 && relevant(negative).length === 1 && relevant(positive).length === 0
    && suppressed.length === (item.mode === "document" ? 1 : 0) && otherErrors(after).length <= otherErrors(before).length;
  records.push({ ...item, passed, before, after, negative, positive, sha256: createHash("sha256").update(current).digest("hex") });
}
const output = process.env.DTD_ENLACES_EVIDENCE || mkdtempSync(join(tmpdir(), "ocho-enlaces-lint-"));
mkdirSync(output, { recursive: true });
const report = { base, sha, rule, records, passed: records.every(r => r.passed), output };
writeFileSync(join(output, "lint-contraste.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ sha, passed: report.passed, files: records.length, output }));
process.exitCode = report.passed ? 0 : 1;
