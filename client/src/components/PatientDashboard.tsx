import { useState } from "react";
import { usePatientDashboard, useGenerateDashboard, usePatientRecords } from "@/hooks/use-patients";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, AlertCircle, TrendingUp, ClipboardList, Stethoscope, FileText } from "lucide-react";
import { EvidencePanel } from "@/components/EvidencePanel";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { Citation, DashboardResponse, RecordItem } from "@shared/schema";
import { format } from "date-fns";

interface PatientDashboardProps {
  patientId: string;
  onViewRecord?: (recordId: number) => void;
}

export function PatientDashboard({ patientId, onViewRecord }: PatientDashboardProps) {
  const { data: dashboard, isLoading: isDashboardLoading } = usePatientDashboard(patientId);
  const { mutate: generateDashboard, isPending: isGenerating } = useGenerateDashboard(patientId);
  const { data: records } = usePatientRecords(patientId);

  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [isEvidencePanelOpen, setIsEvidencePanelOpen] = useState(false);

  const citationSourceRecord = records?.find(r => r.sourceId === selectedCitation?.source_id);

  const handleCitationClick = (citation: Citation) => {
    setSelectedCitation(citation);
    setIsEvidencePanelOpen(true);
  };

  const handleViewFullRecord = (recordId: number) => {
    setIsEvidencePanelOpen(false);
    onViewRecord?.(recordId);
  };

  if (isDashboardLoading) {
    return <DashboardSkeleton />;
  }

  if (!dashboard && !isGenerating) {
    return <EmptyDashboardState onGenerate={() => generateDashboard()} />;
  }

  if (isGenerating) {
    return <GeneratingDashboardState />;
  }

  if (!dashboard) return null;

  const panelIcons: Record<string, typeof ClipboardList> = {
    "Presenting Issues": ClipboardList,
    "Documented Diagnosis": Stethoscope,
    "Documented Prognosis / Future Outlook / Plan": FileText,
  };

  const chartColors = [
    "hsl(215, 70%, 50%)",
    "hsl(150, 60%, 45%)",
    "hsl(35, 80%, 50%)",
    "hsl(280, 60%, 55%)",
    "hsl(0, 65%, 50%)",
    "hsl(180, 55%, 45%)",
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold text-foreground">Patient Dashboard</h2>
        <Button
          data-testid="button-refresh-dashboard"
          variant="outline"
          onClick={() => generateDashboard()}
          disabled={isGenerating}
        >
          {isGenerating ? "Refreshing..." : "Refresh Dashboard"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {dashboard.clinicalPanels.map((panel, idx) => {
          const Icon = panelIcons[panel.title] || ClipboardList;
          return (
            <Card key={idx} data-testid={`card-clinical-panel-${idx}`}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Icon className="w-4 h-4 text-primary" />
                  {panel.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!panel.available ? (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>Not available in the record.</span>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {panel.items.map((item, i) => (
                      <li key={i} className="text-sm leading-relaxed text-foreground/90">
                        <span>{item.text}</span>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {item.citations.map((cit, cIdx) => (
                            <button
                              key={cIdx}
                              data-testid={`citation-dashboard-${idx}-${i}-${cIdx}`}
                              onClick={() => handleCitationClick(cit)}
                              className="citation-chip"
                            >
                              {cit.source_id}
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {dashboard.metrics.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Trends from Records
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dashboard.metrics.map((metric, idx) => {
              const chartData = metric.dataPoints.map(dp => ({
                date: format(new Date(dp.date), "MMM d, yy"),
                rawDate: dp.date,
                value: dp.value,
                source_id: dp.source_id,
                chunk_id: dp.chunk_id,
                quote: dp.quote,
              }));

              const color = chartColors[idx % chartColors.length];

              return (
                <Card key={idx} data-testid={`card-metric-${idx}`}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold flex items-center justify-between flex-wrap gap-2">
                      <span>{metric.label}</span>
                      <Badge variant="outline" className="text-xs font-normal">
                        {metric.unit}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {chartData.length === 1 ? (
                      <div className="flex flex-col items-center py-4 gap-1">
                        <span className="text-3xl font-bold" style={{ color }}>{chartData[0].value}</span>
                        <span className="text-xs text-muted-foreground">{metric.unit} on {chartData[0].date}</span>
                        <button
                          onClick={() => handleCitationClick({ source_id: chartData[0].source_id, chunk_id: chartData[0].chunk_id, quote: chartData[0].quote })}
                          className="citation-chip mt-2"
                        >
                          {chartData[0].source_id}
                        </button>
                      </div>
                    ) : (
                      <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis
                              dataKey="date"
                              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                              tickLine={false}
                              axisLine={{ stroke: "hsl(var(--border))" }}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                              tickLine={false}
                              axisLine={{ stroke: "hsl(var(--border))" }}
                              width={45}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "hsl(var(--card))",
                                border: "1px solid hsl(var(--border))",
                                borderRadius: "6px",
                                fontSize: "12px",
                              }}
                              formatter={(value: number) => [`${value} ${metric.unit}`, metric.label]}
                            />
                            <Line
                              type="monotone"
                              dataKey="value"
                              stroke={color}
                              strokeWidth={2}
                              dot={{ fill: color, r: 4 }}
                              activeDot={{ r: 6, fill: color }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                    {chartData.length > 1 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {chartData.map((dp, dpIdx) => (
                          <button
                            key={dpIdx}
                            onClick={() => handleCitationClick({ source_id: dp.source_id, chunk_id: dp.chunk_id, quote: dp.quote })}
                            className="citation-chip"
                          >
                            {dp.source_id}
                          </button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {dashboard.metrics.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center">
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <TrendingUp className="w-6 h-6" />
              <p className="text-sm">No numeric metrics found in patient records.</p>
            </div>
          </CardContent>
        </Card>
      )}

      <EvidencePanel
        isOpen={isEvidencePanelOpen}
        onClose={() => setIsEvidencePanelOpen(false)}
        citation={selectedCitation}
        sourceRecord={citationSourceRecord}
        isLoadingRecord={false}
        onViewFullRecord={handleViewFullRecord}
      />
    </div>
  );
}

function EmptyDashboardState({ onGenerate }: { onGenerate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-border rounded-xl bg-muted/10">
      <div className="bg-primary/10 p-4 rounded-full mb-4">
        <Sparkles className="w-8 h-8 text-primary" />
      </div>
      <h3 className="text-xl font-semibold mb-2">No Dashboard Generated</h3>
      <p className="text-muted-foreground max-w-md mb-6">
        Generate a personalized dashboard to view clinical overview panels and metric trends extracted from this patient's records.
      </p>
      <Button data-testid="button-generate-dashboard" onClick={onGenerate} size="lg" className="shadow-lg shadow-primary/20">
        Generate Dashboard
      </Button>
    </div>
  );
}

function GeneratingDashboardState() {
  return (
    <div className="space-y-6 py-8">
      <div className="flex flex-col items-center justify-center mb-8">
        <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
        <h3 className="text-lg font-medium text-foreground">Building Patient Dashboard...</h3>
        <p className="text-sm text-muted-foreground">Extracting clinical data and metrics from records</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-40 w-full" />)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[1, 2].map(i => <Skeleton key={i} className="h-56 w-full" />)}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-40 w-full" />)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[1, 2].map(i => <Skeleton key={i} className="h-56 w-full" />)}
      </div>
    </div>
  );
}
