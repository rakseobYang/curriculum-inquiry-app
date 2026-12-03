'use client';

import { useEffect, useRef, useState } from 'react';
import { validClip } from '../../lib/inquiry-activities';

export default function VideoActivity() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopExport = useRef<(() => void) | null>(null);
  const previewEnd = useRef<number | null>(null);
  const [source, setSource] = useState('');
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState('0');
  const [end, setEnd] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [download, setDownload] = useState<{ url: string; extension: string }>();
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  useEffect(() => () => { if (download) URL.revokeObjectURL(download.url); }, [download]);
  useEffect(() => () => stopExport.current?.(), []);

  const from = Number(start);
  const to = Number(end);
  const valid = Boolean(start.trim() && end.trim() &&
    validClip(from, to, duration === Infinity ? Number.MAX_VALUE : duration));

  function updateDuration(video: HTMLVideoElement) {
    const length = video.duration;
    if (length === Infinity) { setDuration(length); return; }
    if (!Number.isFinite(length) || length <= 0) return;
    setDuration(length);
    setEnd(previous => previous || String(Math.min(30, length)));
  }

  async function preview() {
    const video = videoRef.current;
    if (!video || !valid) return;
    setError('');
    video.currentTime = from;
    previewEnd.current = to;
    try { await video.play(); }
    catch { setError('미리보기를 재생할 수 없습니다. 영상 형식을 확인하세요.'); }
  }

  async function exportClip() {
    const video = videoRef.current;
    if (!video || !valid || stopExport.current) return;
    setError('');
    setDownload(undefined);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const mimeType = typeof MediaRecorder === 'undefined' ? undefined :
      ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!ctx || !mimeType || typeof canvas.captureStream !== 'function' || !video.videoWidth) {
      setError('이 브라우저에서는 편집 영상 내보내기를 지원하지 않습니다. 편집 구간 미리보기는 사용할 수 있습니다.');
      return;
    }
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(2, Math.floor(video.videoWidth * scale / 2) * 2);
    canvas.height = Math.max(2, Math.floor(video.videoHeight * scale / 2) * 2);
    const stream = canvas.captureStream(24);
    let recorder: MediaRecorder;
    try { recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_500_000 }); }
    catch {
      stream.getTracks().forEach(track => track.stop());
      setError('이 기기에서 영상을 인코딩할 수 없습니다.');
      return;
    }
    const chunks: Blob[] = [];
    let frame = 0;
    let timer = 0;
    let cancelled = false;
    const clean = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      video.pause();
      stream.getTracks().forEach(track => track.stop());
      stopExport.current = null;
    };
    const finish = () => {
      cancelAnimationFrame(frame);
      video.pause();
      if (recorder.state !== 'inactive') recorder.stop();
      else clean();
    };
    const fail = () => {
      cancelled = true;
      setError('영상 출력을 마치지 못했습니다. 짧은 구간이나 다른 영상 형식으로 시도하세요.');
      finish();
      setBusy(false);
    };
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      clean();
      if (cancelled) return;
      if (chunks.length) setDownload({
        url: URL.createObjectURL(new Blob(chunks, { type: mimeType })),
        extension: mimeType.includes('mp4') ? 'mp4' : 'webm',
      });
      else setError('편집한 영상이 비어 있습니다. 구간을 확인하세요.');
      setBusy(false);
    };
    recorder.onerror = fail;
    stopExport.current = () => { cancelled = true; finish(); clean(); };
    setBusy(true);
    previewEnd.current = null;
    video.pause();
    video.currentTime = from;
    const draw = () => {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (caption.trim()) {
        const size = Math.max(12, Math.round(canvas.width * 0.044));
        ctx.fillStyle = '#000c';
        ctx.fillRect(0, canvas.height - size * 2, canvas.width, size * 2);
        ctx.fillStyle = '#fff';
        ctx.font = `${size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(caption.trim(), canvas.width / 2, canvas.height - size * .65, canvas.width * .92);
      }
      if (video.currentTime >= to || video.ended) finish();
      else frame = requestAnimationFrame(draw);
    };
    timer = window.setTimeout(fail, (to - from + 8) * 1000);
    try {
      await video.play();
      if (cancelled) return;
      recorder.start();
      draw();
    } catch { fail(); }
  }

  return <article>
    <h2>관찰 영상 → 근거 클립</h2>
    <p>휴대폰이나 태블릿에 있는 영상을 골라 필요한 장면만 자르고 자막을 붙이세요.</p>
    <label>관찰 영상 파일<input type="file" accept="video/*" disabled={busy}
      onChange={event => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (file.size > 80 * 1024 * 1024) {
          setError('80MB 이하의 짧은 영상을 선택하세요.');
          event.target.value = '';
          return;
        }
        setError('');
        setDownload(undefined);
        previewEnd.current = null;
        setDuration(0);
        setStart('0');
        setEnd('');
        setSource(URL.createObjectURL(file));
      }} /></label>
    {source && <>
      <div className="video-preview">
        <video key={source} ref={videoRef} src={source} controls={!busy} playsInline muted preload="metadata"
          onLoadedMetadata={event => updateDuration(event.currentTarget)}
          onDurationChange={event => updateDuration(event.currentTarget)}
          onError={() => setError('이 영상은 브라우저에서 열 수 없습니다. 호환되는 MP4 또는 WebM 파일을 선택하세요.')}
          onTimeUpdate={event => {
            if (previewEnd.current !== null && event.currentTarget.currentTime >= previewEnd.current) {
              event.currentTarget.pause();
              previewEnd.current = null;
            }
          }} />
        {caption.trim() && <p>{caption}</p>}
      </div>
      {!duration && !error && <p role="status">영상 길이를 확인하는 중입니다. 조작이 계속 비활성 상태라면 다른 파일을 선택하세요.</p>}
      {duration === Infinity && <p role="status">길이 정보가 없는 영상입니다. 재생으로 장면을 확인하고 끝 시간을 직접 입력하세요.</p>}
      <div className="grid">
        <label>시작 초<input type="number" min="0" max={Number.isFinite(duration) ? duration : undefined} step="any" disabled={busy} value={start} onChange={event => { setStart(event.target.value); setDownload(undefined); }} /></label>
        <label>끝 초<input type="number" min="0" max={Number.isFinite(duration) ? duration : undefined} step="any" disabled={busy} value={end} onChange={event => { setEnd(event.target.value); setDownload(undefined); }} /></label>
      </div>
      <label>관찰 근거 자막<input maxLength={80} disabled={busy} value={caption} onChange={event => { setCaption(event.target.value); setDownload(undefined); }} /></label>
      <small>내보낼 구간은 0.25~30초입니다. 내보낸 영상에는 자막이 포함되며 소리는 제거됩니다.</small>
      {!valid && duration > 0 && <p role="status">영상 길이 안에서 시작과 끝을 조정하세요.</p>}
      <div className="grid">
        <button type="button" className="secondary" disabled={!valid || busy} onClick={() => void preview()}>편집 구간 미리보기</button>
        <button type="button" disabled={!valid || busy} onClick={() => void exportClip()}>{busy ? '영상 만드는 중…' : '자막 영상 만들기'}</button>
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
    {download && <a download={`inquiry-clip.${download.extension}`} href={download.url}>편집 영상 내려받기</a>}
  </article>;
}
