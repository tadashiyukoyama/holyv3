import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Facebook, MapPin, Clock, MessageCircleMore, Instagram, CheckCircle } from "lucide-react";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";
import {
  buildReservationBridgeContext,
  buildReservationChatPrompt,
  launchChat,
  type ReservationAttemptSummary,
} from "@/lib/chatBridge";

const fallbackTimeSlots = [
  { value: "11:30", label: "11h30" },
  { value: "12:00", label: "12h00" },
  { value: "13:00", label: "13h00" },
  { value: "14:00", label: "14h00" },
  { value: "18:00", label: "18h00" },
  { value: "19:00", label: "19h00" },
  { value: "20:00", label: "20h00" },
  { value: "21:00", label: "21h00" },
] as const;

function formatMultilineText(value: string | null | undefined, fallback: string) {
  const source = typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
  return source.replace(/\s*\u00B7\s*/g, "<br />");
}

function formatTimeLabel(value: string, language: "pt" | "en") {
  const [hourPart, minutePart = "00"] = value.split(":");
  const hours = Number(hourPart);
  const minutes = Number(minutePart);

  if (language === "en") {
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  return `${String(hours).padStart(2, "0")}h${String(minutes).padStart(2, "0")}`;
}

function formatPhoneDisplay(phoneDigits: string | null | undefined) {
  const digits = typeof phoneDigits === "string" ? phoneDigits.replace(/\D+/g, "") : "";
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return local || digits;
}

function buildGoogleMapsLink(address: string | null | undefined) {
  const source = typeof address === "string" ? address.trim() : "";
  if (!source) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(source)}`;
}

function getHouseMapPreviewUrl(houseKey: string) {
  if (houseKey === "jundiai") return "/house-maps/jundiai-google-maps.png";
  if (houseKey === "scs") return "/house-maps/scs-google-maps.png";
  return null;
}

const SCS_RESERVATION_WEEKDAYS = new Set(["thursday", "friday", "saturday", "sunday"]);

function getSaoPauloWeekday(date: string) {
  const parsed = new Date(`${date}T12:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
  }).format(parsed).toLowerCase();
}

function isSCSReservationDateAllowed(date: string) {
  const weekday = getSaoPauloWeekday(date);
  if (!weekday) return false;
  return SCS_RESERVATION_WEEKDAYS.has(weekday);
}

function formatReservationDateLabel(date: string, language: "pt" | "en") {
  const parsed = new Date(`${date}T12:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

export default function ReservationSection() {
  const { site } = usePublicSiteSnapshot();
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 1024px)").matches;
  });
  const [submitted, setSubmitted] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const lastAttemptRef = useRef<ReservationAttemptSummary | null>(null);

  const [form, setForm] = useState({
    roomId: "",
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    date: "",
    time: "",
    partySize: 2,
    observations: "",
  });

  useEffect(() => {
    if (visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (form.roomId || !site?.reservationRooms?.length) return;
    setForm((prev) => ({ ...prev, roomId: site.reservationRooms?.[0]?.roomId || "" }));
  }, [form.roomId, site?.reservationRooms]);

  const createReservation = trpc.sitePublic.createReservation.useMutation({
    onSuccess: (data) => {
      const reservationData = data as { reservation?: { id?: string | null } | null } | null;
      setSubmitted(true);
      toast.success(copy.reservation.success);
      dispatchReservationToChat({
        kind: "success",
        reservationId: reservationData?.reservation?.id ?? null,
      });
    },
    onError: (error) => {
      if (error.data?.code === "CONFLICT" && error.message === "room_capacity_insufficient") {
        toast.error(copy.reservation.capacityFull);
        dispatchReservationToChat({
          kind: "error",
          errorCode: "room_capacity_insufficient",
          reason: copy.reservation.capacityFull,
        });
        return;
      }
      if (error.data?.code === "BAD_REQUEST" && error.message === "house_closed_day") {
        toast.error(copy.reservation.scsWeekdayClosed);
        dispatchReservationToChat({
          kind: "error",
          errorCode: "house_closed_day",
          reason: copy.reservation.scsWeekdayClosed,
        });
        return;
      }
      if (error.data?.code === "BAD_REQUEST" && error.message.includes("party_size_exceeds_limit")) {
        toast.error(language === "en" ? "This house does not accept that many guests." : "Esta casa nao aceita essa quantidade de pessoas.");
        dispatchReservationToChat({
          kind: "error",
          errorCode: "party_size_exceeds_limit",
          reason: language === "en" ? "This house does not accept that many guests." : "Esta casa nao aceita essa quantidade de pessoas.",
        });
        return;
      }
      toast.error(copy.reservation.error);
      dispatchReservationToChat({
        kind: "error",
        errorCode: error.message || "reservation_error",
        reason: copy.reservation.error,
      });
    },
  });

  const reservationRooms = site?.reservationRooms || [];
  const selectedRoom = reservationRooms.find((room) => room.roomId === form.roomId) || reservationRooms[0] || null;
  const selectedRoomLimit = Math.max(1, selectedRoom?.maxPartySize || (selectedRoom?.houseKey === "scs" ? 80 : 200));
  const partySizeOptions = Array.from({ length: selectedRoomLimit }, (_, i) => i + 1);
  const houseLocations = site?.houses?.filter((house) => Boolean(house.address)) || [];
  const selectedRoomIsSCS = selectedRoom?.houseKey === "scs";

  const dispatchReservationToChat = (
    outcome:
      | { kind: "success"; reservationId?: string | null }
      | { kind: "error"; errorCode?: string | null; reason?: string | null }
  ) => {
    const attempt = lastAttemptRef.current;
    if (!attempt) return;
    const bridgeContext = buildReservationBridgeContext({
      language,
      attempt,
      outcome,
    });
    launchChat({
      open: true,
      autoSend: true,
      intent: "other",
      message: buildReservationChatPrompt({
        language,
        attempt,
        outcome,
      }),
      metadata: {
        source: "reservation_modal",
        reservationBridgeContext: bridgeContext,
      },
    });
  };

  useEffect(() => {
    if (form.partySize > selectedRoomLimit) {
      setForm((prev) => ({ ...prev, partySize: selectedRoomLimit }));
    }
  }, [form.partySize, selectedRoomLimit]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const clientName = form.clientName.trim();
    const clientPhone = form.clientPhone.trim();
    const clientEmail = form.clientEmail.trim();
    const observations = form.observations.trim();

    if (!form.roomId || !clientName || !clientPhone || !form.date || !form.time) {
      toast.error(copy.reservation.required);
      return;
    }

    const attempt: ReservationAttemptSummary = {
      clientName,
      clientPhone,
      clientEmail: clientEmail || null,
      roomLabel: selectedRoom?.label || copy.reservation.unitPlaceholder,
      houseKey: selectedRoom?.houseKey ?? null,
      date: form.date,
      time: form.time,
      partySize: Number(form.partySize),
    };
    lastAttemptRef.current = attempt;

    if (selectedRoomIsSCS && !isSCSReservationDateAllowed(form.date)) {
      toast.error(copy.reservation.scsWeekdayClosed);
      dispatchReservationToChat({
        kind: "error",
        errorCode: "house_closed_day",
        reason: copy.reservation.scsWeekdayClosed,
      });
      return;
    }

    createReservation.mutate({
      roomId: form.roomId,
      clientName,
      clientPhone,
      clientEmail: clientEmail || undefined,
      date: form.date,
      time: form.time,
      partySize: Number(form.partySize),
      observations: observations || undefined,
    });
  };

  const update = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const today = new Date().toISOString().split("T")[0];
  const timeSlots = (site?.reservationSlots?.length ? site.reservationSlots : fallbackTimeSlots).map((slot) => ({
    value: slot.value,
    label: language === "en" ? formatTimeLabel(slot.value, language) : slot.label,
  }));
  const location = site?.houses?.filter((house) => Boolean(house.address)).map((house) => house.shortLabel).join(" · ") ||
    site?.location ||
    copy.reservation.locationFallback;
  const hours = language === "en" ? copy.reservation.hoursFallback : site?.hours.label || copy.reservation.hoursFallback;
  const whatsappUrl = site?.whatsapp.url || "https://api.whatsapp.com/send?phone=5511911111197";
  const whatsappDisplay = site?.whatsapp.display || copy.reservation.whatsappLabel;
  const instagramUrl = site?.instagram?.url || "https://www.instagram.com/holywaterjundiai/";
  const instagramDisplay = `@${site?.instagram?.username || "holywaterjundiai"}`;
  const facebookUrl = site?.facebook?.url || "https://www.facebook.com/cervejariaholywater";
  const facebookDisplay = site?.facebook?.display || site?.brandName || "Cervejaria Holy Water";
  const whatsappMessage = copy.reservation.whatsappMessage;

  return (
    <section id="reservation" ref={ref} className="relative overflow-hidden bg-[#0A2F02] py-20 sm:py-32">
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 80px),
            repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 80px)`,
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`mb-16 text-center transition-all duration-1000 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <p className="mb-4 text-[#B08548] text-sm font-medium uppercase tracking-[0.4em]">{copy.reservation.kicker}</p>
          <h2 className="mb-6 font-serif text-5xl font-bold text-white md:text-6xl">
            {copy.reservation.titleTop} <span className="italic text-[#B08548]">{copy.reservation.titleAccent}</span>
          </h2>
          <div className="hw-divider mx-auto mb-6 w-48" />
          <p className="mx-auto max-w-2xl text-lg text-white/60">{copy.reservation.intro}</p>
        </div>

        <div className="grid items-start gap-12 lg:grid-cols-5">
          <div
            className={`space-y-8 transition-all duration-1000 delay-200 ${
              visible ? "translate-x-0 opacity-100" : "md:-translate-x-12 translate-x-0 opacity-0"
            } lg:col-span-2`}
          >
            <div className="space-y-8">
              <div className="flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#B08548]/30 bg-[#B08548]/10">
                  <MapPin className="h-5 w-5 text-[#B08548]" />
                </div>
                <div>
                  <h3 className="mb-1 font-serif text-lg font-bold text-white">{copy.reservation.location}</h3>
                  <p
                    className="text-sm leading-relaxed text-white/60"
                    dangerouslySetInnerHTML={{
                      __html: formatMultilineText(location, copy.reservation.locationFallback),
                    }}
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#B08548]/30 bg-[#B08548]/10">
                  <Clock className="h-5 w-5 text-[#B08548]" />
                </div>
                <div>
                  <h3 className="mb-1 font-serif text-lg font-bold text-white">{copy.reservation.hours}</h3>
                  <p
                    className="text-sm leading-relaxed text-white/60"
                    dangerouslySetInnerHTML={{
                      __html: formatMultilineText(hours, copy.reservation.hoursFallback),
                    }}
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#B08548]/30 bg-[#B08548]/10">
                  <MessageCircleMore className="h-5 w-5 text-[#B08548]" />
                </div>
                <div>
                  <h3 className="mb-1 font-serif text-lg font-bold text-white">{copy.reservation.whatsapp}</h3>
                  <a
                    href={`${whatsappUrl}&text=${encodeURIComponent(whatsappMessage)}`}
                    className="text-sm text-[#B08548] transition-colors hover:text-[#c9a55a]"
                  >
                    {whatsappDisplay}
                  </a>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#B08548]/30 bg-[#B08548]/10">
                  <Facebook className="h-5 w-5 text-[#B08548]" />
                </div>
                <div>
                  <h3 className="mb-1 font-serif text-lg font-bold text-white">Facebook</h3>
                  <a
                    href={facebookUrl}
                    className="text-sm text-[#B08548] transition-colors hover:text-[#c9a55a]"
                  >
                    {facebookDisplay}
                  </a>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#B08548]/30 bg-[#B08548]/10">
                  <Instagram className="h-5 w-5 text-[#B08548]" />
                </div>
                <div>
                  <h3 className="mb-1 font-serif text-lg font-bold text-white">{copy.reservation.instagram}</h3>
                  <a
                    href={instagramUrl}
                    className="text-sm text-[#B08548] transition-colors hover:text-[#c9a55a]"
                  >
                    {instagramDisplay}
                  </a>
                </div>
              </div>
            </div>

            {houseLocations.length > 0 ? (
                <div className="space-y-4">
                <h4 className="font-serif text-base font-bold tracking-wider text-[#B08548]">
                  {language === "en" ? "House locations" : "Localizações das casas"}
                </h4>
                <div className="grid gap-4">
                  {houseLocations.map((house) => {
                    const houseCapacity =
                      typeof house.maxPartySize === "number"
                        ? house.maxPartySize
                        : house.key === "scs"
                          ? 80
                          : house.key === "jundiai"
                            ? 200
                            : null;
                    const mapPreviewUrl = getHouseMapPreviewUrl(house.key);
                    return (
                      <article key={house.key} className="overflow-hidden border border-[#B08548]/20 bg-white/5">
                        {mapPreviewUrl ? (
                            <a
                              href={house.googleMapsUrl || buildGoogleMapsLink(house.address) || "#"}
                              className="block h-48 w-full overflow-hidden bg-black/20"
                              aria-label={`Abrir mapa de ${house.shortLabel}`}
                            >
                            <img
                              src={mapPreviewUrl}
                              alt={`Prévia do mapa de ${house.shortLabel}`}
                              className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                              loading="lazy"
                            />
                          </a>
                        ) : null}
                        <div className="p-5">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="font-serif text-xl font-bold text-white">{house.shortLabel}</p>
                              <p className="mt-2 text-sm leading-relaxed text-white/60">{house.address}</p>
                              <p className="mt-2 text-xs tracking-wider uppercase text-white/35">{house.hoursLabel}</p>
                            </div>
                            {typeof houseCapacity === "number" ? (
                              <span className="shrink-0 rounded-full border border-[#B08548]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D8BA72]">
                                Max {houseCapacity}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <a
                              href={house.whatsappUrl || `https://api.whatsapp.com/send?phone=${house.whatsappDigits}`}
                              className="text-sm font-medium text-[#B08548] transition-colors hover:text-[#c9a55a]"
                            >
                              {house.phoneDisplay || formatPhoneDisplay(house.whatsappDigits)}
                            </a>
                            {(house.googleMapsUrl || buildGoogleMapsLink(house.address)) ? (
                              <a
                                href={house.googleMapsUrl || buildGoogleMapsLink(house.address) || "#"}
                                className="rounded-full border border-[#B08548]/30 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
                              >
                                {language === "en" ? "Open map" : "Ver mapa"}
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div
            className={`transition-all duration-1000 delay-400 ${
              visible ? "translate-x-0 opacity-100" : "md:translate-x-12 translate-x-0 opacity-0"
            } lg:col-span-3`}
          >
            {submitted ? (
              <div className="border border-[#B08548]/30 bg-[#B08548]/5 p-12 text-center">
                <CheckCircle className="mx-auto mb-6 h-16 w-16 text-[#B08548]" />
                <h3 className="mb-4 font-serif text-3xl font-bold text-white">{copy.reservation.confirmedTitle}</h3>
                <p className="mb-8 leading-relaxed text-white/60">{copy.reservation.confirmedDescription}</p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="border border-[#B08548] px-8 py-3 text-sm font-semibold uppercase tracking-widest text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
                >
                  {copy.reservation.newReservation}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="border border-[#B08548]/20 bg-white/5 p-8 md:p-10">
                <h3 className="mb-8 font-serif text-2xl font-bold text-white">{copy.reservation.detailsTitle}</h3>

                <div className="mb-6 grid gap-6 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                      {copy.reservation.fullName}
                    </label>
                    <input
                      type="text"
                      value={form.clientName}
                      onChange={(e) => update("clientName", e.target.value)}
                      className="w-full border border-[#B08548]/20 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 transition-colors focus:border-[#B08548] focus:outline-none"
                      placeholder={copy.reservation.placeholderName}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                      {copy.reservation.phone}
                    </label>
                    <input
                      type="tel"
                      value={form.clientPhone}
                      onChange={(e) => update("clientPhone", e.target.value)}
                      className="w-full border border-[#B08548]/20 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 transition-colors focus:border-[#B08548] focus:outline-none"
                      placeholder={copy.reservation.placeholderPhone}
                      required
                    />
                  </div>
                </div>

                <div className="mb-6">
                  <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                    {copy.reservation.email}
                  </label>
                  <input
                    type="email"
                    value={form.clientEmail}
                    onChange={(e) => update("clientEmail", e.target.value)}
                    className="w-full border border-[#B08548]/20 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 transition-colors focus:border-[#B08548] focus:outline-none"
                    placeholder={copy.reservation.placeholderEmail}
                  />
                </div>

                <div className="mb-6">
                  <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                    {copy.reservation.unit}
                  </label>
                  <select
                    value={form.roomId}
                    onChange={(e) => update("roomId", e.target.value)}
                    className="w-full border border-[#B08548]/20 bg-[#0A2F02] px-4 py-3 text-sm text-white transition-colors focus:border-[#B08548] focus:outline-none"
                    required
                  >
                    <option value="">{copy.reservation.unitPlaceholder}</option>
                    {reservationRooms.map((room) => (
                      <option key={room.roomId} value={room.roomId}>
                        {room.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-white/40">
                    {selectedRoom ? `Capacidade max. da unidade: ${selectedRoomLimit} pessoas.` : copy.reservation.unitHelper}
                  </p>
                  {selectedRoomIsSCS ? (
                    <p className={`mt-2 text-xs ${form.date && !isSCSReservationDateAllowed(form.date) ? "text-red-300" : "text-[#F4D7A1]/75"}`}>
                      {form.date && !isSCSReservationDateAllowed(form.date)
                        ? copy.reservation.scsWeekdayClosed
                        : copy.reservation.scsWeekdayHelper}
                    </p>
                  ) : null}
                </div>

                <div className="mb-6 grid gap-6 md:grid-cols-3">
                  <div>
                    <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                      {copy.reservation.date}
                    </label>
                    <input
                      type="date"
                      value={form.date}
                      min={today}
                      onChange={(e) => update("date", e.target.value)}
                      className="w-full border border-[#B08548]/20 bg-white/5 px-4 py-3 text-sm text-white transition-colors focus:border-[#B08548] focus:outline-none"
                      required
                    />
                    {selectedRoomIsSCS ? (
                      <p className={`mt-2 text-xs ${form.date && !isSCSReservationDateAllowed(form.date) ? "text-red-300" : "text-white/40"}`}>
                        {form.date && !isSCSReservationDateAllowed(form.date)
                          ? copy.reservation.scsWeekdayClosed
                          : copy.reservation.scsWeekdayHelper}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                      {copy.reservation.time}
                    </label>
                    <select
                      value={form.time}
                      onChange={(e) => update("time", e.target.value)}
                      className="w-full border border-[#B08548]/20 bg-[#0A2F02] px-4 py-3 text-sm text-white transition-colors focus:border-[#B08548] focus:outline-none"
                      required
                    >
                      <option value="">{copy.reservation.timePlaceholder}</option>
                      {timeSlots.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                      {copy.reservation.partySize}
                    </label>
                    <select
                      value={form.partySize}
                      onChange={(e) => update("partySize", Number(e.target.value))}
                      className="w-full border border-[#B08548]/20 bg-[#0A2F02] px-4 py-3 text-sm text-white transition-colors focus:border-[#B08548] focus:outline-none"
                    >
                      {partySizeOptions.map((n) => (
                        <option key={n} value={n}>
                          {n} {language === "en" ? (n === 1 ? "guest" : "guests") : n === 1 ? "pessoa" : "pessoas"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mb-8">
                  <label className="mb-2 block text-xs uppercase tracking-widest text-[#B08548]">
                    {copy.reservation.notes}
                  </label>
                  <textarea
                    value={form.observations}
                    onChange={(e) => update("observations", e.target.value)}
                    rows={3}
                    className="w-full resize-none border border-[#B08548]/20 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 transition-colors focus:border-[#B08548] focus:outline-none"
                    placeholder={copy.reservation.placeholderNotes}
                  />
                </div>

                <button
                  type="submit"
                  disabled={createReservation.isPending}
                  className="w-full bg-[#B08548] py-4 text-sm font-semibold uppercase tracking-widest text-[#0A2F02] transition-all duration-300 hover:bg-[#c9a55a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {createReservation.isPending ? (language === "en" ? "Sending..." : "Enviando...") : copy.reservation.submit}
                </button>

                <p className="mt-4 text-center text-xs text-white/30">
                  {language === "en"
                    ? "Your reservation will be confirmed via WhatsApp within 2 hours"
                    : "Sua reserva será confirmada via WhatsApp em até 2 horas"}
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
