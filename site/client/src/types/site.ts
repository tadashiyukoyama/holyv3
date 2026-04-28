import type { SiteContentState } from "@shared/siteContent";

export type PublicSiteReservationSlot = {
  value: string;
  label: string;
};

export type PublicSiteEvent = {
  id: string;
  title: string;
  eventDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicSiteSnapshot = {
  site: {
    restaurantName: string;
    brandName: string;
    logoUrl: string;
    location: string;
    hours: {
      open: string;
      close: string;
      label: string;
    };
    whatsapp: {
      phoneDigits: string;
      display: string;
      url: string;
    };
    instagram: {
      username: string;
      url: string;
    };
    facebook: {
      display: string;
      url: string;
    };
    reservationSlots: PublicSiteReservationSlot[];
    reservationRooms?: Array<{
      roomId: string;
      houseKey: string;
      label: string;
      shortLabel: string;
      address: string | null;
      hoursLabel: string;
      googleMapsUrl: string | null;
      maxPartySize: number;
      notes: string | null;
    }>;
    houses?: Array<{
      key: string;
      label: string;
      shortLabel: string;
      address: string | null;
      hoursLabel: string;
      instagram: string | null;
      whatsappDigits: string;
      phoneDisplay: string;
      whatsappUrl: string;
      googleMapsUrl: string | null;
      maxPartySize: number | null;
      notes: string | null;
    }>;
  };
  events: PublicSiteEvent[];
  loginUrl: string;
  appUrl: string;
  realtimeUrl: string;
  siteContent: SiteContentState;
};

