import { Router } from "express";
import { AssignBodySchema } from "./schemas";
import { assignToTable } from "./service";

export function assignRouter() {
  const r = Router();

  r.post("/table", async (req, res) => {
    const body = AssignBodySchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await assignToTable(body.data);
    return res.status(result.status).json(result.body);
  });

  return r;
}
