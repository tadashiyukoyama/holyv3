import PublicPageShell from "@/components/PublicPageShell";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { useLanguage } from "@/contexts/LanguageContext";
import { breweryBeerCollection } from "@/data/brewery-beer-menu";
import { normalizePublishedBreweryCollection } from "@/lib/publishedMenus";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

const LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Logo-Holy-Water_0c736651.png";

function StoreProductCard({
  title,
  description,
  image,
  abv,
  href,
}: {
  title: string;
  description: string;
  image: string;
  abv: string;
  href?: string;
}) {
  return (
    <article className="overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/35 hover:bg-white/10">
      <div className="relative aspect-[4/5] overflow-hidden">
        <img src={image} alt={title} className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.04]" />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.18) 42%, rgba(4,8,5,0.95) 100%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 p-5">
          <span className="inline-flex rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/75 backdrop-blur-sm">
            {abv}
          </span>
          <h3 className="mt-4 font-serif text-2xl font-bold text-white">{title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-white/65">{description}</p>
        </div>
      </div>

      <div className="border-t border-white/5 p-5">
        {href ? (
          <a
            href={href}
            className="inline-flex rounded-full border border-[#B08548]/35 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#071008]"
          >
            Abrir produto
          </a>
        ) : (
          <span className="text-xs uppercase tracking-[0.28em] text-white/35">Consulte no WhatsApp</span>
        )}
      </div>
    </article>
  );
}

export default function StorePage() {
  const { site, data: publicSnapshot } = usePublicSiteSnapshot();
  const { language } = useLanguage();
  const whatsappUrl = site?.whatsapp.url || "https://api.whatsapp.com/send?phone=5511911111197";
  const appUrl = publicSnapshot?.appUrl ?? publicSnapshot?.realtimeUrl ?? null;
  const brewery = normalizePublishedBreweryCollection(
    publicSnapshot?.siteContent?.published?.menus.brewery ?? breweryBeerCollection,
    appUrl
  );
  const title = language === "en" ? "Holy Water | Store" : "Holy Water | Loja";
  const description =
    language === "en"
      ? "Selected Holy Water beers and products available through the official store."
      : "Seleção de cervejas e produtos da Holy Water para a loja oficial.";

  return (
    <PublicPageShell title={title} description={description} canonicalPath={PUBLIC_SITE_PATHS.loja}>
      <section className="relative overflow-hidden py-28 sm:py-32">
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <img src={site?.logoUrl || LOGO_URL} alt="Holy Water" className="mx-auto mb-8 h-24 w-auto" />
            <p className="section-label mb-4">Loja oficial</p>
            <h1 className="font-serif text-5xl font-bold text-white sm:text-6xl">
              {language === "en" ? "Shop the" : "Compre a"} <span className="italic gold-text-gradient">Holy Water</span>
            </h1>
            <div className="hw-divider mx-auto mt-6 w-40" />
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/60 sm:text-lg">
              {language === "en"
                ? "Direct access to the brewery products and a quick path to WhatsApp if you need help choosing."
                : "Acesso direto aos produtos da cervejaria e um caminho rápido para o WhatsApp, se precisar de ajuda para escolher."}
            </p>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {brewery.items.map((item) => (
              <StoreProductCard
                key={item.title}
                title={item.title}
                description={item.description}
                image={item.image}
                abv={item.abv}
                href={item.productUrl || `${whatsappUrl}&text=${encodeURIComponent(`Olá! Tenho interesse em ${item.title}.`)}`}
              />
            ))}
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}
