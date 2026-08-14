import "dotenv/config";
import { createServer } from "./interfaces/http/server";

// Rede de segurança: uma promise rejeitada fora do ciclo request/response do Express
// (ex.: um bug num asyncHandler que escapou) não deve derrubar o processo inteiro.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
});

const app = createServer();
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`backend rodando em http://localhost:${port}`);
});
