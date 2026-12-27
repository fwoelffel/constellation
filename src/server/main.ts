import { serve } from "./serve";

// node dist-server/main.js [folder of sky.json] [port], from the folder that holds dist/
const [folder = "/data", port = "8080"] = process.argv.slice(2);

const server = await serve({ dist: "dist", folder, port: Number(port) });
console.log(`Constellation is listening on port ${port}, with its sky in ${folder}.`);

// Docker's stop: lets a write in progress finish.
process.on("SIGTERM", () => server.close());
process.on("SIGINT", () => server.close());
