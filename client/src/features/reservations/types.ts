export type ReservationFormMode = "create" | "edit";

export type ReservationFormState = {
  roomId: string;
  reservationDate: string;
  customerName: string;
  customerPhone: string;
  reservationTime: string;
  partySize: number;
  notes: string;
};

export type ReservationRecord = {
  id: string;
  code?: string | null;
  status: string;
  roomId?: string | null;
  tableId?: string | null;
  reservationDate?: string | null;
  reservationTime?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  partySize?: number | string | null;
  notes?: string | null;
};

export type ReservationRoom = {
  id: string;
  name: string;
  houseKey?: string | null;
};
