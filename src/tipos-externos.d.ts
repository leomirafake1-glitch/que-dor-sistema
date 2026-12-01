/// <reference types="vite/client" />

declare module 'mammoth' {
  const mammoth: { extractRawText(entrada: { arrayBuffer: ArrayBuffer }): Promise<{ value: string }> };
  export default mammoth;
}
