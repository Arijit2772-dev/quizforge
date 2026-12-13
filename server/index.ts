import Anthropic from "@anthropic-ai/sdk";
import { createApp } from "./app.js";

// Credentials come from ANTHROPIC_API_KEY or an `ant auth login` profile; never from the browser.
const port = Number(process.env.PORT ?? 8787);
createApp(new Anthropic()).listen(port, () => console.log(`QuizForge API on http://localhost:${port}`));
