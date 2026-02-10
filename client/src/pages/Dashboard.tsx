import { usePatients } from "@/hooks/use-patients";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, ChevronRight, AlertCircle, User } from "lucide-react";
import { format, differenceInYears, parseISO } from "date-fns";

export default function Dashboard() {
  const { data: patients, isLoading, error } = usePatients();
  const [, navigate] = useLocation();

  if (error) {
    return (
      <div className="p-8 text-center bg-destructive/5 border border-destructive/20 rounded-xl">
        <AlertCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
        <h3 className="text-lg font-bold text-destructive">Failed to load schedule</h3>
        <p className="text-muted-foreground mt-2">Please try refreshing the page.</p>
      </div>
    );
  }

  const today = new Date();

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Today's Schedule</h1>
          <p className="text-muted-foreground mt-1 flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            {format(today, 'EEEE, MMMM do, yyyy')}
          </p>
        </div>
        
        <div className="flex gap-3">
          <Card className="px-4 py-2 shadow-sm border border-border/60">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Patients</span>
            <div data-testid="text-patient-count" className="text-2xl font-bold text-primary">{patients?.length || 0}</div>
          </Card>
          <Card className="px-4 py-2 shadow-sm border border-border/60">
             <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Prepped</span>
             <div data-testid="text-prepped-count" className="text-2xl font-bold text-green-600 dark:text-green-400">
               {patients?.filter(p => p.status === 'Ready').length || 0}
             </div>
          </Card>
        </div>
      </div>

      <Card className="border-border shadow-sm overflow-hidden">
        <CardHeader className="bg-muted/30 border-b border-border pb-4">
          <CardTitle className="text-lg font-medium">Upcoming Appointments</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6 w-[140px]">Time</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead className="hidden md:table-cell">Visit Reason</TableHead>
                <TableHead>Prep Status</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell className="pl-6"><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-5 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                  </TableRow>
                ))
              ) : (
                patients?.map((patient) => (
                  <TableRow 
                    key={patient.id} 
                    data-testid={`row-patient-${patient.patientId}`}
                    className="group hover:bg-muted/40 transition-colors cursor-pointer"
                    onClick={() => navigate(`/patient/${patient.patientId}`)}
                  >
                    <TableCell className="pl-6 font-medium font-mono text-muted-foreground">
                      {patient.appointmentTime}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground group-hover:text-primary transition-colors">
                          {patient.name}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="font-mono">{patient.patientId}</span>
                          {patient.dateOfBirth && !isNaN(parseISO(patient.dateOfBirth).getTime()) && (
                            <>
                              <span className="text-muted-foreground/50">|</span>
                              <span data-testid={`text-demographics-${patient.patientId}`}>{differenceInYears(new Date(), parseISO(patient.dateOfBirth))}{patient.sex ? patient.sex.charAt(0) : ''}</span>
                            </>
                          )}
                          {patient.ethnicity && (
                            <>
                              <span className="text-muted-foreground/50">|</span>
                              <span data-testid={`text-ethnicity-${patient.patientId}`}>{patient.ethnicity}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {patient.visitReason}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={patient.status} />
                    </TableCell>
                    <TableCell>
                       <Link href={`/patient/${patient.patientId}`} className="block">
                          <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                       </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          
          {!isLoading && patients?.length === 0 && (
             <div className="p-12 text-center text-muted-foreground">
               No appointments scheduled for today.
             </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    'Ready': "bg-green-100 text-green-700 border-green-200 hover:bg-green-100",
    'New updates': "bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100",
    'Not prepped': "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-100",
  };
  
  const label = status === 'New updates' ? 'Updates' : status;

  return (
    <Badge variant="outline" className={cn("font-medium", styles[status as keyof typeof styles] || styles['Not prepped'])}>
      {status === 'Ready' && <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />}
      {status}
    </Badge>
  );
}
