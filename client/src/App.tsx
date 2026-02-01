import { useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HelmetProvider } from "react-helmet-async";
import { initGA } from "./lib/analytics";
import { useAnalytics } from "./hooks/use-analytics";
import Home from "@/pages/home";
import Summary from "@/pages/summary";
import Collaborate from "@/pages/collaborate";
import Category from "@/pages/category";
import Section from "@/pages/section";
import Authors from "@/pages/authors";
import Author from "@/pages/author";
import Admin from "@/pages/admin";
import SharedReportingArticle from "@/pages/shared-reporting-article";
import NotFound from "@/pages/not-found";

function Router() {
  // Track page views when routes change - Google Analytics integration
  useAnalytics();
  
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/summary" component={Summary} />
      <Route path="/collaborate" component={Collaborate} />
      <Route path="/category/:category" component={Category} />
      <Route path="/section/:slug" component={Section} />
      <Route path="/authors/:sectionSlug" component={Authors} />
      <Route path="/authors" component={Authors} />
      <Route path="/author/:slug" component={Author} />
      <Route path="/admin" component={Admin} />
      <Route path="/shared-reporting/:timestamp" component={SharedReportingArticle} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // Initialize Google Analytics when app loads - Google Analytics integration
  useEffect(() => {
    if (!import.meta.env.VITE_GA_MEASUREMENT_ID) {
      console.warn('Missing required Google Analytics key: VITE_GA_MEASUREMENT_ID');
    } else {
      initGA();
    }
  }, []);

  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
