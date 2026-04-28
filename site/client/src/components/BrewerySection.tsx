import { useEffect, useRef, useState } from "react";
import { Droplets, Thermometer, Clock, FlaskConical } from "lucide-react";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

const steps = [
  {
    icon: FlaskConical,
    step: "01",
    title: "Seleção de Ingredientes",
    desc: "Maltes importados da Europa, lúpulos selecionados de todo o mundo e leveduras exclusivas que definem o caráter único de cada cerveja.",
  },
  {
    icon: Droplets,
    step: "02",
    title: "Mosturação",
    desc: "Processo cuidadoso de extração dos açúcares dos maltes em temperatura controlada, criando o mosto que será a base de cada cerveja.",
  },
  {
    icon: Thermometer,
    step: "03",
    title: "Fermentação",
    desc: "Fermentação controlada em tanques especiais, onde as leveduras transformam os açúcares em álcool e desenvolvem os aromas únicos.",
  },
  {
    icon: Clock,
    step: "04",
    title: "Maturação",
    desc: "Período de descanso e refinamento onde a cerveja desenvolve sua complexidade, suavidade e o perfil sensorial característico da Holy Water.",
  },
];

export default function BrewerySection() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 1024px)").matches;
  });
  const ref = useRef<HTMLElement>(null);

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

  return (
    <section id="brewery" ref={ref} className="relative overflow-hidden bg-[#f5f0e8] py-20 sm:py-32">
      <div className="absolute left-0 right-0 top-0 h-2 bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />

      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 2px 2px, #0A2F02 1px, transparent 0)`,
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`mb-20 text-center transition-all duration-1000 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.4em] text-[#B08548]">Artesanal</p>
          <h2 className="mb-6 font-serif text-5xl font-bold text-[#0A2F02] md:text-6xl">
            Nossa <span className="italic text-[#B08548]">Fábrica</span>
          </h2>
          <div className="hw-divider mx-auto mb-6 w-48" />
          <p className="mx-auto max-w-3xl text-lg leading-relaxed text-[#0A2F02]/60">
            Cada gole da Holy Water carrega a dedicação de um processo artesanal único. Da seleção dos ingredientes ao
            produto final, cada etapa é conduzida com precisão e paixão para criar experiências sensoriais
            inesquecíveis.
          </p>
        </div>

        <div className="mb-20 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <div
              key={step.step}
              className={`relative group transition-all duration-700 ${
                visible ? "translate-y-0 opacity-100" : "translate-y-12 opacity-0"
              }`}
              style={{ transitionDelay: `${i * 150}ms` }}
            >
              {i < steps.length - 1 ? (
                <div className="absolute left-full top-8 z-10 hidden h-px w-full bg-gradient-to-r from-[#B08548]/40 to-transparent lg:block" />
              ) : null}

              <div className="border border-[#B08548]/20 bg-white p-8 transition-all duration-300 hover:-translate-y-1 hover:border-[#B08548] hover:shadow-xl group-hover:-translate-y-1">
                <div className="mb-6 flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center bg-[#0A2F02] transition-colors duration-300 group-hover:bg-[#B08548]">
                    <step.icon className="h-6 w-6 text-[#B08548] transition-colors duration-300 group-hover:text-[#0A2F02]" />
                  </div>
                  <span className="font-serif text-4xl font-bold text-[#B08548]/20 transition-colors group-hover:text-[#B08548]/40">
                    {step.step}
                  </span>
                </div>
                <h3 className="mb-3 font-serif text-xl font-bold text-[#0A2F02]">{step.title}</h3>
                <p className="text-sm leading-relaxed text-[#0A2F02]/60">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div
          className={`relative overflow-hidden bg-[#0A2F02] p-12 transition-all duration-1000 delay-500 md:p-16 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <div className="absolute right-0 top-0 h-64 w-64 -translate-y-1/2 translate-x-1/2 rounded-full bg-[#B08548]/5" />
          <div className="absolute bottom-0 left-0 h-48 w-48 translate-y-1/2 -translate-x-1/2 rounded-full bg-[#B08548]/5" />
          <div className="absolute left-0 right-0 top-0 h-px bg-gradient-to-r from-transparent via-[#B08548]/50 to-transparent" />

          <div className="relative grid items-center gap-12 md:grid-cols-2">
            <div>
              <p className="mb-4 text-sm font-medium uppercase tracking-[0.4em] text-[#B08548]">Exclusivo</p>
              <h3 className="mb-6 font-serif text-4xl font-bold text-white">
                Tour pela<br />
                <span className="italic text-[#B08548]">Fábrica</span>
              </h3>
              <p className="mb-8 leading-relaxed text-white/60">
                Venha conhecer de perto o processo de produção das nossas cervejas artesanais. Uma experiência
                imersiva onde você aprende sobre cada etapa e degusta as criações diretamente da fonte.
              </p>
              <a
                href={PUBLIC_SITE_PATHS.unidades}
                className="inline-flex border border-[#B08548] px-8 py-3 text-sm font-semibold uppercase tracking-widest text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
              >
                Agendar Tour
              </a>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { value: "12h", label: "Processo de produção" },
                { value: "100%", label: "Ingredientes selecionados" },
                { value: "20+", label: "Receitas exclusivas" },
                { value: "4", label: "Estilos principais" },
              ].map((stat) => (
                <div key={stat.label} className="border border-[#B08548]/20 p-6 text-center">
                  <div className="mb-2 font-serif text-3xl font-bold text-[#B08548]">{stat.value}</div>
                  <div className="text-xs uppercase tracking-wider text-white/50">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />
    </section>
  );
}

