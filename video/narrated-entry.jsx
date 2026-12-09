import React, {useEffect, useState} from 'react';
import {Audio, Composition, Img, Sequence, registerRoot, staticFile, useCurrentFrame, useDelayRender} from 'remotion';
import {InquiryAnimation} from './inquiry-animation.jsx';

const fps = 24;
const palette = {background: '#eaf0f5', body: '#17283b', accent: '#07575c', muted: '#44566a'};

const mapNodes = {
  trailer: ['성취기준 선택', '탐구 수업안 만들기', '교사 검토', '저장과 PPTX'],
  process: ['개발 목적', '개선 전후 비교', '공개 앱 검증', '교사 검토'],
};

function OrbitMap({film}) {
  const nodes = mapNodes[film];
  const locations = [[239, 86], [945, 86], [239, 288], [945, 288]];
  return <div style={{position: 'absolute', top: 124, left: 48, width: 1184, height: 405, borderRadius: 20, overflow: 'hidden', background: '#101c34', color: 'white'}}>
    <Img src={staticFile('discovery-world.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 44%', opacity: 0.78}} />
    <svg viewBox="0 0 1184 405" width="1184" height="405" style={{position: 'absolute', inset: 0}} aria-hidden="true">
      <ellipse cx="592" cy="187" rx="383" ry="145" transform="rotate(-12 592 187)" fill="none" stroke="#f2c47f" strokeOpacity=".7" strokeWidth="2" />
      <ellipse cx="592" cy="187" rx="350" ry="149" transform="rotate(16 592 187)" fill="none" stroke="#a0ebe1" strokeOpacity=".65" strokeWidth="2" />
      {locations.map(([x, y]) => <line key={x + ',' + y} x1="592" y1="187" x2={x} y2={y} stroke="#d7faf5" strokeWidth="2" />)}
    </svg>
    <div style={{position: 'absolute', left: 452, top: 152, width: 280, height: 70, background: '#07575c', border: '2px solid #f2c47f', borderRadius: 40, display: 'grid', placeItems: 'center', fontSize: 31, fontWeight: 700}}>
      {film === 'trailer' ? '한 차시의 설계' : '제작 과정'}
    </div>
    {nodes.map((title, index) => {
      const [x, y] = locations[index];
      return <div key={title} style={{position: 'absolute', left: x - 130, top: y - 26, width: 260, height: 52, background: '#f7fcff', color: '#17283b', borderRadius: 26, display: 'grid', placeItems: 'center', fontSize: 25, fontWeight: 700}}>{title}</div>;
    })}
  </div>;
}

function Scene({scene, film, intro}) {
  const frame = useCurrentFrame();
  const cue = scene.cues.find(({from, duration}) => frame >= from && frame < from + duration);
  const captureIndex = scene.captureSizes ? scene.cues.findLastIndex(({from}) => frame >= from) : scene.cues.indexOf(cue);
  const image = scene.live?.[Math.max(0, captureIndex)] ?? scene.live?.[0];
  const captureSize = scene.captureSizes?.[image];
  const captureStyle = captureSize && {
    width: Math.min(1148, captureSize.width * 1.2 / 1.5),
    height: Math.min(433, captureSize.height * 1.2 / 1.5),
    objectFit: 'contain',
  };
  const animation = !image && frame < 96 ? scene.animation : undefined;
  const focused = scene.layout === 'app';
  const focusLabel = scene.note ?? scene.step ?? (intro && film === 'trailer' ? '중학교 과학 교사용' : undefined);
  const captureOpacity = 0.88 + 0.12 * Math.min(1, Math.max(0, frame - (cue?.from ?? 0)) / 4);
  return <div style={{position: 'absolute', inset: 0, background: palette.background, color: palette.body, fontFamily: 'VideoGowun, "Malgun Gothic", sans-serif', padding: '24px 48px'}}>
    <Img src={staticFile('discovery-world.jpg')} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(105deg, #f6fbfff7 0%, #eaf0f5f5 57%, #d8f0efa8 100%)'}} />
    <div style={{position: 'absolute', top: 30, right: -20, width: 590, height: 230, transform: 'rotate(-18deg)', border: '2px solid #07575c32', borderRadius: '50%'}} />
    <div style={{position: 'absolute', top: 42, right: 72, width: 16, height: 16, borderRadius: '50%', background: '#f2c47f'}} />
    <div style={{position: 'relative', fontSize: 20, color: palette.accent, fontWeight: 700}}>과학 탐구 수업 설계기</div>
    <h1 style={{position: 'relative', fontFamily:'VideoJua, VideoGowun, sans-serif', fontWeight:400, fontSize: 48, margin: '8px 0 12px'}}>{scene.title}</h1>
    {image && <div style={{position: 'relative', height: 453, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(focused ? {background:'#ffffffc9', border:'2px solid #9ebec8', borderRadius:14, overflow:'hidden'} : {})}}>
      <Img src={staticFile(image)} style={captureStyle ?? (focused ? {width:'100%', height:'100%', objectFit:'contain', boxSizing:'border-box', padding:'8px 16px', opacity:captureOpacity} :
        {maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', boxShadow: '0 10px 30px #17283b33', border: '3px solid #07575c', borderRadius: 12})} />
      {!focused && scene.step && <span style={{position: 'absolute', top: 12, left: 12, background: '#07575c', color: '#fff', borderRadius: 16, padding: '8px 14px', fontWeight: 700, fontSize: 22}}>{scene.step}</span>}
    </div>}
    {focused && focusLabel && <div style={{position:'absolute', top:43, right:48, color:palette.accent, background:'#f6fbff', padding:'8px 17px', border:'1px solid #9ebec8', borderRadius:18, fontSize:22, fontWeight:700}}>{focusLabel}</div>}
    {scene.images.length > 0 && <div style={{position: 'relative', display: 'flex', gap: 28, height: 420}}>
      {scene.images.map((image, index) => <div key={image} style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'}}>
        <strong style={{fontSize: 24, marginBottom: 5, color: palette.accent}}>{index === 0 ? '개선 전' : '개선 후'}</strong>
        <Img src={staticFile(image)} style={{width: '100%', height: 378, objectFit: scene.mobile ? 'contain' : 'cover', objectPosition: 'top', borderRadius: 8}} />
      </div>)}
    </div>}
    {scene.quote && <blockquote style={{position: 'relative', fontSize: 40, lineHeight: 1.45, borderLeft: '6px solid ' + palette.accent, margin: '64px 0 0', padding: '26px 34px', background: '#ffffffeb', borderRadius: 10, wordBreak: 'keep-all'}}>{scene.quote}</blockquote>}
    {scene.note && !image && <p style={{position: 'relative', fontSize: scene.quote ? 22 : 32, color: palette.muted, marginTop: scene.quote ? 22 : 88}}>{scene.note}</p>}
    {intro && !image && <OrbitMap film={film} />}
    {!intro && !scene.quote && !image && !scene.images.length && <div style={{position: 'absolute', left: 48, top: scene.note ? 260 : 125, width: 1184, height: scene.note ? 280 : 412, overflow: 'hidden', borderRadius: 18, border: '1px solid #07575c66', background: 'radial-gradient(ellipse at 60% 54%, #fff8d7 0%, #f2c47f 3%, #2c7a8e 19%, #162c49 44%, #101c34 75%)'}}>
      <svg viewBox="0 0 1184 400" width="100%" height="100%" aria-hidden="true">
        {Array.from({length: 48}, (_, i) => <circle key={i} cx={(i * 197 + 11) % 1184} cy={(i * 83 + 31) % 400} r={i % 5 === 0 ? 2.3 : 1.1} fill={i % 5 === 0 ? '#f2c47f' : '#eaf0f5'} opacity={0.56} />)}
        <ellipse cx="706" cy="216" rx="385" ry="51" transform="rotate(-13 706 216)" fill="none" stroke="#bdedee" strokeOpacity=".62" strokeWidth="3" />
        <ellipse cx="706" cy="216" rx="450" ry="83" transform="rotate(-13 706 216)" fill="none" stroke="#f2c47f" strokeOpacity=".5" strokeWidth="2" />
      </svg>
    </div>}
    {animation && <InquiryAnimation key={animation} kind={animation} frame={frame} />}
    <div data-caption style={{position: 'absolute', bottom: 28, left: 48, right: 48, minHeight: 100, padding: '12px 28px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: '#fff', border: '1px solid #a4c4c8', borderBottom: '4px solid #07575c', borderRadius: 12, fontSize: 31, lineHeight: 1.24, wordBreak: 'keep-all', overflowWrap: 'anywhere'}}>{cue?.text}</div>
    {scene.cues.map(({from, duration, audio}) => <Sequence key={audio} from={from} durationInFrames={duration}><Audio src={staticFile(audio)} /></Sequence>)}
  </div>;
}

function Film({scenes, film}) {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender('Load bundled Korean font'));
  useEffect(() => {
    const fonts = [
      new FontFace('VideoGowun', `url("${staticFile('fonts/GowunDodum-Regular.woff2')}")`),
      new FontFace('VideoJua', `url("${staticFile('fonts/Jua-Regular.ttf')}")`),
    ];
    Promise.all(fonts.map(font => font.load())).then(loaded => {
      loaded.forEach(font => document.fonts.add(font));
      continueRender(handle);
    }).catch(cancelRender);
  }, [handle, continueRender, cancelRender]);
  return scenes.map((scene, index) => <Sequence key={scene.title} from={scene.from} durationInFrames={scene.duration}><Scene scene={scene} film={film} intro={index === 0} /></Sequence>);
}

function Root() {
  return ['trailer', 'process'].map(id => <Composition key={id} id={id} component={Film} fps={fps} width={1280} height={720}
    durationInFrames={1} defaultProps={{scenes: [], film: id}}
    calculateMetadata={({props}) => ({durationInFrames: props.scenes.reduce((total, scene) => total + scene.duration, 0)})} />);
}

registerRoot(Root);
