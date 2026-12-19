"use client";

import React from "react";
import { AlertTriangle, Terminal } from "lucide-react";

export function ConfigBanner({
  title = "Setup Required",
  message,
  missingKeys,
}: {
  title?: string;
  message: string;
  missingKeys?: string[];
}) {
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-2 flex-1">
          <p className="font-semibold">{title}</p>
          <p className="opacity-90">{message}</p>
          {missingKeys && missingKeys.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {missingKeys.map((k) => (
                <code
                  key={k}
                  className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs"
                >
                  <Terminal className="h-3 w-3" />
                  {k}
                </code>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
