import { serviceSectorLabel, type PublicServiceSector } from "./serviceTaxonomy";

export type ServiceCaptureStep = "name" | "phone" | "company" | "completed";

export type ServiceCaptureReplyDraft = Pick<
  { sector: PublicServiceSector; requiresCompany: boolean },
  "sector" | "requiresCompany"
>;

export function buildServiceCapturePromptReply(
  draft: ServiceCaptureReplyDraft,
  step: ServiceCaptureStep,
  channelCode: "whatsapp" | "instagram" | "site_chat",
  knownPhone?: string | null
) {
  const sectorLabel = serviceSectorLabel(draft.sector);
  if (step === "name") {
    return `Perfeito. Para eu registrar seu atendimento de ${sectorLabel}, qual nome devo usar?`;
  }
  if (step === "phone") {
    if (channelCode === "whatsapp" && knownPhone) {
      return `Só confirmando: posso usar este número de WhatsApp para seguir com seu atendimento de ${sectorLabel}?`;
    }
    return `Qual telefone eu posso usar para seguir com seu atendimento de ${sectorLabel}?`;
  }
  if (step === "company") {
    return `Perfeito. Qual empresa voce representa?`;
  }
  return "Perfeito. Me envia o proximo dado e eu sigo com o atendimento.";
}

export function buildHumanHandoffReply(contactName: string, houseLabel?: string | null) {
  const name = contactName.trim();
  const houseSuffix = houseLabel ? ` da ${houseLabel}` : "";
  return name
    ? `Claro, ${name}. Vou encaminhar para um atendente humano${houseSuffix}. Se quiser, me deixe nome e telefone para agilizar.`
    : `Claro. Vou encaminhar para um atendente humano${houseSuffix}. Se quiser, me deixe nome e telefone para agilizar.`;
}
