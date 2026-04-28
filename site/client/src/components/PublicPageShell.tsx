import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import FooterSection from "@/components/FooterSection";
import ChatWidget from "@/components/ChatWidget";
import SiteSeo from "@/components/SiteSeo";
import { useLanguage } from "@/contexts/LanguageContext";

type PublicPageShellProps = {
  title: string;
  description: string;
  canonicalPath: string;
  image?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null;
  className?: string;
  children: ReactNode;
};

export default function PublicPageShell({
  title,
  description,
  canonicalPath,
  image,
  noindex = false,
  jsonLd = null,
  className,
  children,
}: PublicPageShellProps) {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "pt-BR";

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: "#080d07" }}>
      <SiteSeo
        title={title}
        description={description}
        canonicalPath={canonicalPath}
        lang={lang}
        image={image}
        noindex={noindex}
        jsonLd={jsonLd}
      />
      <Navbar />
      <main className={className}>{children}</main>
      <FooterSection />
      <ChatWidget />
    </div>
  );
}
