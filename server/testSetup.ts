import { afterEach } from "vitest";
import { clearOpenAIConfigCache } from "./modules/settings/openaiCache";

afterEach(() => {
  clearOpenAIConfigCache();
});
