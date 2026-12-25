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

/** Figma explains a refusal in the body: { status, err } or { error, message }. */
export function figmaError(status, body, retryAfter = null) {
  let reason = null;
  try {
    const { err, message } = JSON.parse(body);
    reason = [err, message].find((value) => typeof value === 'string' && value);
  } catch { /* Not JSON, such as the page of a proxy, which explains nothing. */ }
  const seconds = Number(retryAfter);
  const retry = seconds > 0 ? `. Try again after ${new Date(Date.now() + seconds * 1000).toISOString()}` : '';
  return new Error(`Figma API returned HTTP ${status}${reason ? `: ${reason.replace(/\s+/g, ' ').slice(0, 300)}` : ''}${retry}`);
}

export async function fetchFigmaNode(endpoint, token) {
  try {
    const response = await fetch(endpoint, { headers: { 'X-Figma-Token': token } });
    if (!response.ok) throw figmaError(response.status, await response.text(), response.headers.get('retry-after'));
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
  if (status !== 200) throw figmaError(status, output.slice(0, split));
  return JSON.parse(output.slice(0, split));
}
