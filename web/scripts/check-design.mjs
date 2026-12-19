#!/usr/bin/env node
/**
 * Kalvettu design-system guardrail (Section 11).
 * Runs before `vite build` to enforce:
 *  - No arbitrary Tailwind hex classes or raw hex colors in .tsx/.ts
 *  - No physical directional Tailwind classes (ml-, mr-, pl-, pr-, left-, right-, text-left, text-right, border-l, border-r, rounded-l, rounded-r)
 *  - No uppercase, tracking-*, truncate, line-clamp-*
 *  - No em dashes (\u2014) in UI copy
 *  - No Google Fonts URLs
 *  - No window.alert / alert()
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const INDEX_HTML = path.join(ROOT, 'index.html');

const RULES = [
  { name: 'arbitrary hex class', re: /\[#[0-9a-fA-F]{3,8}\]/g },
  { name: 'raw hex color', re: /#[0-9a-fA-F]{6}\b/g, onlyExts: ['.tsx', '.ts'] },
  { name: 'physical Tailwind class', re: /\b((ml|mr|pl|pr)-(\d|\[|auto|px)|(left|right|rounded-l|rounded-r|border-l|border-r)-)/g },
  { name: 'physical text alignment', re: /\btext-(left|right)\b/g },
  { name: 'forbidden typography utility', re: /\b(uppercase|tracking-[\w\[\]-]+|truncate|line-clamp-\d)\b/g },
  { name: 'em dash in copy', re: /\u2014/g, onlyExts: ['.tsx', '.ts'] },
  { name: 'third-party Google Fonts', re: /fonts\.googleapis|fonts\.gstatic/g },
  { name: 'window.alert / alert()', re: /\b(window\.alert|alert)\s*\(/g },
];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(tsx?|css|html)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = [INDEX_HTML, ...walk(SRC_DIR)];
const violations = [];

for (const file of files) {
  const ext = path.extname(file);
  const rel = path.relative(ROOT, file);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    // Skip single-line comments
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    for (const rule of RULES) {
      if (rule.onlyExts && !rule.onlyExts.includes(ext)) continue;
      rule.re.lastIndex = 0;
      const match = rule.re.exec(line);
      if (match) {
        violations.push(`${rel}:${idx + 1} [${rule.name}] -> ${match[0]}`);
      }
    }
  });
}

if (violations.length > 0) {
  console.error(`\n[check-design] FAILED with ${violations.length} violation(s):\n`);
  for (const v of violations.slice(0, 50)) {
    console.error('  -', v);
  }
  process.exit(1);
}

console.log(`[check-design] OK (${files.length} files checked, 0 violations)`);
