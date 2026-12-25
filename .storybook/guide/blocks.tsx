import type { ReactNode } from 'react';
import './guide.css';

/** One row of a Figma layer panel. depth starts at 0 for the component itself. */
export type Layer = { depth: number; name: string; kind: 'component' | 'instance' | 'frame' | 'text' | 'shape'; note?: string; hidden?: boolean; mark?: boolean };

const SIGNS: Record<Layer['kind'], [string, string]> = { component: ['❖', '컴포넌트'], instance: ['◇', '인스턴스'], frame: ['#', '프레임'], text: ['T', '글자'], shape: ['○', '도형'] };

/** Layers as Figma lists them. mark points out what to look at. */
export function Layers({ items, title = 'Figma 레이어' }: { items: Layer[]; title?: string }) {
  return (
    <div className="guide-layers sb-unstyled">
      <p>{title}</p>
      <ul>
        {items.map(({ depth, name, kind, note, hidden, mark }, index) => (
          <li key={index} data-kind={kind} data-hidden={hidden || undefined} data-mark={mark || undefined} style={{ paddingLeft: 12 + depth * 20 }}>
            <span className="guide-sign" role="img" aria-label={SIGNS[kind][1]}>{SIGNS[kind][0]}</span>
            <b>{name}</b>
            {(note || hidden) && <small>{[note, hidden && '숨김'].filter(Boolean).join(' · ')}</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Values of the design panel on the right of Figma. */
export function Settings({ of, values }: { of: string; values: Record<string, string> }) {
  return (
    <div className="guide-settings sb-unstyled">
      <p>{of}</p>
      <dl>{Object.entries(values).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </div>
  );
}

/** A picture of a result. good and bad put a sign in front of the caption. */
export function Figure({ caption, tone, children }: { caption: string; tone?: 'good' | 'bad'; children: ReactNode }) {
  return (
    <figure className="guide-figure sb-unstyled" data-tone={tone}>
      <div>{children}</div>
      <figcaption>{tone === 'good' ? '✓ ' : tone === 'bad' ? '✕ ' : ''}{caption}</figcaption>
    </figure>
  );
}

/** Puts pictures and panels next to each other when there is room. */
export const Row = ({ children }: { children: ReactNode }) => <div className="guide-row sb-unstyled">{children}</div>;
