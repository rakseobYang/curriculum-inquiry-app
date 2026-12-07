import { mediaSourceUrl, readPresentationPhoto, type PresentationMaterials } from '../lib/presentation-media';

const photoFields = { title: '사진 제목', creator: '사진 제작자', source: '사진 출처 URL',
  terms: '사진 이용 조건', question: '사진 관찰 질문' };
const videoFields = { title: '영상 제목', creator: '영상 제작자', url: '영상 출처 URL',
  terms: '영상 이용 조건', range: '재생 구간', before: '시청 전 질문', after: '시청 후 질문', offline: '오프라인 대체 활동' };

export const emptyPresentationMaterials = {
  diagram: 'comparison' as PresentationMaterials['diagram'],
  photo: { title: '', creator: '', source: '', terms: '', question: '', approved: false, file: undefined as File | undefined },
  video: { title: '', creator: '', url: '', terms: '', range: '', before: '', after: '', offline: '', approved: false },
};
export type PresentationMaterialInputs = typeof emptyPresentationMaterials;

export async function preparePresentationMaterials(inputs: PresentationMaterialInputs) {
  const result: PresentationMaterials = { diagram: inputs.diagram };
  const warnings: string[] = [];
  const photo = inputs.photo;
  if (photo.file && photo.approved && Object.keys(photoFields).every(key => photo[key as keyof typeof photoFields].trim()) &&
      mediaSourceUrl(photo.source)) {
    try {
      result.photo = { ...await readPresentationPhoto(photo.file), title: photo.title, creator: photo.creator,
        terms: photo.terms, source: mediaSourceUrl(photo.source)!, question: photo.question };
    } catch {
      warnings.push('사진을 열 수 없거나 PNG·JPEG 4MB / 1,600만 픽셀 제한을 초과해 사진 없이 생성했습니다.');
    }
  } else if (photo.file) {
    warnings.push('사진의 출처·이용 확인 또는 관찰 질문이 빠져 사진 없이 생성했습니다.');
  }
  const video = inputs.video;
  const url = mediaSourceUrl(video.url);
  if (video.approved && url && Object.keys(videoFields).every(key => video[key as keyof typeof videoFields].trim())) {
    const { approved, ...details } = video;
    result.video = { ...details, url };
    try {
      const { toDataURL } = await import('qrcode');
      result.video.qr = await toDataURL(url, { width: 420, margin: 4, errorCorrectionLevel: 'M' });
    } catch {
      warnings.push('QR을 만들지 못해 영상 링크만 넣었습니다.');
    }
  } else if (video.url.trim()) {
    warnings.push('영상의 HTTPS 주소·이용 확인 또는 시청 안내가 빠져 영상 없이 생성했습니다.');
  }
  return { result, warnings };
}

export default function PresentationMaterialsEditor({ value, onChange }: {
  value: PresentationMaterialInputs;
  onChange: (value: PresentationMaterialInputs) => void;
}) {
  return <details>
    <summary>PPT 관찰 자료 선택</summary>
    <p>이 선택은 이번 다운로드에만 사용됩니다. 원격 사진 주소는 출처 표시에만 쓰고, 확인한 사진 파일을 직접 선택합니다.</p>
    <label>앱 제작 도식<select value={value.diagram} onChange={event =>
      onChange({ ...value, diagram: event.target.value === 'none' ? 'none' : 'comparison' })}>
      <option value="comparison">관찰·과정 도식 사용</option><option value="none">사용 안 함</option>
    </select></label>
    <fieldset>
      <legend>관찰 사진 · 선택</legend>
      <label>관찰 사진 파일<input type="file" accept="image/png,image/jpeg"
        onChange={event => onChange({ ...value, photo: { ...value.photo, approved: false, file: event.target.files?.[0] } })}/></label>
      {value.photo.file && <div className="grid">{Object.entries(photoFields).map(([key, label]) => {
        const field = key as keyof typeof photoFields;
        return <label key={key}>{label}<input maxLength={field === 'source' ? 512 : 140} value={value.photo[field]}
          onChange={event => onChange({ ...value, photo: { ...value.photo, approved: false, [field]: event.target.value } })}/></label>;
      })}</div>}
      {value.photo.file && <label className="check-option"><input type="checkbox" checked={value.photo.approved}
        onChange={event => onChange({ ...value, photo: { ...value.photo, approved: event.target.checked } })}/>
        이 사진을 PPT에 사용하고 배포할 수 있는 조건을 확인했습니다.</label>}
    </fieldset>
    <fieldset>
      <legend>영상 · 링크와 QR</legend>
      <p>확인한 영상이 없으면 미확보 상태입니다. 영상 파일을 삽입하지 않습니다.</p>
      <div className="grid">{Object.entries(videoFields).map(([key, label]) => {
        const field = key as keyof typeof videoFields;
        return <label key={key}>{label}<input maxLength={field === 'url' ? 512 : 140} value={value.video[field]}
          onChange={event => onChange({ ...value, video: { ...value.video, approved: false, [field]: event.target.value } })}/></label>;
      })}</div>
      {mediaSourceUrl(value.video.url) && <a href={mediaSourceUrl(value.video.url)} target="_blank" rel="noreferrer">영상 재생 확인하기</a>}
      <label className="check-option"><input type="checkbox" checked={value.video.approved}
        onChange={event => onChange({ ...value, video: { ...value.video, approved: event.target.checked } })}/>
        영상 재생과 이용 조건을 확인했습니다.</label>
    </fieldset>
  </details>;
}
