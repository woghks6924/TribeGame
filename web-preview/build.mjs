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
  alias: { 'react-native': 'react-native-web', '@react-native/assets-registry/registry': join(here, 'stubs/assets-registry.js') },
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'],
  // 3D 모델은 app.js 안에 데이터로 넣는다. 미리보기를 올리는 곳이 .glb 파일을 내주지 않기 때문이다.
  loader: { '.js': 'jsx', '.glb': 'dataurl', '.jpg': 'dataurl', '.png': 'dataurl' },
  define: { 'process.env.EXPO_PUBLIC_TILE_BASE_URL': '""', 'process.env.EXPO_PUBLIC_SUPABASE_URL': '""', 'process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY': '""', 'process.env.NODE_ENV': '"production"', 'process.env.EXPO_OS': '"web"', __DEV__: 'false', global: 'globalThis' },
  // 일부 패키지가 브라우저에 없는 process 를 찾는다. 빈 것으로 채워 둔다.
  banner: { js: 'var process = globalThis.process || { env: {} };' },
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
body { overflow: hidden; background: #F6EEDD; color-scheme: light; font-family: -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif; }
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
