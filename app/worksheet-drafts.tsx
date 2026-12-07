import type { LessonDraft } from '../lib/lesson-schema';

type Props = {
  code: string;
  draft: LessonDraft;
};

export default function WorksheetDrafts({ code, draft }: Props) {
  return <section className="worksheet-drafts" aria-labelledby="worksheet-drafts-title">
    <h3 id="worksheet-drafts-title">활동지 초안</h3>
    <p>수업안을 편집하면 두 활동지에도 반영됩니다.</p>
    <div className="worksheet-grid">
      <section id="teacher-sheet" aria-labelledby="teacher-sheet-title">
        <h4 id="teacher-sheet-title">교사용 활동지 초안</h4>
        <p><strong>성취기준</strong> · {code}</p>
        <p><strong>수업 목표</strong> · {draft.objective}</p>
        <p><strong>준비와 안전</strong> · {draft.materialsAndSafety}</p>
        <ol>{draft.phases.map((phase, index) =>
          <li key={index}>{phase.minutes}분 · {phase.activity}</li>)}</ol>
        <p><strong>확인할 점</strong> · {draft.assessment}</p>
      </section>
      <section id="student-sheet" aria-labelledby="student-sheet-title">
        <h4 id="student-sheet-title">학생용 활동지 초안</h4>
        <p><strong>오늘의 탐구 질문</strong> · {draft.investigationQuestion}</p>
        <p className="worksheet-instructions"><strong>활동 방법</strong><br />{draft.investigation}</p>
        <p><strong>나의 예상</strong> · 무엇이 일어날까요?</p>
        <div className="worksheet-answer" aria-hidden="true" />
        <p><strong>관찰 기록</strong> · 표에 관찰하거나 측정한 값과 단위를 적으세요.</p>
        <small className="record-scroll-hint controls" id="record-worksheet-hint">표의 나머지 열은 표 안에서 오른쪽으로 이동해 확인하세요.</small>
        <div className="record-scroll" role="region" aria-label="학생 활동지 관찰 기록표" aria-describedby="record-worksheet-hint" tabIndex={0}>
        <table className="record-table">
          <thead><tr>{draft.recordingTable.columns.map((column, index) => <th scope="col" key={index}>{column}</th>)}</tr></thead>
          <tbody>{Array.from({ length: draft.recordingTable.rowCount }, (_, row) =>
            <tr key={row}>{draft.recordingTable.columns.map((_, column) => <td key={column} />)}</tr>)}</tbody>
        </table>
        </div>
        <p><strong>근거로 설명하기</strong> · 기록에서 근거를 골라 질문에 답해 보세요.</p>
        <div className="worksheet-answer" aria-hidden="true" />
      </section>
    </div>
  </section>;
}
