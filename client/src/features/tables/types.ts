export type TableShape = "round" | "rect";

export type TableStatus = "available" | "blocked" | "out_of_service" | "occupied" | string;

export type TableMergeRole = "single" | "anchor" | "member" | string;

export interface TableRecord {
  id: string;
  code: string;
  name: string;
  capacity: number;
  status: TableStatus;
  shape?: TableShape | string | null;
  x: number;
  y: number;
  w?: number | null;
  h?: number | null;
  rotation?: number | null;
  roomId?: string | null;
  isActive?: boolean | null;
  mergeRole?: TableMergeRole | null;
  groupId?: string | null;
}

export interface RoomRecord {
  id: string;
  name: string;
  houseKey?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface TableReservation {
  code: string;
  customer_name: string;
  party_size: number;
  table_assigned_at?: string | null;
}

export interface TableOccupancy {
  id: string;
  effective_status?: string | null;
  active_reservation?: TableReservation | null;
}

export interface ReservationRecord {
  id: string;
  reservationTime: string;
  customerName: string;
  partySize: number;
  code: string;
  status: string;
  tableId?: string | null;
}

export interface WaitlistRecord {
  id: string;
  customerName: string;
  customerPhone?: string | null;
  partySize: number;
  status: string;
}

export interface AssignableItem {
  type: "waitlist" | "reservation";
  id: string;
  title: string;
  sub?: string;
}

export interface PendingMergeState {
  anchorId: string;
  memberId: string;
  anchorName: string;
  memberName: string;
}
