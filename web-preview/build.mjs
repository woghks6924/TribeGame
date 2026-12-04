// 웹 미리보기 묶기: npm run web-preview → web-preview/dist/{index.html, app.js}
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(here, 'main.tsx')],
  outfile: join(out, 'app.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  jsx: 'automatic',
  alias: { 'react-native': 'react-native-web' },
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'],
  // 3D 모델은 app.js 옆에 파일로 내보내고, 코드에는 그 파일 주소가 들어간다.
  loader: { '.js': 'jsx', '.glb': 'file' },
  assetNames: '[name]-[hash]',
  define: { 'process.env.EXPO_PUBLIC_TILE_BASE_URL': '""', 'process.env.NODE_ENV': '"production"', 'process.env.EXPO_OS': '"web"', __DEV__: 'false', global: 'globalThis' },
  logLevel: 'info',
});

writeFileSync(
  join(out, 'index.html'),
  `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TRI.BE Race 앱 미리보기</title>
<style>
html, body { height: 100%; margin: 0; }
body { overflow: hidden; background: #E6E9EC; color-scheme: light; font-family: -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif; }
#root { display: flex; height: 100%; }
</style>
</head>
<body>
<div id="root"></div>
<script src="app.js" defer></script>
</body>
</html>
`,
);
