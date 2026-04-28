import React, { createContext, useContext, useEffect, useState } from "react";

export type PublicLanguage = "pt" | "en";

interface LanguageContextType {
  language: PublicLanguage;
  setLanguage: (language: PublicLanguage) => void;
  toggleLanguage: () => void;
}

const STORAGE_KEY = "holywater_public_language";

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

interface LanguageProviderProps {
  children: React.ReactNode;
  defaultLanguage?: PublicLanguage;
}

export function LanguageProvider({
  children,
  defaultLanguage = "pt",
}: LanguageProviderProps) {
  const [language, setLanguageState] = useState<PublicLanguage>(() => {
    if (typeof window === "undefined") return defaultLanguage;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === "en" || stored === "pt" ? stored : defaultLanguage;
  });

  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "pt-BR";
    window.localStorage.setItem(STORAGE_KEY, language);
  }, [language]);

  const setLanguage = (nextLanguage: PublicLanguage) => {
    setLanguageState(nextLanguage);
  };

  const toggleLanguage = () => {
    setLanguageState((prev) => (prev === "pt" ? "en" : "pt"));
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}

