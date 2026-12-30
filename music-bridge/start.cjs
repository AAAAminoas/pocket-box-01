const { serveNcmApi } = require("@neteasecloudmusicapienhanced/api/server");

process.env.CORS_ALLOW_ORIGIN = "*";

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
