import type { Batch } from "../shared/model.ts";
export async function api<T = Batch>(
  path: string,
  payload?: unknown,
): Promise<T> {
  if (import.meta.env.MODE === "demo")
    return (await import("./demo.ts")).simulate(path, payload) as T;
  const response = await fetch(
    "/api/" + path,
    payload === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
export function svgUrl(svg: string) {
  return URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
}
