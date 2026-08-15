import "dotenv/config";
import fs from "fs";
import https from "https";
import http from "http";
import { createServer } from "./interfaces/http/server";

// Rede de segurança: uma promise rejeitada fora do ciclo request/response do Express
// (ex.: um bug num asyncHandler que escapou) não deve derrubar o processo inteiro.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
});

const app = createServer();
const port = process.env.PORT || 3000;

const certPath = process.env.TLS_CERT_PATH;
const keyPath = process.env.TLS_KEY_PATH;

const server =
  certPath && keyPath && fs.existsSync(certPath) && fs.existsSync(keyPath)
    ? https.createServer({ cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }, app)
    : http.createServer(app);

server.listen(port, () => {
  const scheme = server instanceof https.Server ? "https" : "http";
  console.log(`backend rodando em ${scheme}://localhost:${port}`);
});
