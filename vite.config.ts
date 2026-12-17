import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

// Replace the disk font loader with build-time assets only for the public app.
export default defineConfig(({ mode }) =>
  mode === "demo"
    ? {
        base: "./",
        build: { outDir: "showcase" },
        resolve: { alias: { "csv-parse/sync": "csv-parse/browser/esm/sync" } },
        plugins: [
          {
            name: "embedded-proof-fonts",
            enforce: "pre",
            load(id) {
              if (!id.endsWith("/server/fonts.ts")) return;
              const dir = "node_modules/@fontsource/dm-sans/";
              const assets = [500, 700].map((weight) => ({
                weight,
                data: readFileSync(
                  dir + "files/dm-sans-latin-" + weight + "-normal.woff",
                ).toString("base64"),
              }));
              return (
                'import ot from "opentype.js"; export const license=' +
                JSON.stringify(readFileSync(dir + "LICENSE", "utf8")) +
                ";export const fonts=" +
                JSON.stringify(assets) +
                ".map(f=>({...f,face:ot.parse(Uint8Array.from(atob(f.data),s=>s.charCodeAt(0)).buffer)}))"
              );
            },
          },
        ],
      }
    : {},
);
