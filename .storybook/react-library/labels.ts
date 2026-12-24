const THEME: Record<string, string> = {
  background: '바탕', foreground: '기본 글자', card: '카드·배너', popover: '떠 있는 창', primary: '강조', secondary: '보조', muted: '흐린 배경',
  accent: '올렸을 때', destructive: '경고·삭제', border: '테두리', input: '입력창', ring: '포커스', sidebar: '사이드바',
};
export function themeLabel(name: string) {
  const base = name.replace(/-foreground$/, '');
  return `${THEME[base] ?? base}${base === name ? '' : ' 글자'}`;
}

// By the last words of the part. A part that is not here shows its own name.
const PARTS: [string, string][] = [
  ['selected-day', '선택한 날짜'], ['outside-day', '다른 달 날짜'], ['today', '오늘'], ['weekday', '요일'], ['day', '날짜'], ['arrow', '이전·다음 버튼'], ['month', '월·연도'],
  ['title', '제목'], ['description', '설명'], ['content', '창'], ['overlay', '창 뒤 배경'], ['trigger', '여는 버튼'], ['close', '닫기 버튼'], ['header', '머리말'], ['footer', '맨 아래'],
  ['button', '버튼'], ['label', '이름표'], ['input', '입력창'], ['icon', '아이콘'], ['item', '항목'], ['toast', '알림'], ['alert', '알림 상자'], ['calendar', '달력'],
];
const VARIANTS: Record<string, string> = { default: '강조', outline: '테두리형', secondary: '보조', ghost: '투명', destructive: '경고', link: '링크' };
export function partLabel(part: string) {
  const [slot, variant] = part.split(':');
  const name = PARTS.find(([end]) => slot === end || slot.endsWith(`-${end}`))?.[1] ?? slot;
  return variant ? `${name} (${VARIANTS[variant] ?? variant})` : name;
}
