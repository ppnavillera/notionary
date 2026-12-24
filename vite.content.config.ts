import { defineConfig } from "vite";
import { resolve } from "path";

// content script는 classic script로 실행되어 import를 쓸 수 없습니다.
// 다른 진입점과 모듈을 공유해도 청크가 분리되지 않도록 단독 IIFE로 빌드합니다.
export default defineConfig({
  build: {
    emptyOutDir: false, // vite.config.ts의 결과물을 지우지 않음
    copyPublicDir: false,
    rollupOptions: {
      input: resolve(__dirname, "src/content.ts"),
      output: { format: "iife", entryFileNames: "content.js" },
    },
  },
});
