import React, { useEffect, useState } from 'react';
import { Button, Form, Link, Modal } from 'storybook/internal/components';
import { useChannel } from 'storybook/manager-api';
import library from '../../examples/react/library.json';
import { addIssue } from '../../scripts/react-library/changes.mjs';
import { componentList, readRegistry } from '../../scripts/react-library/registry.mjs';
import { REPOSITORY } from '../figma-sync/constants';
import { ADD, isStatic, LIST, PUBLISH, STATE, type LibraryState } from './constants';
import { openDialog, useDialogProject } from './dialog';
import { Preview } from './Preview';

/** The published Storybook has no server, so it reads the list itself. */
const readList = async (project: string): Promise<LibraryState> => {
  try {
    return { status: 'ready', components: componentList(await readRegistry('index'), (library.projects as Record<string, string[]>)[project] ?? []) };
  } catch (error) { return { status: 'failed', components: [], message: (error as Error).message }; }
};

export function AddComponents() {
  const project = useDialogProject();
  const [filter, setFilter] = useState('');
  const [viewed, setViewed] = useState<string | null>(null);
  const [state, setState] = useState<LibraryState>({ status: 'loading', components: [] });
  // Only in the published Storybook: what goes into one issue.
  const [chosen, setChosen] = useState<string[]>([]);
  const emit = useChannel({ [STATE]: setState });
  useEffect(() => {
    if (!project) return;
    setFilter('');
    setViewed(null);
    setChosen([]);
    if (!isStatic) { emit(LIST, project); return; }
    let current = true;
    setState({ status: 'loading', components: [] });
    void readList(project).then((next) => { if (current) setState(next); });
    return () => { current = false; };
  }, [project]);
  const busy = ['loading', 'adding', 'saving', 'publishing'].includes(state.status);
  const shown = state.components.filter(({ name }) => name.includes(filter.trim().toLowerCase().replace(/\s+/g, '-')));
  // Something is always on view: what was pressed, or else the first in the list.
  const current = shown.find(({ name }) => name === viewed) ?? shown[0];

  const add = (name: string) => {
    setViewed(name);
    if (isStatic) setChosen(chosen.includes(name) ? chosen.filter((other) => other !== name) : [...chosen, name]);
    else emit(ADD, { project, names: [name] });
  };
  const request = () => {
    window.open(addIssue(REPOSITORY, project!, chosen), '_blank', 'noopener');
    setState({ ...state, message: '열린 GitHub 이슈를 제출하면 PR이 만들어집니다. 병합되면 이 사이트에 나옵니다.' });
  };
  const action = isStatic ? (current && chosen.includes(current.name) ? '선택 취소' : '선택') : state.status === 'adding' ? '추가하는 중…' : '추가';

  return (
    <Modal ariaLabel="React 컴포넌트 추가" width={960} open={project !== null} onOpenChange={(open) => { if (!open) openDialog(null); }}>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>{project}에 React 컴포넌트 추가</Modal.Title>
          <Modal.Description>shadcn/ui 컴포넌트를 미리 보고, 필요한 것을 추가하세요. 이 프로젝트에만 추가됩니다.</Modal.Description>
        </Modal.Header>
        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 16, height: 'min(480px, 60vh)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0 }}>
            <Form.Input autoFocus aria-label="컴포넌트 검색" placeholder="검색" value={filter} onChange={(event) => setFilter((event.target as HTMLInputElement).value)} />
            <ul aria-label="컴포넌트" style={{ flex: 1, listStyle: 'none', margin: 0, padding: 0, overflowY: 'auto' }}>
              {shown.map(({ name, added }) => (
                <li key={name}>
                  <Button variant="ghost" size="small" ariaLabel={false} aria-pressed={name === current?.name} onClick={() => setViewed(name)}
                    style={{ width: '100%', justifyContent: 'space-between', ...(name === current?.name && { background: 'rgba(30, 140, 255, 0.18)' }) }}>
                    <span>{name}</span>{added ? <span aria-label="추가됨">✓</span> : chosen.includes(name) && <span aria-label="선택됨">＋</span>}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
          {current
            ? <Preview component={current} action={action} disabled={busy} onAdd={() => add(current.name)} />
            : <p>{state.status === 'loading' ? '목록을 불러오는 중…' : state.components.length ? '찾는 이름의 컴포넌트가 없습니다.' : null}</p>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div role="status" style={{ flex: 1 }}>
            {state.status === 'adding' ? '추가하는 중… 패키지를 설치하면 1분쯤 걸릴 수 있습니다.' : state.status === 'publishing' ? 'PR을 올리는 중…' : state.message ?? (isStatic && (chosen.length ? `선택: ${chosen.join(', ')}` : '추가하려면 저장소 쓰기 권한이 있는 GitHub 계정이 필요합니다.'))}
            {state.url && <> <Link href={state.url} target="_blank" rel="noreferrer">PR 보기 ↗</Link></>}
          </div>
          {isStatic
            ? <Button ariaLabel={false} variant="solid" disabled={busy || !chosen.length} onClick={request}>GitHub에서 추가 ↗</Button>
            : <Button ariaLabel={false} disabled={busy} onClick={() => emit(PUBLISH)}>공개 저장소에 PR 올리기</Button>}
        </div>
      </Modal.Content>
    </Modal>
  );
}
