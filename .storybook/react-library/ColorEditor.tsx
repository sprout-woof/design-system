import { useEffect, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { addons } from 'storybook/preview-api';
import css from '../../examples/react/theme.css?raw';
import { useColors, withTheme } from '../../examples/react/theme';
import { linkedToken, matchTokens, originalColors, resolveColors, tokenColors, tokenLink } from '../../scripts/react-library/colors.mjs';
import { PUBLISH, REQUEST_STATE, SAVE, STATE, type LibraryState } from './constants';

type Colors = Record<string, string>;
interface StoryModule { default: { title: string }; Example: { render: () => ReactNode } }

const original: Colors = originalColors(css);
const stories = Object.values(import.meta.glob<StoryModule>('../../examples/react/*.stories.tsx', { eager: true }));
const sources = Object.values(import.meta.glob<string>('../../examples/react/{ui,demos}/*.tsx', { eager: true, query: '?raw', import: 'default' })).join('\n');
const tokenFiles = import.meta.glob<object>('../../design-data/*/tokens.json', { eager: true, import: 'default' });
const changeFiles = import.meta.glob<Colors>('../../examples/react/projects/*/colors.json', { eager: true, import: 'default' });
/** Every Figma project, with its design tokens and the colors it changes. */
const projects = [...new Set(Object.keys(import.meta.glob('../../examples/figma/*/*/*/manifest.json')).map((path) => path.split('/')[4]))].sort().map((name) => ({
  name,
  tokens: tokenColors(tokenFiles[`../../design-data/${name}/tokens.json`]) as Colors,
  saved: changeFiles[`../../examples/react/projects/${name}/colors.json`] ?? {},
}));
const LAST = 'react-library/project';

const LABELS: Record<string, string> = {
  background: '바탕', foreground: '기본 글자', card: '카드·배너 배경', popover: '떠 있는 창 배경', primary: '강조', secondary: '보조', muted: '흐린 배경',
  accent: '마우스를 올렸을 때', destructive: '경고·삭제', border: '테두리', input: '입력창 테두리', ring: '포커스 테두리', sidebar: '사이드바',
};
const label = (name: string) => {
  const base = name.replace(/-foreground$/, '');
  return `${LABELS[base] ?? base}${base === name ? '' : ' 글자'}`;
};
/** Colors that no added component uses would change nothing on this page. */
const used = Object.keys(original).filter((name) => ['background', 'foreground', 'border'].includes(name) || new RegExp(`-${name}(?![a-z-])`).test(sources));

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
/** Any CSS color as red, green and blue. */
function rgb(color: string) {
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}
const toHex = (color: string) => `#${rgb(color).map((part) => part.toString(16).padStart(2, '0')).join('')}`;
function contrast(one: string, other: string) {
  const [light, dark] = [one, other].map((color) => {
    const [red, green, blue] = rgb(color).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }).sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const button: CSSProperties = { padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: 6, background: 'white', color: '#1f2937', cursor: 'pointer' };
const main: CSSProperties = { ...button, border: '1px solid #1d4ed8', background: '#1d4ed8', color: 'white' };
const off: CSSProperties = { opacity: 0.45, cursor: 'default' };

function Editor() {
  const channel = addons.getChannel();
  const [name, setName] = useState(() => localStorage.getItem(LAST) ?? '');
  const { name: project, tokens, saved } = projects.find((item) => item.name === name) ?? projects[0];
  // Everything the project changes, saved or not. null until something is edited.
  const [draft, setDraft] = useState<Colors | null>(null);
  const [state, setState] = useState<Partial<LibraryState>>({});
  // Saving reloads this page, so ask how it went.
  useEffect(() => { channel.on(STATE, setState); channel.emit(REQUEST_STATE); return () => channel.off(STATE, setState); }, [channel]);

  const changes = draft ?? saved;
  const resolved: Colors = resolveColors(changes, tokens);
  useColors(resolved);
  const current: Colors = Object.fromEntries(Object.entries(original).map(([color, value]) => [color, resolved[color] ?? toHex(value)]));
  const change = (next: Colors) => setDraft({ ...changes, ...next });
  const restore = (color: string) => setDraft(Object.fromEntries(Object.entries(changes).filter(([other]) => other !== color)));
  const changed = [...new Set([...Object.keys(changes), ...Object.keys(saved)])].filter((color) => changes[color] !== saved[color]);
  const busy = ['adding', 'saving', 'publishing'].includes(state.status ?? '');
  /** The contrast of a text color with its background, when it is below what WCAG asks for. */
  const low = (name: string) => {
    const background = name === 'foreground' ? 'background' : name.replace(/-foreground$/, '');
    const ratio = background !== name && current[background] ? contrast(current[name], current[background]) : 21;
    return ratio < 4.5 ? ratio.toFixed(1) : null;
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', height: '100vh', font: '14px/1.4 system-ui, sans-serif', color: '#1f2937', background: 'white' }}>
      <section aria-label="색상" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, borderRight: '1px solid #e2e8f0', background: '#f8fafc' }}>
        <div style={{ padding: 16, display: 'grid', gap: 8, borderBottom: '1px solid #e2e8f0' }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>색상 수정</h1>
          <p style={{ margin: 0 }}>이 프로젝트의 React 컴포넌트에만 적용됩니다. 원본과 Figma는 바뀌지 않습니다.</p>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>프로젝트
            <select value={project} disabled={changed.length > 0} style={{ ...button, flex: 1 }} onChange={(event) => { localStorage.setItem(LAST, event.target.value); setName(event.target.value); setDraft(null); }}>
              {projects.map((item) => <option key={item.name}>{item.name}</option>)}
            </select>
          </label>
          <button type="button" style={button} onClick={() => change(matchTokens(Object.keys(original), tokens))}>이름이 같은 디자인 토큰에 연결</button>
        </div>
        <ul style={{ flex: 1, minHeight: 0, overflowY: 'auto', margin: 0, padding: '8px 16px', listStyle: 'none' }}>
          {used.map((color) => (
            <li key={color} style={{ display: 'grid', gridTemplateColumns: '32px 1fr 116px', gap: 10, alignItems: 'center', padding: '6px 0' }}>
              <input type="color" aria-label={`${label(color)} 색`} value={current[color]} onChange={(event) => change({ [color]: event.target.value })}
                style={{ width: 32, height: 32, padding: 0, border: '1px solid #cbd5e1', borderRadius: 6, cursor: 'pointer' }} />
              <div>
                <div style={{ fontWeight: changes[color] ? 700 : 400 }}>{label(color)}</div>
                <code style={{ fontSize: 12, color: '#64748b' }}>{current[color]}</code>
                {low(color) && <div style={{ fontSize: 12, color: '#b45309' }}>배경과 대비 {low(color)}:1 (권장 4.5)</div>}
              </div>
              <select aria-label={`${label(color)} 출처`} value={changes[color] ? linkedToken(changes[color]) ?? '#' : ''} style={{ ...button, padding: '4px 6px', width: '100%' }}
                onChange={(event) => event.target.value ? change({ [color]: tokenLink(event.target.value) }) : restore(color)}>
                <option value="">원본</option>
                {changes[color] && !linkedToken(changes[color]) && <option value="#">직접 고른 색</option>}
                <optgroup label="디자인 토큰">{Object.keys(tokens).map((token) => <option key={token}>{token}</option>)}</optgroup>
              </select>
            </li>
          ))}
        </ul>
        <div style={{ padding: 16, display: 'grid', gap: 8, borderTop: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" disabled={!changed.length || busy} style={{ ...main, ...((!changed.length || busy) && off) }} onClick={() => channel.emit(SAVE, { project, colors: changes })}>{changed.length ? `${changed.length}개 저장` : '저장'}</button>
            <button type="button" disabled={!changed.length || busy} style={{ ...button, ...((!changed.length || busy) && off) }} onClick={() => setDraft(null)}>되돌리기</button>
          </div>
          <button type="button" disabled={changed.length > 0 || busy} title={changed.length ? '먼저 저장하세요' : undefined} style={{ ...button, ...((changed.length > 0 || busy) && off) }} onClick={() => channel.emit(PUBLISH)}>공개 저장소에 PR 올리기</button>
          <div role="status" style={{ minHeight: 20 }}>
            {state.status === 'saving' ? '저장하는 중…' : state.status === 'publishing' ? 'PR을 올리는 중…' : state.message}
            {state.url && <> <a href={state.url} target="_blank" rel="noreferrer" style={{ color: '#1d4ed8', textDecoration: 'underline' }}>PR 보기 ↗</a></>}
          </div>
        </div>
      </section>
      <section aria-label="미리보기" style={{ overflowY: 'auto', padding: 24, background: 'var(--background)', color: 'var(--foreground)' }}>
        {stories.map((story) => (
          <div key={story.default.title} style={{ marginBottom: 32 }}>
            <h2 style={{ margin: '0 0 12px', fontSize: 13, opacity: 0.6 }}>{story.default.title.split('/').at(-1)}</h2>
            {story.Example.render()}
          </div>
        ))}
      </section>
    </div>
  );
}

export const ColorEditor: ComponentType = () => withTheme(Editor);
