import http from "node:http";
import fs from "node:fs";
http
  .createServer((req, res) => {
    if (req.url.startsWith("/api/")) {
      const upstream = http.request(
        {
          hostname: "127.0.0.1",
          port: 8080,
          path: req.url,
          method: req.method,
          headers: req.headers,
        },
        (response) => {
          res.writeHead(response.statusCode, response.headers);
          response.pipe(res);
        },
      );
      upstream.on("error", () => {
        res.writeHead(502);
        res.end();
      });
      return req.pipe(upstream);
    }
    if (
      /^\/photos\/[a-z0-9-]+\.jpg$/.test(req.url) &&
      fs.existsSync("dist" + req.url)
    ) {
      res.setHeader("Content-Type", "image/jpeg");
      return fs.createReadStream("dist" + req.url).pipe(res);
    }
    const type = {
      "/": "text/html",
      "/app.js": "text/javascript",
      "/app.css": "text/css",
    }[req.url];
    if (!type) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader("Content-Type", type);
    fs.createReadStream(
      "dist" + (req.url === "/" ? "/index.html" : req.url),
    ).pipe(res);
  })
  .listen(5173, "127.0.0.1");
