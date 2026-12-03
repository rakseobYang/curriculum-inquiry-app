import ActivityRoom from './activity-room';

export default function ActivityPage() {
  return <main className="activity-page">
    <header className="app-intro">
      <h1>학생 탐구 활동실</h1>
      <p>직접 관찰하고, 자료를 만들고, 관찰 근거로 설명해요.</p>
      <nav aria-label="수업안 이동"><a href="../">수업 설계기로 돌아가기</a></nav>
    </header>
    <ActivityRoom />
  </main>;
}
