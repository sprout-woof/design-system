import React, { useState } from 'react';
import { Button, Form, Modal } from 'storybook/internal/components';
import { useChannel } from 'storybook/manager-api';
import { ADD, LIST, STATE, type LibraryState } from './constants';

export function AddComponents() {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [state, setState] = useState<LibraryState>({ status: 'loading', components: [] });
  const emit = useChannel({ [STATE]: (next: LibraryState) => {
    setState(next);
    // Keep the choice after a failure, so it can be tried again.
    setSelected((names) => names.filter((name) => !next.components.find((item) => item.name === name)?.added));
  } });
  const show = () => { setFilter(''); setSelected([]); setOpen(true); emit(LIST); };
  const toggle = (name: string) => setSelected((names) => names.includes(name) ? names.filter((other) => other !== name) : [...names, name]);
  const busy = state.status === 'loading' || state.status === 'adding';
  const shown = state.components.filter(({ name }) => name.includes(filter.trim().toLowerCase().replace(/\s+/g, '-')));

  return (
    <>
      <Button variant="ghost" size="small" ariaLabel={false} onClick={show}>React 컴포넌트 추가</Button>
      <Modal ariaLabel="React 컴포넌트 추가" width={560} open={open} onOpenChange={setOpen}>
        <Modal.Content>
          <Modal.Header>
            <Modal.Title>React 컴포넌트 추가</Modal.Title>
            <Modal.Description>shadcn/ui에서 필요한 컴포넌트를 고르세요. 코드와 필요한 패키지를 지금 작업 폴더에 추가합니다.</Modal.Description>
          </Modal.Header>
          <Form.Input aria-label="컴포넌트 검색" placeholder="검색 (예: button)" value={filter} onChange={(event) => setFilter((event.target as HTMLInputElement).value)} />
          <div style={{ maxHeight: 280, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {shown.map(({ name, added }) => (
              <label key={name} style={{ display: 'flex', gap: 8, padding: '4px 0', opacity: added ? 0.6 : 1 }}>
                <input type="checkbox" checked={added || selected.includes(name)} disabled={added || busy} onChange={() => toggle(name)} />
                <span>{name}{added && ' (추가됨)'}</span>
              </label>
            ))}
          </div>
          <div role="status">
            {state.status === 'loading' && '목록을 불러오는 중…'}
            {state.status === 'adding' && '추가하는 중… 패키지를 설치하면 1분쯤 걸릴 수 있습니다.'}
            {state.message}
          </div>
          <Modal.Actions>
            <Button ariaLabel={false} disabled={!selected.length || busy} onClick={() => emit(ADD, selected)}>{selected.length ? `${selected.length}개 추가` : '추가'}</Button>
            <Button ariaLabel={false} variant="ghost" onClick={() => setOpen(false)}>닫기</Button>
          </Modal.Actions>
        </Modal.Content>
      </Modal>
    </>
  );
}
