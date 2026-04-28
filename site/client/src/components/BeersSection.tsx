import MenuPdfGallery from "@/components/MenuPdfGallery";
import { breweryMenuPdfPages } from "@/data/menu-pdf";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

export default function BeersSection() {
  return (
    <MenuPdfGallery
      id="beers"
      tone="brewery"
      kicker="Carta da cervejaria"
      titleTop="Cervejaria"
      titleAccent="Holy Water"
      description="Catálogo da cervejaria em páginas originais do PDF, com imagens extraídas em alta resolução para manter o padrão visual da casa."
      pages={breweryMenuPdfPages}
      showPages={false}
      showDescription={false}
      showTapHint={false}
      showMetaBadges={false}
      actions={[
        { label: "Degustar", href: PUBLIC_SITE_PATHS.unidades },
        { label: "Ver Cardápio", href: PUBLIC_SITE_PATHS.cardapioJundiai },
      ]}
    />
  );
}
