import React, { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Button, Form, Link } from 'storybook/internal/components';
import { useChannel, useStorybookApi, useStorybookState } from 'storybook/manager-api';
import { createPatch, isEmpty, mergePatch, requestBlock, requestIssue } from '../../scripts/react-library/changes.mjs';
import { cleanName, linkedToken, matchTokens, resolveColor, tokenLink } from '../../scripts/react-library/overrides.mjs';
import { InstanceBar } from './InstanceBar';
import { REPOSITORY } from '../figma-sync/constants';
import { CONTEXT, EDIT, INSTANCE, isStatic, PANEL, PICKER_READY, PUBLISH, REQUEST_STATE, SAVE, SELECTED, STATE, type Changes, type LibraryState, type Overrides, type ProjectContext, type SelectedPart } from './constants';
import { partLabel, themeLabel } from './labels';

const WEIGHTS = { 300: '얇게', 400: '보통', 500: '중간', 600: '조금 굵게', 700: '굵게', 800: '아주 굵게' };
const row: CSSProperties = { display: 'grid', gridTemplateColumns: '84px 1fr', gap: 10, alignItems: 'center', padding: '5px 0' };
const swatch: CSSProperties = { width: 32, height: 32, padding: 0, border: '1px solid #94a3b8', borderRadius: 6, background: 'none', cursor: 'pointer', flex: 'none' };
const note: CSSProperties = { fontSize: 12, opacity: 0.75 };

/** null puts the original back. */
type OnChange = (value: string | null) => void;
const without = <T,>(changes: Record<string, T>, name: string): Record<string, T> => Object.fromEntries(Object.entries(changes).filter(([other]) => other !== name));
const patchKey = (project: string) => `react-library/changes/${project}`;
/** Unsaved changes of the published Storybook, which outlive a reload until they are published. */
function storedPatch(project: string, saved: Overrides): Overrides {
  if (!isStatic) return {};
  try {
    const patch: Overrides = JSON.parse(localStorage.getItem(patchKey(project)) ?? '{}');
    // An added instance was published when its component has one with that name.
    const published = Object.entries(patch.instances ?? {}).filter(([key, name]) => key.includes('/new-')
      && Object.entries(saved.instances ?? {}).some(([other, taken]) => taken === name && other.split('/')[0] === key.split('/')[0])).map(([key]) => key);
    const rest = <T,>(group: Record<string, T> = {}): Record<string, T> => Object.fromEntries(Object.entries(group).filter(([key]) => !published.includes(key)));
    return { ...patch, components: rest(patch.components), instances: rest(patch.instances) };
  } catch { return {}; }
}
function contrast(one: string, other: string) {
  const [light, dark] = [one, other].map((color) => {
    const [red, green, blue] = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }).sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
/** Whether this computer has the font: text in it is then not as wide as in both fallbacks. */
function hasFont(font: string) {
  const context = document.createElement('canvas').getContext('2d')!;
  const width = (family: string) => { context.font = `40px ${family}`; return context.measureText('mmmMWliIO가나다').width; };
  return ['monospace', 'serif'].some((fallback) => width(`"${font}", ${fallback}`) !== width(fallback));
}

const Row = ({ label, changed, children }: { label: string; changed: boolean; children: ReactNode }) => (
  <div style={row}><span style={{ fontWeight: changed ? 700 : 400 }}>{label}</span><div style={{ display: 'flex', gap: 8, minWidth: 0 }}>{children}</div></div>
);

function ColorRow({ label, value, shown, tokens, onChange }: { label: string; value?: string; shown: string | null; tokens: Changes; onChange: OnChange }) {
  const color = resolveColor(value, tokens) ?? shown;
  return (
    <Row label={label} changed={Boolean(value)}>
      <input type="color" aria-label={`${label} 색`} title={color ?? '지금은 색이 없음'} value={color ?? '#ffffff'} onChange={(event) => onChange(event.target.value)} style={{ ...swatch, opacity: color ? 1 : 0.35 }} />
      <Form.Select aria-label={`${label} 출처`} value={value ? linkedToken(value) ?? '#' : ''} onChange={(event) => { const { value: token } = event.currentTarget; onChange(token ? tokenLink(token) : null); }} style={{ flex: 1, minWidth: 0 }}>
        <option value="">원본</option>
        {value && !linkedToken(value) && <option value="#">직접 고른 색 {value}</option>}
        {Object.keys(tokens).map((token) => <option key={token} value={token}>토큰 {token}</option>)}
      </Form.Select>
    </Row>
  );
}

function FontRow({ value, shown, fonts, onChange }: { value?: string; shown: string; fonts: string[]; onChange: OnChange }) {
  const [text, setText] = useState(value ?? '');
  useEffect(() => setText(value ?? ''), [value]);
  const apply = () => { const font = text.trim(); if (font !== (value ?? '')) onChange(font || null); };
  return (
    <>
      <Row label="글꼴" changed={Boolean(value)}>
        <Form.Input aria-label="글꼴" list="react-library-fonts" placeholder={shown} value={text} style={{ flex: 1, minWidth: 0 }}
          onChange={(event) => { const next = event.currentTarget.value; setText(next); if (fonts.includes(next) || !next) onChange(next || null); }}
          onBlur={apply} onKeyDown={(event) => { if (event.key === 'Enter') apply(); }} />
        <datalist id="react-library-fonts">{fonts.map((font) => <option key={font} value={font} />)}</datalist>
      </Row>
      {value && !hasFont(value) && <div role="note" style={note}>이 컴퓨터에 "{value}" 글꼴이 없어 기본 글꼴로 보입니다.</div>}
    </>
  );
}

/** Changes the part that was pressed in the preview, or the whole project when none is. */
export function EditPanel({ active: rendered }: { active: boolean }) {
  const api = useStorybookApi();
  const { storyId, layout, index } = useStorybookState();
  const story = api.getCurrentStoryData();
  // Storybook can keep a panel active out of sight, where another tab is selected.
  const active = rendered && api.getSelectedPanel() === PANEL;
  const place = story?.importPath?.match(/\/examples\/react\/projects\/([^/]+)\/([^/]+)\//);
  const project = active && api.getIsPanelShown() && layout ? (place?.[1] ?? null) : null;
  const instance: string | undefined = story?.type === 'story' ? story.parameters?.reactInstance : undefined;
  // An instance that is not published yet has no story, so it is shown in the open one.
  const [pending, setPending] = useState<string | null>(null);
  const component = pending ?? `${place?.[2] ?? ''}${instance ? `/${instance}` : ''}`;
  const [context, setContext] = useState<ProjectContext | null>(null);
  const [part, setPart] = useState<SelectedPart | null>(null);
  const [state, setState] = useState<Partial<LibraryState>>({});
  const [message, setMessage] = useState<string | null>(null);
  // Unsaved changes by project, as what differs from the saved ones.
  const [patches, setPatches] = useState<Record<string, Overrides>>({});
  const known = context?.project === project ? context : null;
  const patch = known ? patches[known.project] ?? storedPatch(known.project, known.saved) : {};
  const overrides: Overrides = known ? mergePatch(known.saved, patch) : {};
  const keep = (next: Overrides) => {
    if (!known) return;
    const changes: Overrides = createPatch(known.saved, next);
    setPatches({ ...patches, [known.project]: changes });
    if (!isStatic) return;
    if (isEmpty(changes)) localStorage.removeItem(patchKey(known.project)); else localStorage.setItem(patchKey(known.project), JSON.stringify(changes));
  };
  const tell = () => emit(EDIT, { project, part: part?.part ?? null, overrides: known ? overrides : undefined, view: pending });
  const emit = useChannel({ [CONTEXT]: setContext, [SELECTED]: setPart, [STATE]: setState, [PICKER_READY]: () => { emit(EDIT, { project: null }); tell(); } }, [project, part?.part, known, overrides, pending]);
  useEffect(() => { if (!isStatic) emit(REQUEST_STATE); }, []);
  useEffect(() => { setPart(null); setPending(null); }, [storyId]);
  useEffect(tell, [project, part?.part, known, JSON.stringify(overrides), pending]);
  // The preview must not keep reacting to presses when this panel is gone.
  useEffect(() => () => emit(EDIT, { project: null }), []);
  // Open an added instance as soon as Storybook has found its story. The answer can also come after a reload of the preview.
  const [adding, setAdding] = useState(false);
  const added = adding && state.added ? `${storyId?.split('--')[0]}--${state.added.id}` : null;
  const found = Boolean(added && index?.[added]);
  useEffect(() => {
    if (!added || !found) return;
    // The list knows the story a moment before the preview has loaded it.
    const timer = window.setTimeout(() => { setAdding(false); api.selectStory(added); }, 800);
    return () => window.clearTimeout(timer);
  }, [added, found]);
  useEffect(() => { if (state.status === 'failed') setAdding(false); }, [state]);
  if (!active) return null;
  if (!project || !known) return <p style={{ padding: 16 }}>프로젝트 안의 React 컴포넌트를 고르세요.</p>;

  const { tokens, saved, colors, fonts } = known;
  const { theme = {}, components = {}, instances = {} } = overrides;
  const parts = components[component] ?? {};
  const changes = part ? parts[part.part] ?? {} : theme;
  const change = (name: string): OnChange => (value) => {
    const next = value === null ? without(changes, name) : { ...changes, [name]: value };
    keep(part ? { ...overrides, components: { ...components, [component]: { ...parts, [part.part]: next } } } : { ...overrides, theme: next });
  };
  const changed: Overrides = createPatch(saved, overrides);
  const unsaved = !isEmpty(changed);
  /** Only in the published Storybook: an instance is a change like any other until it is published. */
  const nameInstance = (key: string, name: string) => {
    try {
      const others = Object.entries(instances).filter(([other]) => other !== key && other.split('/')[0] === key.split('/')[0]).map(([, taken]) => taken);
      keep({ ...overrides, instances: { ...instances, [key]: cleanName(name, others) } });
      if (key.includes('/new-')) { setPart(null); setPending(key); }
      setMessage(null);
    } catch (error) { setMessage((error as Error).message); }
  };
  const request = async () => {
    const { url, pasted } = requestIssue(REPOSITORY, project, changed);
    if (pasted) await navigator.clipboard.writeText(requestBlock(project, changed));
    window.open(url, '_blank', 'noopener');
    setMessage(pasted ? '바꾼 내용을 복사했습니다. 열린 GitHub 이슈에 붙여 넣고 제출하면 PR이 만들어집니다.' : '열린 GitHub 이슈를 제출하면 PR이 만들어집니다. 병합되면 이 사이트에 반영됩니다.');
  };
  const busy = ['adding', 'saving', 'publishing'].includes(state.status ?? '');
  const now = (name: 'text' | 'background') => resolveColor(changes[name], tokens) ?? part?.[name];
  const ratio = part && now('text') ? contrast(now('text')!, now('background') ?? part.behind) : 21;
  const font = (family: string) => family.split(',')[0].replaceAll('"', '');

  return (
    <div style={{ padding: 16, display: 'grid', gap: 12, fontSize: 13 }}>
      <InstanceBar key={`${storyId} ${pending}`} component={place![2]} name={pending || instance ? instances[component] ?? null : null} isInstance={Boolean(pending || instance)} busy={busy}
        added={Object.entries(instances).filter(([key]) => key.startsWith(`${place![2]}/new-`)).map(([key, name]) => ({ key, name }))} pending={pending} onShow={(key) => { setPart(null); setPending(key); }}
        onAdd={(name) => isStatic ? nameInstance(`${place![2]}/new-${Date.now().toString(36)}`, name) : (setAdding(true), emit(INSTANCE, { project, component: place![2], name }))}
        onRename={(name) => isStatic ? nameInstance(component, name) : emit(INSTANCE, { project, component: place![2], id: instance, name })}
        onRemove={() => {
          // Its unsaved changes would otherwise be saved to a file that is gone.
          keep({ ...overrides, components: without(components, component), instances: isStatic ? without(instances, component) : instances });
          setPart(null);
          setPending(null);
          if (!isStatic) emit(INSTANCE, { project, component: place![2], id: instance });
          if (instance && !pending) api.selectStory(`${storyId.split('--')[0]}--original`);
        }} />
      {part ? (
        <section aria-label="선택한 부분">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 15 }}>{partLabel(part.part)}</strong><div style={note}>{part.part}</div></div>
            <Button ariaLabel={false} size="small" onClick={() => setPart(null)}>선택 해제</Button>
          </div>
          {part.text && <ColorRow label="글자" value={changes.text} shown={part.text} tokens={tokens} onChange={change('text')} />}
          <ColorRow label="배경" value={changes.background} shown={part.background} tokens={tokens} onChange={change('background')} />
          {part.border && <ColorRow label="테두리" value={changes.border} shown={part.border} tokens={tokens} onChange={change('border')} />}
          {ratio < 4.5 && <div role="note" style={note}>글자와 배경의 대비가 {ratio.toFixed(1)}:1입니다. 4.5:1 이상을 권장합니다.</div>}
          {part.text && <>
            <FontRow key={part.part} value={changes.font} shown={font(part.font)} fonts={fonts} onChange={change('font')} />
            <Row label="크기" changed={Boolean(changes.size)}>
              <Form.Input type="number" aria-label="크기" min={8} max={99} placeholder={String(part.size)} value={changes.size ? parseInt(changes.size, 10) : ''} style={{ flex: 1, minWidth: 0 }}
                onChange={(event) => { const size = parseInt(event.currentTarget.value, 10); change('size')(size ? `${Math.min(size, 99)}px` : null); }} />
              <span style={{ alignSelf: 'center' }}>px</span>
            </Row>
            <Row label="굵기" changed={Boolean(changes.weight)}>
              <Form.Select aria-label="굵기" value={changes.weight ?? ''} onChange={(event) => change('weight')(event.currentTarget.value || null)} style={{ flex: 1, minWidth: 0 }}>
                <option value="">원본 ({part.weight})</option>
                {Object.entries(WEIGHTS).map(([weight, name]) => <option key={weight} value={weight}>{name} ({weight})</option>)}
              </Form.Select>
            </Row>
          </>}
          <p style={{ ...note, margin: '8px 0 0' }}>{pending || instance ? '이 인스턴스에서만 바뀝니다. 원본을 고르면 Original의 값을 따릅니다.' : `${project}의 ${component}에서 같은 부분은 모두 함께 바뀝니다. 인스턴스도 따로 바꾸지 않은 값은 함께 바뀝니다.`}</p>
        </section>
      ) : (
        <section aria-label="프로젝트 전체">
          <p style={{ margin: '0 0 12px' }}><strong>미리보기에서 바꿀 부분을 누르세요.</strong><br />제목, 버튼, 배경을 따로 바꿀 수 있습니다.</p>
          <details>
            <summary style={{ cursor: 'pointer', padding: '4px 0' }}>{project} 전체에 적용할 색과 글꼴</summary>
            <FontRow value={theme.font} shown="원본" fonts={fonts} onChange={change('font')} />
            <Button ariaLabel={false} size="small" onClick={() => keep({ ...overrides, theme: { ...theme, ...matchTokens(Object.keys(colors), tokens) } })}>이름이 같은 디자인 토큰에 연결</Button>
            {Object.entries(colors).map(([name, original]) => <ColorRow key={name} label={themeLabel(name)} value={theme[name]} shown={original} tokens={tokens} onChange={change(name)} />)}
          </details>
        </section>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <Button ariaLabel={false} variant="solid" disabled={!unsaved || busy} onClick={() => isStatic ? void request() : emit(SAVE, { project, overrides })}>{isStatic ? 'GitHub에 저장 ↗' : '저장'}</Button>
        <Button ariaLabel={false} disabled={!unsaved || busy} onClick={() => { keep(saved); setPending(null); setMessage(null); }}>되돌리기</Button>
        {!isStatic && <Button ariaLabel={false} disabled={unsaved || busy} onClick={() => emit(PUBLISH)}>공개 저장소에 PR 올리기</Button>}
      </div>
      <div role="status" style={{ minHeight: 18 }}>
        {message ?? (state.status === 'saving' ? '저장하는 중…' : state.status === 'publishing' ? 'PR을 올리는 중…' : unsaved && state.status !== 'failed' ? (isStatic ? '바꾼 내용은 이 브라우저에만 있습니다. 저장하려면 저장소 쓰기 권한이 있는 GitHub 계정이 필요합니다.' : '저장하지 않은 변경이 있습니다.') : state.message)}
        {state.url && !unsaved && <> <Link href={state.url} target="_blank" rel="noreferrer">PR 보기 ↗</Link></>}
      </div>
    </div>
  );
}
