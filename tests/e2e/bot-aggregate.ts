// Reads artifacts/m3-bot/data/*.json (written by bot-playtest.spec.ts) and writes artifacts/m3-bot/summary.md.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'artifacts', 'm3-bot');
const data = join(dir, 'data');
interface Shot { angle: number; power: number; predicted: string; announced: string; assisted: boolean; misses: number }
interface Session { shots: Shot[]; cancelled: number; madeOnShot: number | null }
const pct = (n: number, d: number): string => (d === 0 ? 'n/a' : `${((100 * n) / d).toFixed(1)}% (${n}/${d})`);
const q = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? NaN;
};
const lines: string[] = [];
for (const vp of ['desktop', 'portrait']) {
  const sessions: Session[] = readdirSync(data)
    .filter((f) => f.startsWith(`${vp}-`) && /-\d+\.json$/.test(f))
    .flatMap((f) => (JSON.parse(readFileSync(join(data, f), 'utf8')) as { sessions: Session[] }).sessions);
  const n = sessions.length;
  const by = (k: number): number => sessions.filter((s) => s.madeOnShot !== null && s.madeOnShot <= k).length;
  const all = sessions.flatMap((s) => s.shots);
  const firsts = sessions.map((s) => s.shots[0]).filter((s): s is Shot => s !== undefined);
  const madeShots = all.filter((s) => s.announced !== 'miss');
  const mismatch = all.filter((s) => (s.predicted === 'miss') !== (s.announced === 'miss')).length;
  lines.push(`## ${vp} (${vp === 'desktop' ? '1280x800 mouse' : '390x844 touch'}), ${n} sessions, ${all.length} shots`);
  lines.push(`- make on try 1: ${pct(by(1), n)}`, `- made by try 2: ${pct(by(2), n)}`, `- made by try 3: ${pct(by(3), n)}`);
  lines.push(`- made within 8 shots: ${pct(by(8), n)}`);
  lines.push(`- assisted makes (widened window only): ${pct(madeShots.filter((s) => s.assisted).length, madeShots.length)} of makes`);
  lines.push(`- cancelled swipes (input produced no shot): ${sessions.reduce((a, s) => a + s.cancelled, 0)}`);
  lines.push(`- unit-model vs page outcome mismatches: ${mismatch}`);
  const pw = firsts.map((s) => s.power), an = firsts.map((s) => Math.abs(s.angle));
  lines.push(`- try-1 power: p10 ${q(pw, 0.1).toFixed(2)}, p25 ${q(pw, 0.25).toFixed(2)}, median ${q(pw, 0.5).toFixed(2)}, p75 ${q(pw, 0.75).toFixed(2)}, p90 ${q(pw, 0.9).toFixed(2)}; idealPower 0.55, base window 0.23..0.87`);
  lines.push(`- try-1 power histogram (0.1 bins): ${Array.from({ length: 10 }, (_, i) => pw.filter((p) => p >= i / 10 && (p < (i + 1) / 10 || (i === 9 && p <= 1))).length).join(' ')}`);
  lines.push(`- try-1 |angle|: median ${q(an, 0.5).toFixed(2)}, p90 ${q(an, 0.9).toFixed(2)} rad; base window 0.32`);
  lines.push(`- try-1 power outside base window: ${pct(pw.filter((p) => Math.abs(p - 0.55) > 0.32).length, pw.length)}; angle outside: ${pct(an.filter((a) => a > 0.32).length, an.length)}`);
  const miss1 = firsts.filter((s) => s.announced === 'miss');
  lines.push(`- try-1 misses: too soft (power<0.23) ${miss1.filter((s) => s.power < 0.23).length}, too hard (>0.87) ${miss1.filter((s) => s.power > 0.87).length}, other ${miss1.filter((s) => s.power >= 0.23 && s.power <= 0.87).length}`, '');
}
for (const vp of ['desktop', 'portrait']) {
  try {
    const { rows } = JSON.parse(readFileSync(join(data, `keyboard-${vp}.json`), 'utf8')) as { rows: Array<{ label: string; result: string }> };
    lines.push(`## keyboard-only (${vp})`, ...rows.map((r) => `- ${r.label}: ${r.result || 'none'}`), '');
  } catch { /* not run */ }
}
writeFileSync(join(dir, 'summary.md'), lines.join('\n'));
console.log(lines.join('\n'));
