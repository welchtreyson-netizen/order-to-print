import { readFileSync, writeFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const { dependencies } = JSON.parse(read("package.json"));
const notices = [...Object.keys(dependencies), "scheduler"].map((name) => {
  const folder = "node_modules/" + name;
  const { version } = JSON.parse(read(folder + "/package.json"));
  return name + " " + version + "\n\n" + read(folder + "/LICENSE").trim();
});
writeFileSync("showcase/third-party.txt", notices.join("\n\n---\n\n") + "\n");
