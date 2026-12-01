import "./env"; // loads the .env file from the project root (must stay the first import)
import { app } from "./app";
import { seedTemplates } from "./routes/templates";

await seedTemplates(); // adds the built-in templates once
app.listen(Number(process.env.PORT) || 3001, () => console.log("API ready"));
