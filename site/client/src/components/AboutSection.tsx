import { useEffect, useRef, useState } from "react";
import { Award, Heart, Leaf, Star } from "lucide-react";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/logo-holy-water_33fb85c9.png";

const values = [
  { icon: Award, title: "Excelência", desc: "Cada detalhe pensado para proporcionar a melhor experiência" },
  { icon: Heart, title: "Paix?o", desc: "Amor genuíno pela arte de produzir cervejas artesanais únicas" },
  { icon: Leaf, title: "Autenticidade", desc: "Ingredientes selecionados e processos artesanais tradicionais" },
  { icon: Star, title: "Inova?o", desc: "Tradi?o e modernidade em perfeita harmonia sensorial" },
];

export default function AboutSection() {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.2 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="about" ref={ref} className="relative py-32 bg-[#f5f0e8] overflow-hidden">
      {/* Decorative top edge */}
      <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />

      {/* Background pattern */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 2px 2px, #0A2F02 1px, transparent 0)`,
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-20 items-center">
          {/* Left: Content */}
          <div className={`transition-all duration-1000 ${visible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-12"}`}>
            <p className="text-[#B08548] text-sm tracking-[0.4em] uppercase font-medium mb-4">
              Nossa História
            </p>
            <div className="w-16 h-px bg-[#B08548] mb-8" />
            <h2 className="font-serif text-5xl md:text-6xl font-bold text-[#0A2F02] leading-tight mb-8">
              Um Refúgio<br />
              <span className="italic text-[#B08548]">Cervejeiro</span>
            </h2>
            <p className="text-[#0A2F02]/70 text-lg leading-relaxed mb-6">
              Na Holy Water, cada visita ? uma oportunidade de criar momentos inesquec?veis. Mais do que um local para degustar cervejas artesanais e pratos deliciosos, somos um ref?gio onde tradi??o e inova??o se encontram para oferecer uma experi?ncia ?nica.
            </p>
            <p className="text-[#0A2F02]/70 text-lg leading-relaxed mb-10">
              Nosso ambiente aut?ntico e moderno ? o cen?rio perfeito para voc? se desconectar da rotina, relaxar e viver intensamente. Todos os detalhes foram pensados para proporcionar uma imers?o cervejeira completa.
            </p>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <div className="font-serif text-4xl font-bold text-[#0A2F02]">2020</div>
                <div className="text-[#B08548] text-xs tracking-widest uppercase">Fundada</div>
              </div>
              <div className="w-px h-12 bg-[#B08548]/30" />
              <div className="text-center">
                <div className="font-serif text-4xl font-bold text-[#0A2F02]">2</div>
                <div className="text-[#B08548] text-xs tracking-widest uppercase">Unidades</div>
              </div>
              <div className="w-px h-12 bg-[#B08548]/30" />
              <div className="text-center">
                <div className="font-serif text-4xl font-bold text-[#0A2F02]">20+</div>
                <div className="text-[#B08548] text-xs tracking-widest uppercase">Cervejas</div>
              </div>
            </div>
          </div>

          {/* Right: Logo + Values */}
          <div className={`transition-all duration-1000 delay-300 ${visible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-12"}`}>
            {/* Logo Display */}
            <div className="relative mb-12 flex justify-center">
              <div className="relative">
                <div className="absolute inset-0 bg-[#0A2F02] rounded-full scale-[1.15] opacity-10" />
                <div className="relative bg-[#0A2F02] rounded-2xl p-10 shadow-2xl">
                  <img src={LOGO_URL} alt="Holy Water" className="h-48 w-auto" />
                </div>
                {/* Decorative rings */}
                <div className="absolute -inset-4 border border-[#B08548]/20 rounded-2xl" />
                <div className="absolute -inset-8 border border-[#B08548]/10 rounded-2xl" />
              </div>
            </div>

            {/* Values Grid */}
            <div className="grid grid-cols-2 gap-4">
              {values.map((v, i) => (
                <div
                  key={v.title}
                  className={`p-5 bg-white border border-[#B08548]/20 hover:border-[#B08548] transition-all duration-300 hover:shadow-lg group`}
                  style={{ transitionDelay: `${i * 100}ms` }}
                >
                  <v.icon className="w-6 h-6 text-[#B08548] mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-serif text-lg font-bold text-[#0A2F02] mb-1">{v.title}</h3>
                  <p className="text-[#0A2F02]/60 text-sm leading-relaxed">{v.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom edge */}
      <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />
    </section>
  );
}

