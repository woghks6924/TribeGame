/** 앱(Metro)에서는 에셋 번호, 웹 미리보기(esbuild)에서는 파일 주소 */
declare module '*.glb' {
  const asset: number | string;
  export default asset;
}
