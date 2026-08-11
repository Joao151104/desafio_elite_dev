import "dotenv/config";
import { createServer } from "./interfaces/http/server";

const app = createServer();
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`backend rodando em http://localhost:${port}`);
});
