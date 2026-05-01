import { Router } from "express";
import { requirePermission } from "../../../auth/permissions";
import { loadWhatsAppDiagnostics } from "./diagnostics";
import { parseWhatsAppSendTestBody, sendWhatsAppTestMessage } from "./service";

export function whatsappRouter() {
  const r = Router();

  r.get("/status", requirePermission("whatsapp:read"), async (_req, res) => {
    return res.json(await loadWhatsAppDiagnostics());
  });

  r.post("/send-test", requirePermission("whatsapp:test"), async (req, res) => {
    const body = parseWhatsAppSendTestBody(req.body);
    if (!body.success) {
      return res.status(400).json({ error: "invalid_body", issues: body.error.issues });
    }

    return res.json(await sendWhatsAppTestMessage(body.data));
  });

  return r;
}
