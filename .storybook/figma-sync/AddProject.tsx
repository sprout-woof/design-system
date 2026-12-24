import React, { useState } from 'react';
import { Button, Form, Modal } from 'storybook/internal/components';
import { useChannel } from 'storybook/manager-api';
import { ADD, FILES, LIST, REPOSITORY, type FigmaFile, type FileList } from './constants';

const SAVED_TEAM = 'figma-sync/team-address';

export function AddProject({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState(() => localStorage.getItem(SAVED_TEAM) ?? '');
  const [list, setList] = useState<FileList>({ status: 'idle' });
  const [selected, setSelected] = useState<string | null>(null);
  const emit = useChannel({ [FILES]: (next: FileList) => {
    setList(next);
    const available = next.files?.filter((file) => !file.registered) ?? [];
    setSelected(next.files?.length === 1 && available.length ? available[0].key : null);
  } });

  const load = (value: string) => {
    if (!value.trim()) return;
    // Only a team address is worth reusing; a file is added once.
    if (value.includes('/team/')) localStorage.setItem(SAVED_TEAM, value.trim());
    setSelected(null);
    setList({ status: 'loading' });
    emit(LIST, value.trim());
  };
  const show = () => {
    const saved = localStorage.getItem(SAVED_TEAM) ?? '';
    setAddress(saved);
    setSelected(null);
    setList({ status: 'idle' });
    setOpen(true);
    load(saved);
  };
  const add = () => {
    emit(ADD, selected);
    setOpen(false);
  };
  const projects = new Map<string, FigmaFile[]>();
  for (const file of list.files ?? []) projects.set(file.project, [...(projects.get(file.project) ?? []), file]);

  return (
    <>
      <Button variant="ghost" size="small" ariaLabel={false} disabled={disabled} onClick={show}>프로젝트 추가</Button>
      <Modal ariaLabel="Figma 프로젝트 추가" width={560} open={open} onOpenChange={setOpen}>
        <Modal.Content>
          <Modal.Header>
            <Modal.Title>Figma 프로젝트 추가</Modal.Title>
            <Modal.Description>팀 주소를 넣으면 볼 수 있는 파일을 모두 보여줍니다. 파일 주소를 바로 넣어도 됩니다.</Modal.Description>
          </Modal.Header>
          <form style={{ display: 'flex', gap: 8 }} onSubmit={(event) => { event.preventDefault(); load(address); }}>
            <div style={{ flex: 1 }}>
              <Form.Input aria-label="Figma 팀 또는 파일 주소" placeholder="https://www.figma.com/files/team/… 또는 /design/…" value={address}
                onChange={(event) => setAddress((event.target as HTMLInputElement).value)} />
            </div>
            <Button type="submit" ariaLabel={false} disabled={!address.trim() || list.status === 'loading'}>불러오기</Button>
          </form>
          <div role="status">
            {list.status === 'loading' && '불러오는 중…'}
            {list.status === 'failed' && list.message}
          </div>
          {projects.size > 0 && (
            <div style={{ maxHeight: 280, overflowY: 'auto' }}>
              {[...projects].map(([project, files]) => (
                <fieldset key={project} style={{ border: 0, margin: '0 0 12px', padding: 0 }}>
                  <legend style={{ fontWeight: 700, padding: '4px 0' }}>{project}</legend>
                  {files.map((file) => (
                    <label key={file.key} style={{ display: 'flex', gap: 8, padding: '4px 0', opacity: file.registered ? 0.6 : 1 }}>
                      <input type="radio" name="figma-file" value={file.key} disabled={file.registered}
                        checked={selected === file.key} onChange={() => setSelected(file.key)} />
                      {file.name}{file.registered && ' (등록됨)'}
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
          )}
          <p style={{ margin: 0 }}>
            <strong>{REPOSITORY}는 공개 저장소입니다.</strong> 추가하면 프로젝트 이름과 디자인을 누구나 볼 수 있습니다.
          </p>
          <Modal.Actions>
            <Button ariaLabel={false} disabled={!selected || disabled} onClick={add}>공개 저장소에 추가 PR 만들기</Button>
            <Button ariaLabel={false} variant="ghost" onClick={() => setOpen(false)}>취소</Button>
          </Modal.Actions>
        </Modal.Content>
      </Modal>
    </>
  );
}
