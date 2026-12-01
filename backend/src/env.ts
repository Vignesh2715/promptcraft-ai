// Loads the .env file that lives in the PROJECT ROOT, no matter which folder the server is started from.
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), quiet: true });
