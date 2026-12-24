#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const fixturePath = 'test/fixtures/button-node.json';
// Snapshot tokens, so a sync that changes design-data cannot break these checks.
const fixtureArgs = ['convert:figma', '--input', fixturePath, '--tokens', 'test/fixtures/tokens.json', '--out', 'generated'];
const checks = [
  { name: 'component names', args: ['run', 'validate:design'] },
  { name: 'tests', args: ['test'] },
  { name: 'library build', args: ['build'] },
  { name: 'Figma strict design', args: [...fixtureArgs, '--strict-design'] },
  { name: 'preview components', args: fixtureArgs },
  { name: 'preview build', args: ['run', 'preview:build'] },
];

export function fixtureLine(source, nodeId) {
  const needle = `"id": "${nodeId}"`;
  const index = source.split('\n').findIndex((line) => line.includes(needle));
  return index < 0 ? null : index + 1;
}

export function diagnosticsFromOutput(name, output, fixture) {
  const diagnostics = [];
  for (const match of output.matchAll(/^\s*-\s+(.+?) \((\d+:\d+)\): (.+)$/gm)) {
    diagnostics.push({ check: name, message: `${match[1]} (${match[2]}): ${match[3]}`, path: fixturePath, line: fixtureLine(fixture, match[2]) });
  }
  for (const line of output.split('\n')) {
    if (/^\s*(?:WARN\b|warning\s*:|::warning)/i.test(line)) {
      diagnostics.push({ check: name, message: line.trim(), path: null, line: null });
    }
  }
  return diagnostics;
}

function runCheck(args) {
  return new Promise((done) => {
    const child = spawn('pnpm', args, { env: { ...process.env, CI: '1' } });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => {
        const value = chunk.toString();
        process.stdout.write(value);
        output += value;
      });
    }
    child.on('error', (error) => done({ code: 1, output: `${output}\n${error.message}` }));
    child.on('close', (code) => done({ code: code ?? 1, output }));
  });
}

async function main() {
  const fixture = await readFile(fixturePath, 'utf8');
  const diagnostics = [];
  const results = [];
  for (const check of checks) {
    process.stdout.write(`\n--- ${check.name} ---\n`);
    const result = await runCheck(check.args);
    const found = diagnosticsFromOutput(check.name, result.output, fixture);
    diagnostics.push(...found);
    if (result.code !== 0 && found.length === 0) {
      diagnostics.push({ check: check.name, message: result.output.trim().slice(-3000) || `pnpm ${check.args.join(' ')} failed`, path: null, line: null });
    }
    results.push({ check: check.name, exitCode: result.code });
  }
  const report = JSON.stringify({ diagnostics, results });
  const path = process.env.CI_DIAGNOSTICS_PATH ?? resolve('generated/ci-diagnostics.json');
  await writeFile(path, JSON.stringify({ diagnostics, results }, null, 2) + '\n');
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `report=${Buffer.from(report).toString('base64')}\n`);
  }
  if (results.some((result) => result.exitCode !== 0)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error); process.exitCode = 1; });
}
