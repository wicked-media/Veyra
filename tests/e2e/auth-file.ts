import path from "node:path";

const authDir = path.resolve("tests/e2e/.auth");

export const authFile = path.join(authDir, "user.json");
export const priyaAuthFile = path.join(authDir, "priya.json");
export const sophieAuthFile = path.join(authDir, "sophie.json");
