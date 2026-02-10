import { usePatients } from "@/hooks/use-patients";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LayoutDashboard, ChevronRight, Clock, User } from "lucide-react";
import { differenceInYears, parseISO } from "date-fns";

export default function PatientDashboardPage() {
  const { data: patients, isLoading } = usePatients();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Patient Dashboards</h1>
        <p className="text-sm text-muted-foreground mt-1">
          View personalized clinical dashboards generated from patient records.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {patients?.map((patient) => (
            <Link key={patient.id} href={`/patient/${patient.patientId}?tab=dashboard`}>
              <Card className="hover-elevate cursor-pointer h-full" data-testid={`card-dashboard-patient-${patient.patientId}`}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between gap-2 text-base">
                    <div className="flex items-center gap-2">
                      <LayoutDashboard className="w-4 h-4 text-primary" />
                      <span>{patient.name}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center flex-wrap gap-2 text-sm text-muted-foreground">
                    <Badge variant="secondary" className="font-mono text-xs">{patient.patientId}</Badge>
                    {patient.dateOfBirth && !isNaN(parseISO(patient.dateOfBirth).getTime()) && (
                      <span className="text-xs" data-testid={`text-age-${patient.patientId}`}>{differenceInYears(new Date(), parseISO(patient.dateOfBirth))} yrs</span>
                    )}
                    {patient.sex && (
                      <span className="text-xs" data-testid={`text-sex-${patient.patientId}`}>{patient.sex}</span>
                    )}
                    {patient.ethnicity && (
                      <span className="text-xs" data-testid={`text-ethnicity-${patient.patientId}`}>{patient.ethnicity}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{patient.appointmentTime}</span>
                    <span className="mx-1 text-border">|</span>
                    <span className="truncate">{patient.visitReason}</span>
                  </div>
                  <div>
                    {patient.dashboard ? (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Dashboard Ready
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">
                        Not Generated
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
