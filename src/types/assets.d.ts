/** 앱(Metro)에서는 에셋 번호, 웹 미리보기(esbuild)에서는 파일 주소 */
declare module '*.glb' {
  const asset: number | string;
  export default asset;
}

/** 앱(Metro)에서는 에셋 번호, 웹 미리보기(esbuild)에서는 data: 주소. 화면에서는 src/ui/images.ts 의 img() 로 감싼다. */
declare module '*.jpg' {
  const asset: number | string;
  export default asset;
}
declare module '*.png' {
  const asset: number | string;
  export default asset;
}
