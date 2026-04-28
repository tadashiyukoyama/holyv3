import PublicPageShell from "@/components/PublicPageShell";
import EventsSection from "@/components/EventsSection";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

export default function EventsPage() {
  return (
    <PublicPageShell
      title="Holy Water | Eventos"
      description="Agenda de eventos da Holy Water com publicação automática do painel do restaurante."
      canonicalPath={PUBLIC_SITE_PATHS.eventos}
    >
      <EventsSection />
    </PublicPageShell>
  );
}

