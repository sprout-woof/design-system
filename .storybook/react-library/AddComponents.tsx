import React, { useEffect, useState } from 'react';
import { Button, Form, Link, Modal } from 'storybook/internal/components';
import { useChannel, useStorybookApi } from 'storybook/manager-api';
import { ADD, COLORS_PAGE, LIST, PUBLISH, STATE, type LibraryState } from './constants';
import { setDialogOpen, useDialogOpen } from './dialog';
import { Preview } from './Preview';

export function AddComponents() {
  const api = useStorybookApi();
  const open = useDialogOpen();
  const [filter, setFilter] = useState('');
  const [viewed, setViewed] = useState<string | null>(null);
  const [state, setState] = useState<LibraryState>({ status: 'loading', components: [] });
  const emit = useChannel({ [STATE]: setState });
  useEffect(() => {
    if (!open) return;
    setFilter('');
    setViewed(null);
    emit(LIST);
  }, [open]);
  const busy = ['loading', 'adding', 'saving', 'publishing'].includes(state.status);
  const shown = state.components.filter(({ name }) => name.includes(filter.trim().toLowerCase().replace(/\s+/g, '-')));
  // Something is always on view: what was pressed, or else the first in the list.
  const current = shown.find(({ name }) => name === viewed) ?? shown[0];

  return (
    <Modal ariaLabel="React 컴포넌트 추가" width={960} open={open} onOpenChange={setDialogOpen}>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>React 컴포넌트 추가</Modal.Title>
          <Modal.Description>shadcn/ui 컴포넌트를 미리 보고, 필요한 것을 추가하세요.</Modal.Description>
        </Modal.Header>
        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 16, height: 'min(480px, 60vh)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0 }}>
            <Form.Input autoFocus aria-label="컴포넌트 검색" placeholder="검색" value={filter} onChange={(event) => setFilter((event.target as HTMLInputElement).value)} />
            <ul aria-label="컴포넌트" style={{ flex: 1, listStyle: 'none', margin: 0, padding: 0, overflowY: 'auto' }}>
              {shown.map(({ name, added }) => (
                <li key={name}>
                  <Button variant="ghost" size="small" ariaLabel={false} aria-pressed={name === current?.name} onClick={() => setViewed(name)}
                    style={{ width: '100%', justifyContent: 'space-between', ...(name === current?.name && { background: 'rgba(30, 140, 255, 0.18)' }) }}>
                    <span>{name}</span>{added && <span aria-label="추가됨">✓</span>}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
          {current
            ? <Preview component={current} adding={state.status === 'adding'} disabled={busy} onAdd={() => { setViewed(current.name); emit(ADD, [current.name]); }} />
            : <p>{state.status === 'loading' ? '목록을 불러오는 중…' : state.components.length ? '찾는 이름의 컴포넌트가 없습니다.' : null}</p>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div role="status" style={{ flex: 1 }}>
            {state.status === 'adding' ? '추가하는 중… 패키지를 설치하면 1분쯤 걸릴 수 있습니다.' : state.status === 'publishing' ? 'PR을 올리는 중…' : state.message}
            {state.url && <> <Link href={state.url} target="_blank" rel="noreferrer">PR 보기 ↗</Link></>}
          </div>
          <Button ariaLabel={false} onClick={() => { setDialogOpen(false); api.selectStory(COLORS_PAGE); }}>색상 수정</Button>
          <Button ariaLabel={false} disabled={busy} onClick={() => emit(PUBLISH)}>공개 저장소에 PR 올리기</Button>
        </div>
      </Modal.Content>
    </Modal>
  );
}
