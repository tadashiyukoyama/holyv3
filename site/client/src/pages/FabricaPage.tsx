import PublicPageShell from "@/components/PublicPageShell";
import BrewerySection from "@/components/BrewerySection";
import BeersSection from "@/components/BeersSection";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

export default function FabricaPage() {
  return (
    <PublicPageShell
      title="Holy Water | Fábrica"
      description="Conheça a fábrica da Holy Water, o processo artesanal e as cervejas da casa."
      canonicalPath={PUBLIC_SITE_PATHS.fabrica}
    >
      <BrewerySection />
      <BeersSection />
    </PublicPageShell>
  );
}
