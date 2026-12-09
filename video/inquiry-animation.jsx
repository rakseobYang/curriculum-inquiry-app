import React from 'react';

const ink = '#182c45';
const teal = '#087f80';
const amber = '#f2c47f';

function Explorer({x, y, scale, jacket, space, frame, phase}) {
  const gesture = 11 * Math.sin(frame / 11 + phase);
  const blink = (frame + phase * 17) % 81 < 4;
  const gaze = Math.sin(frame / 22 + phase) * 3;
  return <g transform={`translate(${x} ${y}) scale(${scale})`} stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M-54 132V96Q-54 61-12 60H12Q54 60 54 96V132Z" fill={space ? jacket : '#f4fbff'} />
    <path d="M-17 64l17 28 16-28m-16 28v40" fill="none" stroke={jacket} />
    <rect x="-42" y="95" width="20" height="13" rx="4" fill={jacket} />
    {space && <circle cx="0" cy="9" r="61" fill="#d9f6ff" />}
    <circle cx="0" cy="6" r="43" fill="#ffd7b0" />
    <path d="M-40 0Q-47-39-6-40Q34-44 42-7Q24-10 7-25Q-7-10-40 0Z" fill="#243756" />
    <path d="M-35 7H35M-31 2h23v17h-23zm39 0h23v17H8z" fill="#ceeff4" strokeWidth="3" opacity={space ? 0.35 : 1} />
    <ellipse cx={-19 + gaze} cy="11" rx="3" ry={blink ? 1 : 4} fill={ink} stroke="none" />
    <ellipse cx={20 + gaze} cy="11" rx="3" ry={blink ? 1 : 4} fill={ink} stroke="none" />
    <path d="M-9 30q9 8 18 0" fill="none" strokeWidth="3" />
    {space && <path d="M-46-8q6-26 33-35" fill="none" stroke="#fff" strokeWidth="6" />}
    <g transform={`rotate(${gesture} 44 91)`}>
      <path d="M44 92l29 14 39-25" fill="none" stroke={jacket} strokeWidth="15" />
      <circle cx="112" cy="81" r="9" fill={space ? '#e8fafc' : '#ffd7b0'} />
    </g>
  </g>;
}

const labels = {
  space: ['상상 속 우주 관찰', '어떤 점이 서로 다를까요?'],
  lab: ['보안경을 쓰고 안전하게 관찰', '같은 기준으로 길이를 재어 볼까요?'],
  compare: ['교사와 학생이 기록 비교', '어떤 관찰이 설명을 뒷받침할까요?'],
};

export function InquiryAnimation({kind, frame}) {
  const space = kind === 'space';
  const [label, question] = labels[kind];
  const toolShift = Math.sin(frame / 14) * 8;
  return <div style={{position:'absolute', top:124, left:48, width:1184, height:405, overflow:'hidden', borderRadius:20, border:'1px solid #9ebcc7', background:space ? '#152d4c' : '#e3f5f3'}}>
    <svg viewBox="0 0 1184 405" width="100%" height="100%" aria-hidden="true">
      {space ? <>
        {Array.from({length: 34}, (_, i) => <circle key={i} cx={(i * 151 + 14) % 1184} cy={(i * 71 + 13) % 330} r={i % 5 ? 1.5 : 3} fill="#d5f9ff" opacity={0.62 + Math.sin(frame / 25 + i) * 0.18} />)}
        <ellipse cx="878" cy="147" rx="164" ry="32" transform="rotate(-14 878 147)" fill="none" stroke={amber} strokeWidth="4" />
        <circle cx="878" cy="147" r="92" fill="#7ed4dc" />
        <path d="M797 114q82 60 161 14m-157 47q73 37 157 2" fill="none" stroke="#c3f7ef" strokeWidth="14" opacity=".55" />
        <circle cx={878 + 140 * Math.cos(frame / 38)} cy={147 + 48 * Math.sin(frame / 38)} r="12" fill={amber} />
      </> : <>
        <rect x="746" y="46" width="335" height="221" rx="14" fill="#fff" stroke="#95cbd1" strokeWidth="4" />
        {kind === 'lab' ?
          <g transform={`translate(${toolShift} 0)`}>
            <path d="M796 178h225v32H796Z" fill={amber} stroke={ink} strokeWidth="3" />
            {Array.from({length: 15}, (_, i) => <path key={i} d={`M${803+i*14} 178v${i%5 ? 8 : 14}`} stroke={ink} strokeWidth="2" />)}
            <path d="M854 156q-14-37 76-52 26 39-25 58Z" fill="#83bc84" stroke={ink} strokeWidth="3" />
          </g> :
          <g>
            <path d="M805 83v135h220" fill="none" stroke={ink} strokeWidth="4" />
            <rect x="844" y="142" width="46" height="74" rx="4" fill={teal} />
            <rect x="931" y="107" width="46" height="109" rx="4" fill={amber} />
            <circle cx={910 + toolShift * 5} cy="91" r="8" fill="#148f91" />
          </g>}
      </>}
      <Explorer x={239} y={175} scale={1.05} jacket={teal} space={space} frame={frame} phase={0} />
      <Explorer x={477} y={203} scale={0.86} jacket={amber} space={space} frame={frame} phase={1.8} />
      <path d="M160 321H1085" stroke={space ? '#8eacce' : '#539ca5'} strokeWidth="4" strokeLinecap="round" />
    </svg>
    <div style={{position:'absolute', top:12, left:15, background:'#fff', color:ink, borderRadius:14, padding:'5px 12px', fontSize:19}}>탐구 연출 · {label}</div>
    <div style={{position:'absolute', bottom:12, left:32, right:32, textAlign:'center', color:space ? '#fff' : ink, fontFamily:'VideoJua, VideoGowun, sans-serif', fontSize:32}}>{question}</div>
  </div>;
}
