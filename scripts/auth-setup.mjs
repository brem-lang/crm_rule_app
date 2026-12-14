#!/usr/bin/env node
// Generates the auth environment variables for .env / .env.local / Vercel.
// Prompts for the password without echoing it; prints a scrypt hash, never
// the password itself. Run in your own terminal: npm run auth:setup
import { randomBytes, scrypt } from "node:crypto";
import { stdin, stdout, exit } from "node:process";
import { createInterface } from "node:readline/promises";

const N = 2 ** 15, r = 8, p = 1, KEYLEN = 64;

if (!stdin.isTTY) {
  console.error("Run this in an interactive terminal (it hides your password as you type).");
  exit(1);
}

async function ask(question) {
  const rl = createInterface({ input: stdin, output: stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim();
}

function askHidden(question) {
  return new Promise((resolve) => {
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") { stdout.write("\n"); exit(130); } // Ctrl+C
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const username = (await ask("Email or username: ")).toLowerCase();
if (!username) { console.error("Username is required."); exit(1); }

const password = await askHidden("Password (min 12 characters): ");
if (password.length < 12) { console.error("Password must be at least 12 characters."); exit(1); }
if ((await askHidden("Confirm password: ")) !== password) {
  console.error("Passwords do not match."); exit(1);
}

const salt = randomBytes(16);
const hash = await new Promise((resolve, reject) =>
  scrypt(password, salt, KEYLEN, { N, r, p, maxmem: 256 * N * r }, (e, k) => (e ? reject(e) : resolve(k))),
);

const lines = [
  `AUTH_USERNAME=${username}`,
  `AUTH_PASSWORD_HASH=scrypt:${N}:${r}:${p}:${salt.toString("base64url")}:${hash.toString("base64url")}`,
  `AUTH_SECRET=${randomBytes(32).toString("base64url")}`,
];
console.log("\nAdd these lines to .env.local (or .env), and to Vercel → Settings → Environment Variables:\n");
console.log(lines.join("\n"));
console.log("\nKeep them private. Changing AUTH_SECRET signs everyone out.");
