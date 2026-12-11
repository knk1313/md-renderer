// build.mjs（esbuild）が、CSS と HTML を文字列として埋め込む
declare module "*.css" {
  const text: string;
  export default text;
}
declare module "*.html" {
  const text: string;
  export default text;
}
