import { useState } from "react";
import { useRoute } from "wouter";
import { usePatient, usePatientRecords, useGenerateSummary } from "@/hooks/use-patients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Sparkles, FileText, AlertTriangle, Clock, LayoutDashboard, User } from "lucide-react";
import { Link } from "wouter";
import { EvidencePanel } from "@/components/EvidencePanel";
import { PatientDashboard } from "@/components/PatientDashboard";
import { format, differenceInYears, parseISO } from "date-fns";
import type { Citation, RecordItem } from "@shared/schema";

export default function PatientView() {
  const [, params] = useRoute("/patient/:id");
  const patientId = params?.id;
  
  const { data: patient, isLoading: isPatientLoading } = usePatient(patientId!);
  const { data: records, isLoading: isRecordsLoading } = usePatientRecords(patientId!);
  const { mutate: generateSummary, isPending: isGenerating } = useGenerateSummary(patientId!);

  const initialTab = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") || "summary";
  const [activeTab, setActiveTab] = useState(initialTab);
  
  // Evidence Panel State
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [isEvidencePanelOpen, setIsEvidencePanelOpen] = useState(false);
  
  // Fetch the record for the selected citation
  // In a real app, we might optimize this to check if we already have it in `records` array, 
  // but let's use the hook for completeness if we needed full text not in list view.
  // Actually, let's just find it in `records` first to avoid extra request if possible.
  const citationSourceRecord = records?.find(r => r.sourceId === selectedCitation?.source_id);

  const handleCitationClick = (citation: Citation) => {
    setSelectedCitation(citation);
    setIsEvidencePanelOpen(true);
  };

  const handleViewFullRecord = (recordId: number) => {
    // Switch to records tab and ideally scroll to record (omitted scrolling for brevity)
    setActiveTab("records");
    setIsEvidencePanelOpen(false);
  };

  if (isPatientLoading) return <PatientSkeleton />;
  if (!patient) return <div className="p-8 text-center">Patient not found</div>;

  const hasSummary = !!patient.summary;

  return (
    <div className="relative h-full flex flex-col space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border/50 pb-6">
        <div className="flex items-start gap-4">
          <Link href="/">
             <Button variant="outline" size="icon" className="mt-1">
               <ArrowLeft className="w-4 h-4" />
             </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">{patient.name}</h1>
              <Badge variant="secondary" className="font-mono text-xs">{patient.patientId}</Badge>
              <StatusBadge status={patient.status} />
            </div>
            {(patient.dateOfBirth || patient.sex || patient.ethnicity) && (
              <div className="flex items-center flex-wrap gap-2 mt-1.5 text-sm text-muted-foreground" data-testid="text-patient-demographics">
                {patient.dateOfBirth && !isNaN(parseISO(patient.dateOfBirth).getTime()) && (
                  <span className="flex items-center gap-1" data-testid="text-patient-age">
                    <User className="w-3.5 h-3.5" />
                    {differenceInYears(new Date(), parseISO(patient.dateOfBirth))} yrs
                  </span>
                )}
                {patient.sex && (
                  <>
                    <span className="w-px h-3.5 bg-border" />
                    <span data-testid="text-patient-sex">{patient.sex}</span>
                  </>
                )}
                {patient.ethnicity && (
                  <>
                    <span className="w-px h-3.5 bg-border" />
                    <span data-testid="text-patient-ethnicity">{patient.ethnicity}</span>
                  </>
                )}
                {patient.dateOfBirth && !isNaN(parseISO(patient.dateOfBirth).getTime()) && (
                  <>
                    <span className="w-px h-3.5 bg-border" />
                    <span className="font-mono text-xs" data-testid="text-patient-dob">DOB: {format(parseISO(patient.dateOfBirth), 'MMM d, yyyy')}</span>
                  </>
                )}
              </div>
            )}
            <div className="flex items-center gap-4 mt-1.5 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {patient.appointmentTime}
              </span>
              <span className="w-px h-4 bg-border" />
              <span className="flex items-center gap-1.5 text-foreground font-medium">
                Reason: {patient.visitReason}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2">
           {!hasSummary && (
             <Button 
               data-testid="button-generate-summary"
               onClick={() => generateSummary()} 
               disabled={isGenerating}
               className="bg-primary shadow-lg shadow-primary/20"
             >
               {isGenerating ? (
                 <>
                   <Sparkles className="w-4 h-4 mr-2 animate-spin" />
                   Analyzing Records...
                 </>
               ) : (
                 <>
                   <Sparkles className="w-4 h-4 mr-2" />
                   Generate Prep Summary
                 </>
               )}
             </Button>
           )}
           {hasSummary && (
             <Button data-testid="button-refresh-summary" variant="outline" onClick={() => generateSummary()} disabled={isGenerating}>
                {isGenerating ? "Refreshing..." : "Refresh Summary"}
             </Button>
           )}
        </div>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
        <TabsList className="grid w-full md:w-[500px] grid-cols-3 mb-6">
          <TabsTrigger value="summary" data-testid="tab-summary">AI Summary</TabsTrigger>
          <TabsTrigger value="dashboard" data-testid="tab-dashboard">
            <LayoutDashboard className="w-4 h-4 mr-1.5" />
            Dashboard
          </TabsTrigger>
          <TabsTrigger value="records" data-testid="tab-records">Medical Records ({records?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
          {!hasSummary && !isGenerating ? (
             <EmptySummaryState onGenerate={() => generateSummary()} />
          ) : isGenerating ? (
             <GeneratingState />
          ) : (
             <div className="grid grid-cols-1 gap-6">
               {patient.summary?.isSample && (
                 <p className="text-xs text-muted-foreground" data-testid="text-sample-summary">
                   Sample output: pre-written from this demo patient's records, not generated live by AI.
                 </p>
               )}
               {/* Warnings Section */}
               {patient.summary?.warnings && patient.summary.warnings.length > 0 && (
                 <Card className="border-amber-200 bg-amber-50">
                   <CardHeader className="pb-2">
                     <CardTitle className="text-amber-800 flex items-center gap-2 text-base">
                       <AlertTriangle className="w-5 h-5" />
                       Clinical Alerts
                     </CardTitle>
                   </CardHeader>
                   <CardContent>
                     <ul className="list-disc pl-5 space-y-1 text-sm text-amber-900">
                       {patient.summary.warnings.map((w, i) => <li key={i}>{w}</li>)}
                     </ul>
                   </CardContent>
                 </Card>
               )}

               {/* Summary Sections */}
               {patient.summary?.sections.map((section, idx) => (
                 <Card key={idx} className="shadow-sm border-border/60 hover:border-primary/20 transition-colors">
                   <CardHeader className="pb-3 bg-muted/20 border-b border-border/40">
                     <CardTitle className="text-lg text-primary">{section.title}</CardTitle>
                   </CardHeader>
                   <CardContent className="pt-4 space-y-4">
                     {section.items.map((item, i) => (
                       <div key={i} className="flex flex-col gap-2">
                         <div className="flex items-start justify-between gap-4">
                            <p className="text-sm leading-relaxed text-foreground/90">{item.claim}</p>
                         </div>
                         <div className="flex flex-wrap gap-2">
                           {item.citations.map((cit, cIdx) => (
                             <button
                               key={cIdx}
                               onClick={() => handleCitationClick(cit)}
                               className="citation-chip"
                             >
                               {cit.source_id}
                             </button>
                           ))}
                         </div>
                       </div>
                     ))}
                   </CardContent>
                 </Card>
               ))}
             </div>
          )}
        </TabsContent>

        <TabsContent value="dashboard" className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <PatientDashboard
            patientId={patientId!}
            onViewRecord={(recordId) => {
              setActiveTab("records");
            }}
          />
        </TabsContent>

        <TabsContent value="records" className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <Card>
            <CardHeader>
              <CardTitle>All Records</CardTitle>
              <CardDescription>
                Chronological history of patient documentation.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isRecordsLoading ? (
                 <div className="space-y-4">
                   {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
                 </div>
              ) : (
                <div className="space-y-4">
                   {records?.map((record) => (
                     <div 
                       key={record.id} 
                       className="p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors group cursor-pointer"
                     >
                       <div className="flex justify-between items-start mb-2">
                         <div className="flex items-center gap-2">
                           <Badge variant="outline">{record.category}</Badge>
                           <span className="text-sm text-muted-foreground font-mono">{record.sourceId}</span>
                         </div>
                         <span className="text-sm font-medium text-muted-foreground">
                           {format(parseISO(record.date), "MMM d, yyyy")}
                         </span>
                       </div>
                       <h4 className="font-semibold text-foreground mb-1 group-hover:text-primary transition-colors">
                         {record.title}
                       </h4>
                       <p className="text-sm text-muted-foreground line-clamp-2">
                         {record.fullText}
                       </p>
                     </div>
                   ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <EvidencePanel
        isOpen={isEvidencePanelOpen}
        onClose={() => setIsEvidencePanelOpen(false)}
        citation={selectedCitation}
        sourceRecord={citationSourceRecord}
        isLoadingRecord={isRecordsLoading}
        onViewFullRecord={handleViewFullRecord}
      />
    </div>
  );
}

// Sub-components for cleaner file

function PatientSkeleton() {
  return (
    <div className="space-y-8 p-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="grid gap-6">
        <Skeleton className="h-[200px] w-full" />
        <Skeleton className="h-[200px] w-full" />
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    'Ready': "bg-green-100 text-green-700",
    'New updates': "bg-amber-100 text-amber-700",
    'Not prepped': "bg-slate-100 text-slate-600",
  };
  return (
    <Badge variant="secondary" className={styles[status as keyof typeof styles] || ""}>
      {status}
    </Badge>
  );
}

function EmptySummaryState({ onGenerate }: { onGenerate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-border rounded-xl bg-muted/10">
      <div className="bg-primary/10 p-4 rounded-full mb-4">
        <Sparkles className="w-8 h-8 text-primary" />
      </div>
      <h3 className="text-xl font-semibold mb-2">No Summary Generated</h3>
      <p className="text-muted-foreground max-w-md mb-6">
        Generate a pre-visit summary to analyze recent records, identify key trends, and verify clinical citations.
      </p>
      <Button onClick={onGenerate} size="lg" className="shadow-lg shadow-primary/20">
        Generate Summary
      </Button>
    </div>
  );
}

function GeneratingState() {
  return (
    <div className="space-y-6 py-8">
      <div className="flex flex-col items-center justify-center mb-8">
        <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <h3 className="text-lg font-medium text-foreground">Analyzing Clinical Records...</h3>
        <p className="text-sm text-muted-foreground">Extracting key findings and citations</p>
      </div>
      
      <div className="space-y-4 max-w-2xl mx-auto opacity-50">
        <Skeleton className="h-8 w-1/3 mb-4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-8 w-1/4 mt-8 mb-4" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
