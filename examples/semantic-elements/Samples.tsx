import './samples.css';

/** <input type="text">: 한 줄의 자유 텍스트를 입력받습니다. label은 입력의 이름을 제공합니다. */
export function TextInputSample() {
  return <label className="sample-field">이름<input type="text" name="name" placeholder="이름을 입력하세요" /></label>;
}

/** <input type="checkbox">: 독립적인 참/거짓 선택을 나타냅니다. */
export function CheckboxSample() {
  return <label className="sample-choice"><input type="checkbox" name="updates" /> 소식 받기</label>;
}

/** <select>: 정해진 옵션 중 하나를 고르는 기본 HTML 선택 컨트롤입니다. */
export function SelectSample() {
  return <label className="sample-field">크기<select name="size" defaultValue=""><option value="" disabled>크기를 선택하세요</option><option value="small">작게</option><option value="medium">보통</option><option value="large">크게</option></select></label>;
}

/** <details>/<summary>: 펼치고 접는 정보 영역입니다. 옵션 선택형 드롭다운과 구분합니다. */
export function DisclosureSample() {
  return <details className="sample-disclosure"><summary>배송 안내</summary><p>주문 내역에서 배송 상태를 확인할 수 있습니다.</p></details>;
}
