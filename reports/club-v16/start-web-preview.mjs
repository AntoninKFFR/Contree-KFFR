import {spawn} from "node:child_process";
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--port", "3116", "--hostname", "127.0.0.1"], {
  stdio: "inherit", env: {...process.env, KFFR_CLUB_LOCAL_PREVIEW: "1"},
});
process.exitCode = await new Promise(resolve => child.on("close", resolve));
