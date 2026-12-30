import { Router as BaseRouter, Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import PatientView from "@/pages/PatientView";
import PatientDashboardPage from "@/pages/PatientDashboardPage";
import { Layout } from "@/components/Layout";

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/patients" component={Dashboard} />
        <Route path="/patient-dashboards" component={PatientDashboardPage} />
        <Route path="/patient/:id" component={PatientView} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        {/* The demo is served from a subfolder on GitHub Pages */}
        <BaseRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </BaseRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
