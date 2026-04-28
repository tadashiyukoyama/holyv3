import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/logo-holy-water_33fb85c9.png";

export default function HeroSection() {
  const [loaded, setLoaded] = useState(false);
  const [particles, setParticles] = useState<{ x: number; y: number; size: number; opacity: number; speed: number }[]>([]);

  useEffect(() => {
    setLoaded(true);
    // Generate floating particles
    const p = Array.from({ length: 30 }, () => ({
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 3 + 1,
      opacity: Math.random() * 0.5 + 0.1,
      speed: Math.random() * 20 + 10,
    }));
    setParticles(p);
  }, []);

  const scrollToAbout = () => {
    document.getElementById("about")?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToReservation = () => {
    document.getElementById("reservation")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home"
      className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#0A2F02]"
    >
      {/* Animated Background */}
      <div className="absolute inset-0">
        {/* Radial gradient overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(176,133,72,0.15)_0%,_rgba(10,47,2,0.95)_70%)]" />

        {/* Geometric pattern */}
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: `repeating-linear-gradient(
              45deg,
              #B08548 0px,
              #B08548 1px,
              transparent 1px,
              transparent 60px
            ), repeating-linear-gradient(
              -45deg,
              #B08548 0px,
              #B08548 1px,
              transparent 1px,
              transparent 60px
            )`,
          }}
        />

        {/* Floating particles */}
        {particles.map((p, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-[#B08548]"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.opacity,
              animation: `float ${p.speed}s ease-in-out infinite`,
              animationDelay: `${i * 0.3}s`,
            }}
          />
        ))}

        {/* Gold accent lines */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08548]/50 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#B08548]/50 to-transparent" />
        <div className="absolute top-0 bottom-0 left-0 w-px bg-gradient-to-b from-transparent via-[#B08548]/30 to-transparent" />
        <div className="absolute top-0 bottom-0 right-0 w-px bg-gradient-to-b from-transparent via-[#B08548]/30 to-transparent" />
      </div>

      {/* Content */}
      <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
        {/* Logo */}
        <div
          className={`flex justify-center mb-10 transition-all duration-1000 ${
            loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <img
            src={LOGO_URL}
            alt="Holy Water Cervejaria"
            className="h-48 md:h-64 w-auto drop-shadow-2xl"
            style={{ filter: "drop-shadow(0 0 40px rgba(176,133,72,0.4))" }}
          />
        </div>

        {/* Tagline */}
        <div
          className={`transition-all duration-1000 delay-300 ${
            loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <p className="text-[#B08548] text-sm md:text-base tracking-[0.4em] uppercase font-light mb-4">
            Cervejaria Artesanal · Jundiaí
          </p>
          <div className="hw-divider w-48 mx-auto mb-8" />
        </div>

        {/* Headline */}
        <div
          className={`transition-all duration-1000 delay-500 ${
            loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl font-bold text-white leading-tight mb-4">
            Brindes que
          </h1>
          <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl font-bold leading-tight mb-8"
            style={{
              background: "linear-gradient(135deg, #e8c97a 0%, #B08548 40%, #c9a55a 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Celebram Momentos
          </h1>
        </div>

        {/* Description */}
        <div
          className={`transition-all duration-1000 delay-700 ${
            loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <p className="text-white/70 text-lg md:text-xl max-w-2xl mx-auto leading-relaxed mb-12 font-light">
            Um ref?gio onde tradi??o e inova??o se encontram para oferecer uma experi?ncia sensorial ?nica. Cervejas artesanais, gastronomia sofisticada e momentos inesquec?veis.
          </p>
        </div>

        {/* CTAs */}
        <div
          className={`flex flex-col sm:flex-row gap-4 justify-center transition-all duration-1000 delay-1000 ${
            loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <button
            onClick={scrollToReservation}
            className="group relative px-10 py-4 text-sm font-semibold tracking-widest uppercase overflow-hidden"
            style={{ background: "linear-gradient(135deg, #c9a55a 0%, #B08548 100%)" }}
          >
            <span className="relative z-10 text-[#0A2F02]">Reservar Mesa</span>
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
          </button>
          <button
            onClick={scrollToAbout}
            className="px-10 py-4 text-sm font-semibold tracking-widest uppercase border border-[#B08548]/60 text-white hover:border-[#B08548] hover:text-[#B08548] transition-all duration-300"
          >
            Conheça a Holy Water
          </button>
        </div>

        {/* Stats */}
        <div
          className={`mt-20 grid grid-cols-3 gap-8 max-w-lg mx-auto transition-all duration-1000 delay-[1200ms] ${
            loaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          {[
            { value: "2020", label: "Fundada" },
            { value: "20+", label: "Cervejas" },
            { value: "2", label: "Unidades" },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="font-serif text-3xl font-bold text-[#B08548]">{stat.value}</div>
              <div className="text-white/50 text-xs tracking-widest uppercase mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Scroll Indicator */}
      <button
        onClick={scrollToAbout}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-[#B08548]/60 hover:text-[#B08548] transition-colors animate-bounce"
      >
        <ChevronDown size={32} />
      </button>
    </section>
  );
}

