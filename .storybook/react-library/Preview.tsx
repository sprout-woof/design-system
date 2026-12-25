import React, { useEffect, useState } from 'react';
import { Button, Link } from 'storybook/internal/components';
import type { LibraryComponent } from './constants';

const center = { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' } as const;

interface Props {
  component: LibraryComponent;
  /** What the button does. */
  action: string;
  disabled: boolean;
  onAdd: () => void;
}

/** Shows the example from the shadcn/ui site, so nothing has to be added first. */
export function Preview({ component: { name, added, docs, preview }, action, disabled, onAdd }: Props) {
  const [loading, setLoading] = useState(true);
  useEffect(() => setLoading(true), [name]);
  // The site follows the theme of the computer. With the same colorScheme its page is transparent, so the box shows through.
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  return (
    <section aria-label={`${name} 미리보기`} style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <strong>{name}</strong>
        <Link href={docs} target="_blank" rel="noreferrer">문서 ↗</Link>
        <Button variant="solid" ariaLabel={false} disabled={added || disabled} onClick={onAdd} style={{ marginInlineStart: 'auto' }}>
          {added ? '추가됨' : action}
        </Button>
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, padding: 32, borderRadius: 4, boxShadow: '0 0 0 1px rgba(128, 128, 128, 0.3)', background: dark ? '#0a0a0a' : 'white', color: dark ? '#ddd' : '#333' }}>
        {preview
          ? <iframe key={name} title={`${name} 예제`} src={preview} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
              onLoad={() => setLoading(false)} style={{ width: '100%', height: '100%', border: 0, colorScheme: dark ? 'dark' : 'light', opacity: loading ? 0 : 1 }} />
          : <div style={center}>미리보기가 없는 컴포넌트입니다. 문서에서 확인하세요.</div>}
        {preview && loading && <div style={center}>불러오는 중…</div>}
      </div>
    </section>
  );
}
