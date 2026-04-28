import PublicPageShell from "@/components/PublicPageShell";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { useLanguage } from "@/contexts/LanguageContext";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

const LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/logo-holy-water_33fb85c9.png";
const BIO_SHARE_URL =
  "https://holywaterbeer.com/hw-jundiai/?utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=PAZXh0bgNhZW0CMTEAc3J0YwZhcHBfaWQMMjU2MjgxMDQwNTU4AAGnNLp9MXODz1Bq6kyzMTfJvCtPqzbq-DkxEVzKIUmxo5VYbkfkbkruvLlhjIQ_aem_jK_5tY4CDw7PADLzrnh_gg";

function QuickLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <a
      href={href}
      className="group block rounded-[28px] border border-[#B08548]/15 bg-white/5 p-5 transition-all duration-300 hover:border-[#B08548]/40 hover:bg-white/10"
    >
      <div className="text-[10px] font-semibold uppercase tracking-[0.34em] text-[#D8BA72]">Jundiaí</div>
      <h3 className="mt-3 font-serif text-2xl font-bold text-white transition-colors group-hover:text-[#B08548]">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-white/60">{desc}</p>
    </a>
  );
}

export default function HwJundiaiPage() {
  const { site } = usePublicSiteSnapshot();
  const { language } = useLanguage();

  const openSiteChat = () => {
    document.querySelector<HTMLButtonElement>("button.fixed.bottom-6.right-6")?.click();
  };

  const instagramUrl = site?.instagram?.url || "https://www.instagram.com/holywaterjundiai/";

  return (
    <PublicPageShell
      title="Holy Water Jundiaí"
      description="Link da bio da Holy Water Jundiaí com acesso rápido ao cardápio, eventos, reservas e contato."
      canonicalPath={PUBLIC_SITE_PATHS.hwJundiai}
    >
      <section className="relative overflow-hidden py-16 sm:py-32">
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px)",
          }}
        />

        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[32px] border border-[#B08548]/15 bg-[#061005]/90 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:rounded-[36px] sm:p-12">
            <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
              <div>
                <img src={site?.logoUrl || LOGO_URL} alt="Holy Water" className="mb-6 h-16 w-auto sm:mb-8 sm:h-24" />
                <p className="section-label mb-3 sm:mb-4">Link da bio</p>
                <h1 className="font-serif text-3xl font-bold leading-tight text-white sm:text-6xl">
                  Holy Water <span className="italic gold-text-gradient">Jundiaí</span>
                </h1>
                <div className="hw-divider mt-4 w-32 sm:mt-6 sm:w-40" />
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:mt-6 sm:text-lg">
                  {language === "en"
                    ? "Fast access to the main actions from our Instagram bio."
                    : "Acesso rápido às principais ações do nosso Instagram."}
                </p>

                <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
                  <button type="button" onClick={openSiteChat} className="inline-flex btn-gold">
                    WhatsApp
                  </button>
                  <a href={instagramUrl} className="inline-flex btn-outline-gold">
                    Instagram
                  </a>
                  <a href={BIO_SHARE_URL} className="inline-flex btn-outline-gold">
                    Link da bio
                  </a>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <QuickLink
                  href={PUBLIC_SITE_PATHS.cardapioJundiai}
                  title={language === "en" ? "View menu" : "Ver cardápio"}
                  desc={language === "en" ? "Open the official menu for Jundiaí." : "Abra o cardápio oficial da unidade."}
                />
                <QuickLink
                  href={PUBLIC_SITE_PATHS.eventos}
                  title={language === "en" ? "Events" : "Eventos"}
                  desc={language === "en" ? "Check the live events registered in the app." : "Veja os eventos publicados no app."}
                />
                <QuickLink
                  href={PUBLIC_SITE_PATHS.unidades}
                  title={language === "en" ? "Reserve" : "Reservar"}
                  desc={language === "en" ? "Choose the ideal unit and reserve a table." : "Escolha a unidade ideal e faça sua reserva."}
                />
                <QuickLink
                  href={PUBLIC_SITE_PATHS.loja}
                  title={language === "en" ? "Store" : "Loja"}
                  desc={language === "en" ? "Check selected products from the brewery." : "Veja produtos selecionados da cervejaria."}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}

