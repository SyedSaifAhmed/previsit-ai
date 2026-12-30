import { useState } from "react";
import { usePatientDashboard, useGenerateDashboard, usePatientRecords } from "@/hooks/use-patients";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, AlertCircle, TrendingUp, ClipboardList, Stethoscope, FileText, ShieldAlert, ArrowUp, ArrowDown, Minus, Users, Activity } from "lucide-react";
import { EvidencePanel } from "@/components/EvidencePanel";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { Citation, DashboardResponse, RiskStatement, TrendSignal, DemographicComparison } from "@shared/schema";
import { format, parseISO } from "date-fns";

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

  const hasRiskStatements = dashboard.predictiveAnalytics?.riskStatements && dashboard.predictiveAnalytics.riskStatements.length > 0;
  const hasTrendSignals = dashboard.predictiveAnalytics?.trendSignals && dashboard.predictiveAnalytics.trendSignals.length > 0;
  const hasPredictiveAnalytics = hasRiskStatements || hasTrendSignals;
  const hasDemographicComparisons = dashboard.demographicComparisons?.comparisons && dashboard.demographicComparisons.comparisons.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Patient Dashboard</h2>
          {dashboard.isSample && (
            <p className="text-xs text-muted-foreground" data-testid="text-sample-dashboard">
              Sample output: pre-written from this demo patient's records, not generated live by AI.
            </p>
          )}
        </div>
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
                date: format(parseISO(dp.date), "MMM d, yy"),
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

      {hasPredictiveAnalytics && (
        <div className="space-y-4">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            Predictive Analytics
          </h3>

          {hasRiskStatements && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboard.predictiveAnalytics!.riskStatements.map((risk, idx) => (
                <RiskStatementCard
                  key={idx}
                  risk={risk}
                  index={idx}
                  onCitationClick={handleCitationClick}
                />
              ))}
            </div>
          )}

          {hasTrendSignals && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboard.predictiveAnalytics!.trendSignals.map((signal, idx) => (
                <TrendSignalCard
                  key={idx}
                  signal={signal}
                  index={idx}
                  onCitationClick={handleCitationClick}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {hasDemographicComparisons && (
        <div className="space-y-4">
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            Demographic Comparisons
          </h3>

          {dashboard.demographicComparisons!.summary && (
            <p data-testid="text-demographic-summary" className="text-sm text-muted-foreground">
              {dashboard.demographicComparisons!.summary}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dashboard.demographicComparisons!.comparisons.map((comp, idx) => (
              <DemographicComparisonCard
                key={idx}
                comparison={comp}
                index={idx}
                onCitationClick={handleCitationClick}
              />
            ))}
          </div>
        </div>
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

function RiskStatementCard({ risk, index, onCitationClick }: { risk: RiskStatement; index: number; onCitationClick: (c: Citation) => void }) {
  const riskColors: Record<string, string> = {
    low: "text-green-600 dark:text-green-400",
    moderate: "text-yellow-600 dark:text-yellow-400",
    high: "text-orange-600 dark:text-orange-400",
    critical: "text-red-600 dark:text-red-400",
  };

  const riskBadgeVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    low: "secondary",
    moderate: "outline",
    high: "default",
    critical: "destructive",
  };

  return (
    <Card data-testid={`card-risk-statement-${index}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between flex-wrap gap-2">
          <span className="flex items-center gap-2">
            <ShieldAlert className={`w-4 h-4 ${riskColors[risk.riskLevel] || "text-muted-foreground"}`} />
            {risk.condition}
          </span>
          <Badge variant={riskBadgeVariant[risk.riskLevel] || "outline"} className="text-xs capitalize">
            {risk.riskLevel} risk
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed text-foreground/90">{risk.statement}</p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {risk.citations.map((cit, cIdx) => (
            <button
              key={cIdx}
              data-testid={`citation-risk-${index}-${cIdx}`}
              onClick={() => onCitationClick(cit)}
              className="citation-chip"
            >
              {cit.source_id}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function TrendSignalCard({ signal, index, onCitationClick }: { signal: TrendSignal; index: number; onCitationClick: (c: Citation) => void }) {
  const directionConfig = {
    improving: { Icon: ArrowUp, color: "text-green-600 dark:text-green-400", label: "Improving" },
    stable: { Icon: Minus, color: "text-blue-600 dark:text-blue-400", label: "Stable" },
    declining: { Icon: ArrowDown, color: "text-red-600 dark:text-red-400", label: "Declining" },
  };

  const config = directionConfig[signal.direction] || directionConfig.stable;

  return (
    <Card data-testid={`card-trend-signal-${index}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between flex-wrap gap-2">
          <span>{signal.metricLabel}</span>
          <span className={`flex items-center gap-1 text-xs font-medium ${config.color}`}>
            <config.Icon className="w-3.5 h-3.5" />
            {config.label}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed text-foreground/90">{signal.summary}</p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {signal.citations.map((cit, cIdx) => (
            <button
              key={cIdx}
              data-testid={`citation-trend-${index}-${cIdx}`}
              onClick={() => onCitationClick(cit)}
              className="citation-chip"
            >
              {cit.source_id}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function DemographicComparisonCard({ comparison, index, onCitationClick }: { comparison: DemographicComparison; index: number; onCitationClick: (c: Citation) => void }) {
  const assessmentConfig: Record<string, { color: string; bgColor: string; label: string }> = {
    below_range: { color: "text-blue-600 dark:text-blue-400", bgColor: "bg-blue-500/10", label: "Below Range" },
    within_range: { color: "text-green-600 dark:text-green-400", bgColor: "bg-green-500/10", label: "Within Range" },
    above_range: { color: "text-red-600 dark:text-red-400", bgColor: "bg-red-500/10", label: "Above Range" },
    at_target: { color: "text-green-600 dark:text-green-400", bgColor: "bg-green-500/10", label: "At Target" },
    above_target: { color: "text-orange-600 dark:text-orange-400", bgColor: "bg-orange-500/10", label: "Above Target" },
    below_target: { color: "text-blue-600 dark:text-blue-400", bgColor: "bg-blue-500/10", label: "Below Target" },
  };

  const config = assessmentConfig[comparison.assessment] || assessmentConfig.within_range;

  return (
    <Card data-testid={`card-demographic-comparison-${index}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between flex-wrap gap-2">
          <span>{comparison.metricLabel}</span>
          <Badge variant="outline" className={`text-xs font-normal ${config.color}`}>
            {config.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-baseline gap-3 flex-wrap">
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">Patient</span>
            <span className="text-2xl font-bold text-foreground">{comparison.patientValue} <span className="text-sm font-normal text-muted-foreground">{comparison.unit}</span></span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">Reference Range</span>
            <span className="text-sm font-medium text-foreground/80">{comparison.referenceRange}</span>
          </div>
          {comparison.referenceMean !== null && (
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground">Population Avg</span>
              <span className="text-sm font-medium text-foreground/80">{comparison.referenceMean} {comparison.unit}</span>
            </div>
          )}
        </div>

        <div className={`rounded-md p-2.5 ${config.bgColor}`}>
          <p className="text-xs text-foreground/80">{comparison.demographicGroup}</p>
          <p className="text-sm leading-relaxed text-foreground/90 mt-1">{comparison.interpretation}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {comparison.citations.map((cit, cIdx) => (
            <button
              key={cIdx}
              data-testid={`citation-demographic-${index}-${cIdx}`}
              onClick={() => onCitationClick(cit)}
              className="citation-chip"
            >
              {cit.source_id}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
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
        Generate a personalized dashboard to view clinical overview panels, predictive analytics, and demographic comparisons extracted from this patient's records.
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
        <p className="text-sm text-muted-foreground">Extracting clinical data, predictive analytics, and demographic comparisons</p>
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
