"use client";

import * as React from "react";
import { Kanban } from "lucide-react";
import { KanbanBoard } from "@/components/pipeline/kanban-board";
import { Skeleton } from "@/components/ui/skeleton";

export default function PipelinePage() {
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
          <Kanban className="h-5 w-5 text-accent" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Pipeline
          </h1>
          <p className="text-sm text-secondary">
            Visual overview of all RFQs across workflow stages
          </p>
        </div>
      </div>

      {/* Board */}
      {isLoading ? <PipelineSkeleton /> : <KanbanBoard />}
    </div>
  );
}

function PipelineSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-9 w-80" />
      <div className="grid grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}
