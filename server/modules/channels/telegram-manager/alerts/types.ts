import type { ManagerAlertInput } from "../../../messaging/core";

export type TelegramManagerAlertRelayInput = ManagerAlertInput;

export type TelegramManagerAlertSummaryRow = {
  title: string;
  severity?: string | null;
};

export type TelegramManagerAlertDetailRow = {
  title: string;
  message: string;
  severity?: string | null;
};
