import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import type { Patient, RecordItem, SummaryResponse, DashboardResponse } from "@shared/schema";

// List all patients
export function usePatients() {
  return useQuery({
    queryKey: [api.patients.list.path],
    queryFn: async () => {
      const res = await fetch(api.patients.list.path);
      if (!res.ok) throw new Error("Failed to fetch patients");
      return api.patients.list.responses[200].parse(await res.json());
    },
  });
}

// Get single patient
export function usePatient(id: string) {
  return useQuery({
    queryKey: [api.patients.get.path, id],
    queryFn: async () => {
      // Handle the :id param substitution
      const url = buildUrl(api.patients.get.path, { id });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch patient");
      return api.patients.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

// Get patient records
export function usePatientRecords(id: string) {
  return useQuery({
    queryKey: [api.patients.records.path, id],
    queryFn: async () => {
      const url = buildUrl(api.patients.records.path, { id });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch records");
      return api.patients.records.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

// Generate Summary
export function useGenerateSummary(patientId: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async () => {
      const url = buildUrl(api.patients.generateSummary.path, { id: patientId });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to generate summary");
      }
      
      return api.patients.generateSummary.responses[200].parse(await res.json());
    },
    onSuccess: (data) => {
      // Invalidate patient query to refresh the summary field
      queryClient.invalidateQueries({ queryKey: [api.patients.get.path, patientId] });
      queryClient.invalidateQueries({ queryKey: [api.patients.list.path] });
      toast({
        title: data.isSample ? "Sample Summary Loaded" : "Summary Generated",
        description: data.isSample
          ? "Showing a pre-written example for this demo patient."
          : "The patient record has been analyzed successfully.",
      });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: error.message,
      });
    },
  });
}

// Get cached dashboard
export function usePatientDashboard(patientId: string) {
  return useQuery<DashboardResponse | null>({
    queryKey: [api.dashboard.get.path, patientId],
    queryFn: async () => {
      const url = buildUrl(api.dashboard.get.path, { id: patientId });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch dashboard");
      return await res.json();
    },
    enabled: !!patientId,
  });
}

// Generate dashboard
export function useGenerateDashboard(patientId: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async () => {
      const url = buildUrl(api.dashboard.generate.path, { id: patientId });
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to generate dashboard");
      }
      return await res.json() as DashboardResponse;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.dashboard.get.path, patientId] });
      queryClient.invalidateQueries({ queryKey: [api.patients.get.path, patientId] });
      toast({
        title: data.isSample ? "Sample Dashboard Loaded" : "Dashboard Generated",
        description: data.isSample
          ? "Showing a pre-written example for this demo patient."
          : "Patient dashboard has been created from records.",
      });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: "Dashboard Generation Failed",
        description: error.message,
      });
    },
  });
}

// Get specific record (by source ID mainly, but API uses DB id in path usually - schema says records.id is PK)
// If we look at api.records.get, it likely takes the PK.
// However, the citation uses source_id. We need to be careful mapping. 
// Assuming the backend handles looking up by the ID passed.
export function useRecord(id: string | number) {
  return useQuery({
    queryKey: [api.records.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.records.get.path, { id });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch record");
      return api.records.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}
