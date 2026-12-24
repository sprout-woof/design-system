import React, { useEffect, useState } from 'react';
import { Button, Form, Modal } from 'storybook/internal/components';
import { useChannel } from 'storybook/manager-api';
import { ADD, LIST, STATE, type LibraryState } from './constants';
import { setDialogOpen, useDialogOpen } from './dialog';
import { Preview } from './Preview';

export function AddComponents() {
  const open = useDialogOpen();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [viewed, setViewed] = useState<string | null>(null);
  const [state, setState] = useState<LibraryState>({ status: 'loading', components: [] });
  const emit = useChannel({ [STATE]: (next: LibraryState) => {
    setState(next);
    // Keep the choice after a failure, so it can be tried again.
    setSelected((names) => names.filter((name) => !next.components.find((item) => item.name === name)?.added));
  } });
  useEffect(() => {
    if (!open) return;
    setFilter('');
    setSelected([]);
    setViewed(null);
    emit(LIST);
  }, [open]);
  const toggle = (name: string) => setSelected((names) => names.includes(name) ? names.filter((other) => other !== name) : [...names, name]);
  const busy = state.status === 'loading' || state.status === 'adding';
  const shown = state.components.filter(({ name }) => name.includes(filter.trim().toLowerCase().replace(/\s+/g, '-')));

  return (
    <Modal ariaLabel="React 컴포넌트 추가" width={960} open={open} onOpenChange={setDialogOpen}>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>React 컴포넌트 추가</Modal.Title>
          <Modal.Description>이름을 누르면 어떤 컴포넌트인지 볼 수 있습니다. 체크한 컴포넌트의 코드와 필요한 패키지를 지금 작업 폴더에 추가합니다.</Modal.Description>
        </Modal.Header>
        <Form.Input autoFocus aria-label="컴포넌트 검색" placeholder="검색 (예: button)" value={filter} onChange={(event) => setFilter((event.target as HTMLInputElement).value)} />
        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 16, height: 'min(420px, 50vh)' }}>
          <ul aria-label="컴포넌트" style={{ listStyle: 'none', margin: 0, padding: 0, overflowY: 'auto' }}>
            {shown.map(({ name, added }) => (
              <li key={name} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input type="checkbox" aria-label={`${name} 선택`} checked={added || selected.includes(name)} disabled={added || busy}
                  onChange={() => { toggle(name); setViewed(name); }} />
                <Button variant="ghost" size="small" ariaLabel={false} aria-pressed={viewed === name}
                  style={viewed === name ? { background: 'rgba(0, 110, 220, 0.15)' } : undefined} onClick={() => setViewed(name)}>
                  {name}{added && ' (추가됨)'}
                </Button>
              </li>
            ))}
          </ul>
          <Preview component={state.components.find(({ name }) => name === viewed)} />
        </div>
        <div role="status">
          {state.status === 'loading' && '목록을 불러오는 중…'}
          {state.status === 'adding' && '추가하는 중… 패키지를 설치하면 1분쯤 걸릴 수 있습니다.'}
          {state.message}
        </div>
        <Modal.Actions>
          <Button ariaLabel={false} disabled={!selected.length || busy} onClick={() => emit(ADD, selected)}>{selected.length ? `${selected.length}개 추가` : '추가'}</Button>
          <Button ariaLabel={false} variant="ghost" onClick={() => setDialogOpen(false)}>닫기</Button>
        </Modal.Actions>
      </Modal.Content>
    </Modal>
  );
}
