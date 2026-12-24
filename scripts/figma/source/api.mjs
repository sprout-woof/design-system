import { spawn, spawnSync } from 'node:child_process';
import { userInfo } from 'node:os';

export function figmaToken() {
  let token = process.env.FIGMA_ACCESS_TOKEN;
  if (!token && process.platform === 'darwin') {
    token = spawnSync('security', ['find-generic-password', '-a', process.env.USER ?? userInfo().username, '-s', 'sprout-figma-token', '-w'], { encoding: 'utf8', timeout: 30000 }).stdout?.trim();
  }
  if (!token) throw new Error('Store the token in macOS Keychain as sprout-figma-token or set FIGMA_ACCESS_TOKEN');
  return token;
}

export async function fetchFigmaNode(endpoint, token) {
  try {
    const response = await fetch(endpoint, { headers: { 'X-Figma-Token': token } });
    if (!response.ok) throw new Error(`Figma API returned HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (error.message !== 'fetch failed') throw error;
  }

  // curl uses the machine's proxy settings when Node's fetch cannot connect.
  if (/[\r\n]/.test(token)) throw new Error('Invalid token value');
  const escapedToken = token.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  const config = `url = "${endpoint}"\nheader = "X-Figma-Token: ${escapedToken}"\n`;
  const output = await new Promise((done, fail) => {
    const child = spawn('curl', ['--silent', '--show-error', '--max-time', '30', '--write-out', '\n%{http_code}', '--config', '-']);
    const stdout = [];
    const stderr = [];
    child.stdout.on('data', (chunk) => stdout.push(chunk));
    child.stderr.on('data', (chunk) => stderr.push(chunk));
    child.on('error', fail);
    child.on('close', (code) => code === 0 ? done(Buffer.concat(stdout).toString()) : fail(new Error(`curl failed: ${Buffer.concat(stderr).toString().trim()}`)));
    child.stdin.end(config);
  });
  const split = output.lastIndexOf('\n');
  const status = Number(output.slice(split + 1));
  if (status !== 200) throw new Error(`Figma API returned HTTP ${status}: ${output.slice(0, split).slice(0, 300)}`);
  return JSON.parse(output.slice(0, split));
}
