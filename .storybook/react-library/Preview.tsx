import React, { useEffect, useState } from 'react';
import type { LibraryComponent } from './constants';

const center = { display: 'grid', placeItems: 'center', height: '100%', textAlign: 'center' } as const;

/** Shows the example from the shadcn/ui site, so nothing has to be added first. */
export function Preview({ component }: { component?: LibraryComponent }) {
  const [loading, setLoading] = useState(true);
  useEffect(() => setLoading(true), [component?.name]);
  if (!component) return <div style={center}>왼쪽에서 이름을 누르면 여기에 미리보기가 나옵니다.</div>;
  const { name, docs, preview } = component;
  return (
    <section aria-label={`${name} 미리보기`} style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <strong>{name}</strong>
        <a href={docs} target="_blank" rel="noreferrer">shadcn/ui 문서 ↗</a>
      </div>
      {/* White, because the example does not follow the dark theme of Storybook. */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, padding: 16, border: '1px solid rgba(128, 128, 128, 0.4)', borderRadius: 4, background: 'white', color: '#333' }}>
        {preview
          ? <iframe key={name} title={`${name} 예제`} src={preview} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
              onLoad={() => setLoading(false)} style={{ width: '100%', height: '100%', border: 0 }} />
          : <div style={center}>미리보기가 없는 컴포넌트입니다. 문서에서 확인하세요.</div>}
        {preview && loading && <div role="status" style={{ ...center, position: 'absolute', inset: 0 }}>불러오는 중…</div>}
      </div>
    </section>
  );
}
