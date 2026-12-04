let cached: boolean | null = null;
/** 브라우저가 WebGL 을 지원하는지 한 번만 확인한다. 안 되면 2D 화면으로 대신한다. */
export function canGL(): boolean {
  if (cached === null) {
    try {
      const c = document.createElement('canvas');
      cached = !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      cached = false;
    }
  }
  return cached;
}
