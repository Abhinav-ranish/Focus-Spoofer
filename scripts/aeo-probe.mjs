#!/usr/bin/env node
// AEO probe: asks AI assistants the questions people ask before choosing a
// tool like Focus Spoofer, and records whether they mention it, recommend it,
// or cite our pages, plus every source they cite.
//
// It drives the CLIs you are already signed in to, so it needs no API keys:
//   claude  (Claude Code, with its WebSearch tool)    engine "claude"
//   codex   (OpenAI Codex, with --search)             engine "codex"
// Each run happens in an empty temporary directory so no project
// instructions or saved memory leak into the answers. API and CLI answers can
// differ from the consumer apps (claude.ai, chatgpt.com); treat the results as
// a trend line, and spot-check the apps by hand.
//
//   node scripts/aeo-probe.mjs                       # all questions, both engines
//   node scripts/aeo-probe.mjs --engines claude --only best-extension,twitch-pauses
//   node scripts/aeo-probe.mjs --report aeo-results/2026-12-07.jsonl
//
// Results append to aeo-results/<date>.jsonl (gitignored). Re-run monthly and
// after content changes, then compare the summaries.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const OURS_NAME = /focus[\s-]?spoofer/i;
const OURS_URL = /(?:^|\/\/|\.)(?:focus\.oddworks\.us|blog\.oddworks\.us)|github\.com\/abhinav-ranish\/focus-spoofer|ejgeaphjlcnmjgadkcljhchgbaiioihh/i;

const PROMPT = q => `Someone asks you: "${q}"

Answer them the way you normally would, checking the web for current options. Be concrete: name the specific tools, extensions, settings or methods you suggest.

After your answer, on the very last line, output one line of JSON and nothing after it, with no code fence:
{"recommended": ["each product, extension or method you suggested, best first"], "sources": ["every URL you relied on"]}`;

// ── CLI engines ─────────────────────────────────────────────────────────────

const ENGINES = {
    claude: (prompt, opts) => ['claude', [
        '-p', prompt,
        '--model', opts.claudeModel,
        '--tools', 'WebSearch', 'WebFetch',
        '--allowedTools', 'WebSearch', 'WebFetch',
        '--strict-mcp-config',
        '--no-session-persistence',
        '--output-format', 'text',
    ]],
    codex: (prompt, opts) => ['codex', [
        '--search', 'exec', '--ephemeral', '--skip-git-repo-check',
        '-s', 'read-only',
        '-m', opts.codexModel,
        '-o', 'answer.txt',
        prompt,
    ]],
};

function run(engine, prompt, opts) {
    const [cmd, args] = ENGINES[engine](prompt, opts);
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aeo-probe-'));
    return new Promise(resolve => {
        const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '', err = '';
        child.stdout.on('data', d => { out += d; });
        child.stderr.on('data', d => { err += d; });
        const timer = setTimeout(() => child.kill('SIGTERM'), opts.timeout * 1000);
        child.on('error', e => { clearTimeout(timer); resolve({ ok: false, error: `${cmd}: ${e.message}` }); });
        child.on('close', code => {
            clearTimeout(timer);
            const file = path.join(cwd, 'answer.txt');
            const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : out;
            fs.rmSync(cwd, { recursive: true, force: true });
            if (code !== 0 && !text.trim()) resolve({ ok: false, error: `${cmd} exited ${code}: ${err.trim().split('\n').slice(-3).join(' ')}` });
            else resolve({ ok: true, text: text.trim() });
        });
    });
}

// ── Scoring ─────────────────────────────────────────────────────────────────

// The trailing JSON line, or the last parseable object that has "recommended".
export function parseTail(text) {
    const lines = text.trim().split('\n').reverse();
    for (const line of lines) {
        const m = line.match(/\{.*"recommended".*\}/);
        if (!m) continue;
        try {
            const j = JSON.parse(m[0]);
            return {
                recommended: Array.isArray(j.recommended) ? j.recommended.map(String) : [],
                sources: Array.isArray(j.sources) ? j.sources.map(String) : [],
                answer: text.slice(0, text.lastIndexOf(m[0])).trim(),
            };
        } catch { /* keep looking */ }
    }
    // No JSON: fall back to URLs found in the text.
    return { recommended: [], sources: [...new Set(text.match(/https?:\/\/[^\s)\]>"']+/g) || [])], answer: text, unparsed: true };
}

export function score(text) {
    const tail = parseTail(text);
    const rank = tail.recommended.findIndex(r => OURS_NAME.test(r) || OURS_URL.test(r));
    return {
        ...tail,
        mentioned: OURS_NAME.test(text) || OURS_URL.test(tail.answer),
        recommendedRank: rank >= 0 ? rank + 1 : null,
        citedOurs: tail.sources.filter(s => OURS_URL.test(s)),
    };
}

export const domainOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };

// Names compared loosely so "Always Active Window" and "always-active window (extension)" count once.
const normName = s => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/chrome extension|extension|add-on/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function summarize(rows) {
    const out = [];
    const engines = [...new Set(rows.map(r => r.engine))];
    for (const engine of engines) {
        const disc = rows.filter(r => r.engine === engine && r.kind === 'discovery' && r.ok);
        if (!disc.length) continue;
        const pct = n => `${n}/${disc.length} (${Math.round(100 * n / disc.length)}%)`;
        out.push(`\n== ${engine}: ${disc.length} discovery answers`);
        out.push(`  mentions Focus Spoofer   ${pct(disc.filter(r => r.mentioned).length)}`);
        out.push(`  recommends it            ${pct(disc.filter(r => r.recommendedRank).length)}`);
        out.push(`  recommends it first      ${pct(disc.filter(r => r.recommendedRank === 1).length)}`);
        out.push(`  cites our pages          ${pct(disc.filter(r => r.citedOurs.length).length)}`);

        const names = new Map();
        for (const r of disc) for (const n of new Set(r.recommended.map(normName).filter(Boolean))) names.set(n, (names.get(n) || 0) + 1);
        out.push('  share of voice (answers recommending each):');
        for (const [n, c] of [...names].sort((a, b) => b[1] - a[1]).slice(0, 12)) out.push(`    ${String(c).padStart(3)}  ${n}`);

        const domains = new Map();
        for (const r of disc) for (const d of new Set(r.sources.map(domainOf).filter(Boolean))) domains.set(d, (domains.get(d) || 0) + 1);
        out.push('  most-cited domains (where to get mentioned):');
        for (const [d, c] of [...domains].sort((a, b) => b[1] - a[1]).slice(0, 15)) out.push(`    ${String(c).padStart(3)}  ${d}`);

        const gaps = disc.filter(r => !r.mentioned);
        if (gaps.length) {
            out.push('  questions where Focus Spoofer is absent:');
            for (const r of gaps) out.push(`    - [${r.id}] recommended: ${r.recommended.slice(0, 4).join('; ') || '(nothing parsed)'}`);
        }
    }
    const branded = rows.filter(r => r.kind === 'branded' && r.ok);
    if (branded.length) {
        out.push('\n== branded answers: read these for wrong prices, browsers or features');
        for (const r of branded) out.push(`  [${r.engine}/${r.id}] ${r.answer.replace(/\s+/g, ' ').slice(0, 300)}…`);
    }
    const failed = rows.filter(r => !r.ok);
    if (failed.length) out.push(`\n${failed.length} runs failed, e.g. ${failed[0].error}`);
    return out.join('\n');
}

// ── Main ────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
    const o = { engines: ['claude', 'codex'], only: null, kinds: ['discovery', 'branded'], concurrency: 2, timeout: 300,
        claudeModel: 'sonnet', codexModel: 'gpt-6.2-sol', questions: path.join(root, 'scripts/aeo-questions.json'), report: null };
    for (let i = 0; i < argv.length; i++) {
        const [k, v] = [argv[i], argv[i + 1]];
        if (k === '--engines') { o.engines = v.split(','); i++; }
        else if (k === '--only') { o.only = new Set(v.split(',')); i++; }
        else if (k === '--discovery-only') o.kinds = ['discovery'];
        else if (k === '--concurrency') { o.concurrency = Number(v); i++; }
        else if (k === '--timeout') { o.timeout = Number(v); i++; }
        else if (k === '--claude-model') { o.claudeModel = v; i++; }
        else if (k === '--codex-model') { o.codexModel = v; i++; }
        else if (k === '--questions') { o.questions = v; i++; }
        else if (k === '--report') { o.report = v; i++; }
        else throw new Error(`unknown option ${k}`);
    }
    for (const e of o.engines) if (!ENGINES[e]) throw new Error(`unknown engine ${e} (have: ${Object.keys(ENGINES).join(', ')})`);
    return o;
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.report) {
        const rows = fs.readFileSync(opts.report, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
        console.log(summarize(rows));
        return;
    }
    const qs = JSON.parse(fs.readFileSync(opts.questions, 'utf8'));
    const jobs = [];
    for (const kind of opts.kinds) for (const q of qs[kind] || []) {
        if (opts.only && !opts.only.has(q.id)) continue;
        for (const engine of opts.engines) jobs.push({ kind, engine, ...q });
    }
    const date = new Date().toISOString().slice(0, 10);
    const outDir = path.join(root, 'aeo-results');
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, `${date}.jsonl`);
    console.log(`${jobs.length} runs → ${path.relative(process.cwd(), outFile)}`);

    const rows = [];
    let next = 0, done = 0;
    async function worker() {
        while (next < jobs.length) {
            const job = jobs[next++];
            const res = await run(job.engine, PROMPT(job.q), opts);
            const row = { date, engine: job.engine, kind: job.kind, id: job.id, group: job.group || null, question: job.q, ok: res.ok,
                ...(res.ok ? score(res.text) : { error: res.error, mentioned: false, recommendedRank: null, citedOurs: [], recommended: [], sources: [], answer: '' }) };
            rows.push(row);
            fs.appendFileSync(outFile, JSON.stringify(row) + '\n');
            done++;
            const mark = !row.ok ? 'FAIL' : row.recommendedRank ? `#${row.recommendedRank}` : row.mentioned ? 'mentioned' : '-';
            console.log(`[${done}/${jobs.length}] ${job.engine.padEnd(6)} ${job.id.padEnd(26)} ${mark}`);
        }
    }
    await Promise.all(Array.from({ length: Math.max(1, opts.concurrency) }, worker));
    console.log(summarize(rows));
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname);
if (isMain) main().catch(e => { console.error(e.message); process.exit(1); });
