import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import CardapioTestePage from "./pages/CardapioTestePage";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import FabricaPage from "./pages/FabricaPage";
import EventsPage from "./pages/EventsPage";
import UnitsPage from "./pages/UnitsPage";
import StorePage from "./pages/StorePage";
import HwJundiaiPage from "./pages/HwJundiaiPage";
import {
  CardapioHwPage,
  CardapioHwPublishedPage,
  CardapioJundiaiMobilePreviewPage,
  CardapioJundiaiPage,
  CardapioScsPage,
  DrinksPage,
} from "./pages/MenuPage";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={`${PUBLIC_SITE_PATHS.restaurant}/*?`} component={Home} />
      <Route
        path={`${PUBLIC_SITE_PATHS.cardapioHw}/*?`}
        component={CardapioHwPublishedPage}
      />
      <Route
        path={`${PUBLIC_SITE_PATHS.cardapioJundiai}/*?`}
        component={CardapioJundiaiPage}
      />
      <Route path="/cardapio-hw-qr" component={CardapioHwPage} />
      <Route
        path={PUBLIC_SITE_PATHS.cardapioTeste}
        component={CardapioTestePage}
      />
      <Route
        path="/cardapio-jundiai-mobile-preview"
        component={CardapioJundiaiMobilePreviewPage}
      />
      <Route path={`${PUBLIC_SITE_PATHS.drinks}/*?`} component={DrinksPage} />
      <Route
        path={`${PUBLIC_SITE_PATHS.cardapioScs}/*?`}
        component={CardapioScsPage}
      />
      <Route path={`${PUBLIC_SITE_PATHS.fabrica}/*?`} component={FabricaPage} />
      <Route path={`${PUBLIC_SITE_PATHS.eventos}/*?`} component={EventsPage} />
      <Route path={`${PUBLIC_SITE_PATHS.unidades}/*?`} component={UnitsPage} />
      <Route path={`${PUBLIC_SITE_PATHS.loja}/*?`} component={StorePage} />
      <Route path={`${PUBLIC_SITE_PATHS.links}/*?`} component={HwJundiaiPage} />
      <Route
        path={`${PUBLIC_SITE_PATHS.hwJundiai}/*?`}
        component={HwJundiaiPage}
      />
      <Route path={"/admin"} component={Admin} />
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <LanguageProvider defaultLanguage="pt">
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
