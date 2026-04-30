export type WaitlistStatus = "waiting" | "contacted" | "seated" | "cancelled" | string;

export interface WaitlistRoom {
  id: string;
  name: string;
  houseKey?: string | null;
}

export interface WaitlistRecord {
  id: string;
  roomId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  partySize: number;
  notes?: string | null;
  status: WaitlistStatus;
}

export interface WaitlistFormState {
  roomId: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  notes: string;
}
