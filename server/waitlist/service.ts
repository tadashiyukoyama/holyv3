export type {
  WaitlistCreateInput,
  WaitlistCreateRecordInput,
  WaitlistListQueryInput,
  WaitlistStatus,
  WaitlistUpdateInput,
} from "../modules/waitlist/service";
export {
  createWaitlistRecord,
  listWaitlistRecords,
  loadWaitlistById,
  loadWaitlistByReservationReference,
} from "../modules/waitlist/service";
