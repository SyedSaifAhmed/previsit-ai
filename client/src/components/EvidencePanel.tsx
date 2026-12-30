import { X, ExternalLink, Quote, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import type { Citation, RecordItem } from "@shared/schema";
import { format, parseISO } from "date-fns";

interface EvidencePanelProps {
  isOpen: boolean;
  onClose: () => void;
  citation: Citation | null;
  sourceRecord?: RecordItem; // We pass the full record if available
  isLoadingRecord: boolean;
  onViewFullRecord: (recordId: number) => void; // Uses numeric ID for navigation
}

export function EvidencePanel({ 
  isOpen, 
  onClose, 
  citation, 
  sourceRecord,
  isLoadingRecord,
  onViewFullRecord 
}: EvidencePanelProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop for mobile */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
          
          {/* Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full sm:w-[480px] bg-background border-l border-border shadow-2xl z-50 flex flex-col"
          >
            <div className="p-4 border-b border-border flex items-center justify-between bg-muted/30">
              <div className="flex items-center gap-2">
                <div className="bg-primary/10 p-1.5 rounded-md">
                  <Quote className="w-4 h-4 text-primary" />
                </div>
                <h3 className="font-semibold">Source Evidence</h3>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-hidden relative flex flex-col">
              {isLoadingRecord ? (
                <div className="p-8 flex flex-col items-center justify-center h-full text-muted-foreground animate-pulse">
                  <div className="w-12 h-12 rounded-full bg-muted mb-4" />
                  <p>Retrieving source document...</p>
                </div>
              ) : sourceRecord ? (
                <>
                  <div className="p-6 border-b border-border bg-card/50">
                     <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                          {sourceRecord.category}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {format(parseISO(sourceRecord.date), 'MMM d, yyyy')}
                        </span>
                     </div>
                     <h4 className="font-bold text-lg text-foreground mb-1">{sourceRecord.title}</h4>
                     <p className="text-xs text-muted-foreground font-mono">ID: {sourceRecord.sourceId}</p>
                  </div>

                  <ScrollArea className="flex-1 p-6">
                    <div className="prose prose-sm max-w-none prose-slate">
                      {/* We show the quoted part prominently */}
                      <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6 rounded-r-md">
                        <p className="text-sm font-medium text-slate-800 italic">
                          "{citation?.quote}"
                        </p>
                        <p className="text-xs text-slate-500 mt-2 font-semibold uppercase tracking-wider">
                          Quoted Segment
                        </p>
                      </div>

                      <div className="text-muted-foreground text-xs uppercase font-bold tracking-widest mb-2">
                        Document Context
                      </div>
                      <div className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                        {sourceRecord.fullText}
                      </div>
                    </div>
                  </ScrollArea>

                  <div className="p-4 border-t border-border bg-muted/10">
                    <Button 
                      className="w-full gap-2" 
                      onClick={() => onViewFullRecord(sourceRecord.id)}
                    >
                      <FileText className="w-4 h-4" />
                      Open Full Record
                      <ExternalLink className="w-3 h-3 ml-auto opacity-50" />
                    </Button>
                  </div>
                </>
              ) : citation?.source_id === "REF-GUIDELINES" ? (
                <div className="p-6">
                  <h4 className="font-bold text-lg text-foreground mb-4">Clinical Reference Guidelines</h4>
                  <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-md">
                    <p className="text-sm font-medium text-slate-800 italic">"{citation.quote}"</p>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-muted-foreground">
                  Record not found.
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
