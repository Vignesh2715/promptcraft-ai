import "dotenv/config"; // loads your .env file (must stay the first import)
import { app } from "./app";
import { seedTemplates } from "./templates";

await seedTemplates(); // adds the built-in templates once
app.listen(Number(process.env.PORT) || 3001, () => console.log("API ready"));
