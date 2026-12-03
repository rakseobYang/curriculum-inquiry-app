'use client';

import { useEffect, useState } from 'react';
import standards from '../../data/standards.json';
import { inquiryDirections, inquiryExample, isInquiryDirection, plotPoints, type InquiryDirection } from '../../lib/inquiry-activities';
import VideoActivity from './video-activity';

export default function ActivityRoom() {
  const [code, setCode] = useState('');
  const [direction, setDirection] = useState<InquiryDirection>('graph');
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const mode = query.get('mode');
    setCode(query.get('standard') ?? '');
    if (isInquiryDirection(mode)) setDirection(mode);
  }, []);
  const standard = standards.find(item => item.code === code);
  const guide = inquiryDirections[direction];
  const example = standard && inquiryExample(standard.code, direction);

  return <>
    <article className="activity-guide">
      <label htmlFor="student-standard">성취기준</label>
      <select id="student-standard" value={standard?.code ?? ''} onChange={event => setCode(event.target.value)}>
        <option value="">수업에서 사용할 성취기준 선택</option>
        {standards.map(item => <option key={item.code} value={item.code}>{item.code} {item.official_text}</option>)}
      </select>
      {standard && <p>{standard.official_text}</p>}
      <label htmlFor="student-tool">활동 도구</label>
      <select id="student-tool" value={direction} onChange={event => {
        if (isInquiryDirection(event.target.value)) setDirection(event.target.value);
      }}>
        {Object.entries(inquiryDirections).map(([key, option]) => <option key={key} value={key}>{option.title}</option>)}
      </select>
      <h2>{guide.title}</h2>
      {example && <p><strong>활동 예시</strong> · {example}</p>}
      <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <small>입력 자료는 현재 탭에서만 처리됩니다. 결과를 보관하려면 닫기 전에 내려받으세요.</small>
    </article>
    {direction === 'graph' ? <GraphActivity /> : <VideoActivity />}
  </>;
}

type Row = { id: number; x: string; y: string };
const firstRows: Row[] = [{ id: 1, x: '', y: '' }, { id: 2, x: '', y: '' }];

function GraphActivity() {
  const [rows, setRows] = useState(firstRows);
  const [xLabel, setXLabel] = useState('조건');
  const [yLabel, setYLabel] = useState('관찰값');
  const values = rows.filter(row => row.x.trim() && row.y.trim())
    .map(row => ({ x: Number(row.x), y: Number(row.y) }))
    .filter(row => Number.isFinite(row.x) && Number.isFinite(row.y))
    .sort((a, b) => a.x - b.x);
  const points = plotPoints(values);
  const escapeCell = (value: string) => '"' + (/^[=+@\-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
  const csv = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' +
    [escapeCell(xLabel) + ',' + escapeCell(yLabel), ...values.map(row => row.x + ',' + row.y)].join('\r\n'));

  return <article>
    <h2>측정값 → 그래프</h2>
    <p>가로축은 조건(예: 시간), 세로축은 관찰값(예: 거리)입니다. 이름에 단위도 적으세요.</p>
    <div className="grid">
      <label>가로축 이름<input value={xLabel} maxLength={40} onChange={event => setXLabel(event.target.value)} /></label>
      <label>세로축 이름<input value={yLabel} maxLength={40} onChange={event => setYLabel(event.target.value)} /></label>
    </div>
    {rows.map((row, index) => <div className="measurement-row" key={row.id}>
      {(['x', 'y'] as const).map(axis => <label key={axis}>{index + 1}번 {axis === 'x' ? '조건' : '관찰값'}
        <input type="number" step="any" value={row[axis]}
          onChange={event => {
            const value = event.target.value;
            setRows(current => current.map(item => item.id === row.id ? { ...item, [axis]: value } : item));
          }} />
      </label>)}
      <button type="button" className="secondary" disabled={rows.length <= 2}
        onClick={() => setRows(current => current.filter(item => item.id !== row.id))}>삭제</button>
    </div>)}
    <button type="button" className="secondary" disabled={rows.length >= 30}
      onClick={() => setRows(current => [...current, { id: Math.max(...current.map(item => item.id)) + 1, x: '', y: '' }])}>측정 행 추가</button>
    {points.length ? <>
      <p role="status">{points.length}개 측정값을 표시합니다. 한 점에서 경향을 결론 내리지 마세요.</p>
      <figure className="student-chart">
        <svg role="img" aria-label={`${xLabel}에 따른 ${yLabel} 그래프`} viewBox="0 0 340 170">
          <path d="M42 25V151H315" fill="none" stroke="#6b7e91" />
          <polyline points={points.map(point => point.x + ',' + point.y).join(' ')} fill="none" stroke="#07575c" strokeWidth="2" />
          {points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r={4} fill="#07575c">
            <title>{values[index].x}, {values[index].y}</title>
          </circle>)}
        </svg>
        <figcaption>가로축: {xLabel} · 세로축: {yLabel}. 점의 정확한 값은 입력 표에서 확인하세요.</figcaption>
      </figure>
      <a download="inquiry-measurements.csv" href={csv}>측정값 CSV 내려받기</a>
    </> : <p role="status">한 행에 조건과 관찰값을 모두 입력하면 그래프에 표시됩니다.</p>}
  </article>;
}
