import { defineConfig } from "vite";

export default defineConfig({
  build: {
    ssr: "src/cli.ts",
    outDir: "dist-cli",
    target: "node18",
    minify: false,
    rollupOptions: {
      output: { format: "cjs", entryFileNames: "keydocs.cjs" },
    },
  },
  ssr: { noExternal: true },
});
