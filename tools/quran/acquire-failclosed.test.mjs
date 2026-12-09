#!/usr/bin/env node
// The acquisition must stop rather than quietly drop content.
//
// QuranEnc's dataset returns footnotes on every aya, empty today. If a release ever fills them, tafsir.json (which ships
// the commentary only) would lose that text without a word. This answers the tool with a response that carries footnotes
// and requires it to fail, naming the field and the verse, and to write nothing.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sha = p => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const target = path.join(ROOT, "tafsir.json");
const before = fs.existsSync(target) ? sha(target) : null;

const aya = n => ({ id: String(n), sura: "1", aya: String(n), arabic_text: "بسم الله", translation: "تفسير " + n, footnotes: "" });
const server = http.createServer((req, res) => {
  const n = Number(req.url.replace(/\D/g, "")) || 1;
  const list = n === 1 ? [aya(1), Object.assign(aya(2), { footnotes: "حاشية لا ننشرها" })] : [aya(1)];
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ result: list }));
});

server.listen(0, "127.0.0.1", () => {
  const port = server.address().port;
  /* spawn, not spawnSync: the server lives in this process, so a synchronous child would block the reply it waits for */
  const child = spawn(process.execPath, [path.join(ROOT, "tools/quran/acquire-tafsir-quranenc.mjs"), "--api-base", `http://127.0.0.1:${port}/`], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", d => { out += d; });
  child.stderr.on("data", d => { out += d; });
  child.on("close", status => {
    server.close();
    const problems = [];
    if (status === 0) problems.push("the tool exited 0 on a response that carries footnotes");
    if (!/footnotes/.test(out)) problems.push("the error does not name the field: " + out.slice(0, 300));
    if (!/sura 1 aya 2/.test(out)) problems.push("the error does not name the verse: " + out.slice(0, 300));
    const after = fs.existsSync(target) ? sha(target) : null;
    if (after !== before) problems.push("tafsir.json changed even though the run failed");
    if (problems.length) { console.error("acquire-failclosed FAILED"); problems.forEach(p => console.error("  - " + p)); process.exit(1); }
    console.log("acquire-failclosed OK — footnotes stop the run, named field and verse, nothing written");
  });
});
