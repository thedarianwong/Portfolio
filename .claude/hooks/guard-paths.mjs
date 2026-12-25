#!/usr/bin/env node
// Folder guard for developer subagents.
// Usage (PreToolUse hook on Edit|Write|MultiEdit|NotebookEdit):
//   node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-paths.mjs" src/scene src/shot
// Reads the hook JSON from stdin. Allows the edit only when the target file sits inside one of
// the folders given as arguments, relative to the repo or worktree root. Exit 2 blocks the edit
// and shows the message to the agent.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let input = {};
try { input = JSON.parse(raw); } catch { process.exit(0); }

const ti = input.tool_input || {};
const file = ti.file_path || ti.notebook_path || ti.path;
if (!file) process.exit(0);

const allowed = process.argv.slice(2).map((p) => p.replace(/\\/g, '/').replace(/\/+$/, ''));
const cwd = input.cwd || process.cwd();
const abs = path.resolve(cwd, file);

// Resolve symlinks on the deepest folder that exists (the target may be a new file in a new folder).
function realish(p) {
  let dir = p;
  const rest = [];
  while (!fs.existsSync(dir)) {
    rest.unshift(path.basename(dir));
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return { real: path.join(fs.realpathSync(dir), ...rest), existing: fs.realpathSync(dir) };
}

const { real, existing } = realish(abs);
// git -C needs a folder: for a file that already exists, ask from its parent.
const from = fs.statSync(existing).isDirectory() ? existing : path.dirname(existing);
let root;
try {
  root = execFileSync('git', ['-C', from, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  root = fs.realpathSync(root);
} catch {
  root = fs.realpathSync(cwd);
}

const rel = path.relative(root, real).split(path.sep).join('/');
const inside = !rel.startsWith('..') && !path.isAbsolute(rel);
const ok = inside && allowed.some((a) => rel === a || rel.startsWith(a + '/'));

if (!ok) {
  console.error(
    `Blocked: ${rel || file} is outside this agent's folders (${allowed.join(', ')}). ` +
    'Do not edit it. Stop and report to the lead what you need changed and why.'
  );
  process.exit(2);
}
process.exit(0);
