import type { CSSProperties, ReactNode } from 'react';
import './token-page.css';

interface Font { fontFamily: string; fontSize: string; fontWeight: number; lineHeight: string; letterSpacing: string }
interface Token<Value = string | Font> { group: string; name: string; type: string; value: Value; description?: string }

/** Fonts that most computers do not have. Any other font shows only where it is installed. */
const WEB_FONTS: Record<string, string> = {
  Pretendard: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css',
};

function list(tokens: object, type: string, path: string[] = []): Token[] {
  return Object.entries(tokens).flatMap(([key, entry]) => {
    if (key.startsWith('$') || !entry || typeof entry !== 'object') return [];
    if (!('$type' in entry)) return list(entry, type, [...path, key]);
    return entry.$type === type ? [{ group: path.join('.'), name: key, type, value: entry.$value, description: '$description' in entry ? String(entry.$description) : undefined }] : [];
  });
}

/** primary-100 to primary-900 belong together. The numbers of a Variable without a name are its ID. Names without a scale share the first row. */
function families(tokens: Token[]) {
  const groups = new Map<string, Token[]>();
  for (const token of tokens) {
    const family = token.group === 'variable' ? '' : token.name.match(/^(.+)-\d+$/)?.[1] ?? '';
    groups.set(family, [...groups.get(family) ?? [], token]);
  }
  return [...groups].sort(([a], [b]) => Number(b === '') - Number(a === ''));
}

const Name = ({ token, children }: { token: Token; children: ReactNode }) => (
  <div className="token-name"><strong>{token.group === 'variable' ? `Variable ${token.name}` : token.name}</strong><span>{children}</span>{token.description && <span>{token.description}</span>}</div>
);

export function Colors({ tokens }: { tokens: object }) {
  return (
    <div className="token-page">
      {families(list(tokens, 'color')).map(([family, items]) => (
        <section key={family} aria-label={family || '색상'}>
          {family && <h3>{family}</h3>}
          <div className="token-colors">
            {items.map((token) => (
              <div key={token.name}>
                <div className="token-color" style={{ background: String(token.value) }} />
                <Name token={token}>{String(token.value)}</Name>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function Typography({ tokens }: { tokens: object }) {
  const items = list(tokens, 'typography') as Token<Font>[];
  const fonts = [...new Set(items.map(({ value }) => value.fontFamily))];
  return (
    <div className="token-page">
      {fonts.filter((font) => WEB_FONTS[font]).map((font) => <link key={font} rel="stylesheet" href={WEB_FONTS[font]} />)}
      {items.map((token) => {
        const { fontFamily, ...font } = token.value;
        return (
          <div key={token.name} className="token-font">
            <Name token={token}>{fontFamily} · {font.fontSize} · 굵기 {font.fontWeight} · 줄 간격 {font.lineHeight}{font.letterSpacing === '0px' ? '' : ` · 자간 ${font.letterSpacing}`}</Name>
            <div style={{ fontFamily: `"${fontFamily}", sans-serif`, ...font } as CSSProperties}>다람쥐 헌 쳇바퀴에 타고파 Aa 123</div>
          </div>
        );
      })}
    </div>
  );
}

export function Sizes({ tokens }: { tokens: object }) {
  return (
    <div className="token-page">
      {[...Map.groupBy(list(tokens, 'dimension'), ({ group }) => group)].map(([group, items]) => (
        <section key={group} aria-label={group}>
          <h3>{group}</h3>
          {items.map((token) => (
            <div key={token.name} className="token-size">
              <Name token={token}>{String(token.value)}</Name>
              {group === 'radius'
                ? <div className="token-radius" style={{ borderRadius: String(token.value) }} />
                : <div className="token-length" style={{ width: String(token.value) }} />}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
