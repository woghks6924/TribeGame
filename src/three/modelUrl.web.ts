/**
 * 웹 미리보기: 모델이 app.js 안에 data 주소로 들어 있다.
 * 미리보기 화면의 보안 규칙이 data 주소 읽기(fetch)를 막으므로 blob 주소로 바꿔서 넘긴다. 한 번만 바꾼다.
 */
const cache = new Map<string, string>();
export function loadableModel(src: number | string): string {
  const s = String(src);
  if (!s.startsWith('data:')) return s;
  const hit = cache.get(s);
  if (hit) return hit;
  const [head, b64] = s.split(',', 2);
  const type = head.slice(5).split(';')[0] || 'application/octet-stream';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  cache.set(s, url);
  return url;
}
