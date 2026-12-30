const fs = require("fs");
const os = require("os");
const path = require("path");

const tokenPath = path.join(os.tmpdir(), "anonymous_token");
if (!fs.existsSync(tokenPath)) {
  fs.writeFileSync(tokenPath, "", "utf8");
}

process.env.CORS_ALLOW_ORIGIN = "*";

const { serveNcmApi } = require("@neteasecloudmusicapienhanced/api/server");

serveNcmApi({
  checkVersion: false,
  port: 3000,
  host: "127.0.0.1",
})
  .then(() => {
    console.log("POCKET-01 NetEase Music Bridge (v4.42.0) running at http://127.0.0.1:3000");
  })
  .catch((err) => {
    console.error("Failed to start NetEase Music Bridge:", err);
    process.exit(1);
  });
