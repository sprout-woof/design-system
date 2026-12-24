import React, { useState, type FormEvent } from 'react';
import { Button, Form } from 'storybook/internal/components';

interface Props {
  component: string;
  /** Name of the instance on view, or null for the original. */
  name: string | null;
  busy: boolean;
  onAdd: (name: string) => void;
  onRename: (name: string) => void;
  onRemove: () => void;
}

/** Says what is being edited, and adds, renames and removes instances. */
export function InstanceBar({ component, name, busy, onAdd, onRename, onRemove }: Props) {
  const [mode, setMode] = useState<'add' | 'rename' | 'remove' | null>(null);
  const [text, setText] = useState('');
  const show = (next: 'add' | 'rename') => { setText(next === 'rename' ? name ?? '' : ''); setMode(next); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || busy) return;
    if (mode === 'add') onAdd(text); else onRename(text);
    setMode(null);
  };
  return (
    <section aria-label="인스턴스" style={{ display: 'grid', gap: 8 }}>
      <div>{component} · <strong>{name ?? 'Original'}</strong></div>
      {mode === 'add' || mode === 'rename' ? (
        <form onSubmit={submit} style={{ display: 'flex', gap: 8 }}>
          <Form.Input autoFocus aria-label="인스턴스 이름" placeholder="예: 삭제 확인" maxLength={40} value={text} onChange={(event) => setText(event.currentTarget.value)} style={{ flex: 1, minWidth: 0 }} />
          <Button ariaLabel={false} type="submit" variant="solid" disabled={!text.trim() || busy}>{mode === 'add' ? '추가' : '바꾸기'}</Button>
          <Button ariaLabel={false} type="button" onClick={() => setMode(null)}>취소</Button>
        </form>
      ) : mode === 'remove' ? (
        <div role="group" aria-label="삭제 확인" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ flex: 1 }}>이 인스턴스와 바꾼 값을 삭제할까요?</span>
          <Button ariaLabel={false} variant="solid" disabled={busy} onClick={onRemove}>삭제</Button>
          <Button ariaLabel={false} onClick={() => setMode(null)}>취소</Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button ariaLabel={false} size="small" disabled={busy} onClick={() => show('add')}>인스턴스 추가</Button>
          {name && <Button ariaLabel={false} size="small" disabled={busy} onClick={() => show('rename')}>이름 바꾸기</Button>}
          {name && <Button ariaLabel={false} size="small" disabled={busy} onClick={() => setMode('remove')}>인스턴스 삭제</Button>}
        </div>
      )}
    </section>
  );
}
