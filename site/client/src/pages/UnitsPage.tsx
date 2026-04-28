import PublicPageShell from "@/components/PublicPageShell";
import ReservationSection from "@/components/ReservationSection";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

export default function UnitsPage() {
  return (
    <PublicPageShell
      title="Holy Water | Unidades"
      description="Localização, horários e reservas das unidades da Holy Water."
      canonicalPath={PUBLIC_SITE_PATHS.unidades}
    >
      <ReservationSection />
    </PublicPageShell>
  );
}

