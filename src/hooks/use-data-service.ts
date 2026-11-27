"use client";

import { useMemo } from "react";
import { createDataService } from "@/data/data-service";
import type { DataService } from "@/data/types";

export function useDataService(): DataService {
  return useMemo(() => createDataService(), []);
}
