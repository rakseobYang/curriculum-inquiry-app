import { useRef, useState } from 'react';
import { lessonRequestExample, lessonRequestLimit, lessonRequestTemplate } from '../lib/lesson-request';

export default function LessonRequestGuide({ value, onChange, basicMode }: {
  value: string;
  onChange: (value: string) => void;
  basicMode: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const example = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(lessonRequestExample);
      setMessage('구체적인 예시를 복사했습니다. 수업 요청란에 붙여 넣고 주제에 맞게 수정하세요.');
    } catch {
      example.current?.focus();
      example.current?.select();
      setMessage('자동 복사를 사용할 수 없습니다. 선택된 예시를 복사하세요.');
    }
  }

  function insertTemplate() {
    if (value.trim() && !window.confirm('기존 수업 요청을 빈 작성 틀로 바꿀까요?')) {
      setMessage('기존 수업 요청을 유지했습니다.');
      return;
    }
    onChange(lessonRequestTemplate);
    setMessage('작성 틀을 넣었습니다. 내용을 채운 뒤 생성 버튼을 누르세요.');
    input.current?.focus();
  }

  return <section className="lesson-request-guide" aria-labelledby="lesson-request-title">
    <h3 id="lesson-request-title">수업용 PPT까지 잘 만들려면?</h3>
    <p>학생이 직접 할 일과 남길 기록을 적으세요. 위에서 선택한 성취기준·차시·시간·준비물은 반복해서 쓰지 않아도 됩니다.</p>
    <label>수업 요청 (선택)<textarea ref={input} name="lessonRequest" value={value}
      onChange={event => onChange(event.target.value)} maxLength={lessonRequestLimit}
      aria-describedby="lesson-request-help" placeholder="예: 관찰한 차이를 빈 표에 기록하고, 모둠별 근거를 비교하게 해줘." /></label>
    <p id="lesson-request-help"><small>{basicMode
      ? '기본 초안은 작성 틀의 선수학습·목표·직접 탐구·기록 항목을 반영하고, 전체 요청은 편집할 때 참고할 수 있게 보관합니다.'
      : 'AI 생성 시 요청을 위 수업 조건과 함께 전달합니다. 과학 내용과 안전은 교사가 검토합니다.'} 사진·영상은 PPT를 만들 때 교사가 확인해 추가합니다.</small></p>
    <details>
      <summary>상세 작성법과 예시 보기</summary>
      <ul>
        <li>학생 수준과 선수학습, 이번 차시에 학생이 할 수 있어야 하는 일을 적으세요.</li>
        <li>모둠 구성은 학급 조건에 쓰고, 학생이 직접 할 탐구와 관찰·측정·기록할 내용은 요청에 적으세요.</li>
        <li>토의 질문과 실생활 문제, PPT에 필요한 도식·사진·활동 절차·빈 기록표를 지정하세요.</li>
        <li>학생 화면에 보일 질문·행동과 교사용 해설·정답·진행 팁을 구분하세요.</li>
        <li>요청에 쓴 성취기준 코드와 ‘시간: 45분’, ‘준비물: 온도계’처럼 명시한 조건을 위 입력값과 비교합니다. 주제와 활동이 성취기준에 맞는지도 확인하세요.</li>
      </ul>
      <h4>A. 간단한 요청을 구체적으로 바꾸기</h4>
      <p>“기체의 온도와 부피 수업안과 PPT를 만들어줘.”</p>
      <label>구체적인 요청 예시<textarea ref={example} readOnly rows={8} value={lessonRequestExample} /></label>
      <p><small>요청 작성 방법의 예시입니다. 실험 안전과 관찰 가능성은 교사가 별도로 확인하고, 선택한 성취기준에 맞게 고쳐 쓰세요.</small></p>
      <button type="button" className="secondary" onClick={() => void copyExample()}>예시 복사</button>
      <h4>B. 내 주제로 바꿔 쓰기</h4>
      <pre className="lesson-request-template">{lessonRequestTemplate}</pre>
      <button type="button" className="secondary" onClick={insertTemplate}>작성 틀 넣기</button>
    </details>
    {message && <p role="status">{message}</p>}
  </section>;
}
