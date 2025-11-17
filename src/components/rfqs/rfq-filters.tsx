"use client";

import * as React from "react";
import { Search, X, Filter, ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface RfqFilterValues {
  readonly search: string;
  readonly status: string;
  readonly client: string;
  readonly material: string;
  readonly assignedUser: string;
  readonly priority: string;
  readonly dateFrom: string;
  readonly dateTo: string;
}

interface RfqFiltersProps {
  readonly filters: RfqFilterValues;
  readonly onFilterChange: (filters: RfqFilterValues) => void;
}

/* ── Filter Options ────────────────────────────────────────────────────── */

const STATUS_OPTIONS = [
  "All",
  "Pending Client Input",
  "Marketing Review",
  "QNPD Quotation",
  "Admin Review",
  "Completed",
  "Rejected",
] as const;

const CLIENT_OPTIONS = [
  "All",
  "Haifa Steel Works",
  "Tel Aviv Metals Ltd",
  "Ashdod Marine Corp",
  "Negev Industrial",
  "Beer Sheva Aerospace",
  "Eilat Desalination",
  "Netanya Fabrication",
  "Haifa Petrochemical",
] as const;

const MATERIAL_OPTIONS = [
  "All",
  "Carbon Steel",
  "316L Stainless",
  "304 Stainless",
  "Duplex 2205",
  "Super Duplex 2507",
  "Inconel 625",
  "Inconel 718",
  "Hastelloy C276",
  "Titanium Grade 5",
  "Monel 400",
] as const;

const PRIORITY_OPTIONS = ["All", "Critical", "High", "Medium", "Low"] as const;

const USER_OPTIONS = [
  "All",
  "Yael Cohen",
  "David Levy",
  "Sarah Mizrahi",
  "Oren Shapira",
  "Noa Goldberg",
] as const;

/* ── Component ─────────────────────────────────────────────────────────── */

export function RfqFilters({ filters, onFilterChange }: RfqFiltersProps) {
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  const activeFilterCount = [
    filters.status !== "All" && filters.status !== "",
    filters.client !== "All" && filters.client !== "",
    filters.material !== "All" && filters.material !== "",
    filters.assignedUser !== "All" && filters.assignedUser !== "",
    filters.priority !== "All" && filters.priority !== "",
    filters.dateFrom !== "",
    filters.dateTo !== "",
  ].filter(Boolean).length;

  const handleSearchChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onFilterChange({ ...filters, search: e.target.value });
    },
    [filters, onFilterChange]
  );

  const handleSelectChange = React.useCallback(
    (field: keyof RfqFilterValues, value: string) => {
      onFilterChange({ ...filters, [field]: value });
    },
    [filters, onFilterChange]
  );

  const handleClearFilters = React.useCallback(() => {
    onFilterChange({
      search: "",
      status: "All",
      client: "All",
      material: "All",
      assignedUser: "All",
      priority: "All",
      dateFrom: "",
      dateTo: "",
    });
  }, [onFilterChange]);

  return (
    <div className="flex flex-col gap-3">
      {/* Primary Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:flex-wrap">
        <div className="w-full sm:flex-1 sm:min-w-[240px] sm:max-w-md">
          <Input
            placeholder="Search RFQ ID, part name, client..."
            icon={<Search className="h-4 w-4" />}
            value={filters.search}
            onChange={handleSearchChange}
          />
        </div>

        <FilterSelect
          value={filters.status}
          options={STATUS_OPTIONS}
          placeholder="Status"
          onChange={(v) => handleSelectChange("status", v)}
        />

        <FilterSelect
          value={filters.priority}
          options={PRIORITY_OPTIONS}
          placeholder="Priority"
          onChange={(v) => handleSelectChange("priority", v)}
        />

        <Button
          variant={showAdvanced ? "primary" : "secondary"}
          size="sm"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="gap-1.5"
        >
          <Filter className="h-3.5 w-3.5" />
          Filters
          {activeFilterCount > 0 ? (
            <Badge variant="purple" size="sm">
              {activeFilterCount}
            </Badge>
          ) : null}
        </Button>

        {activeFilterCount > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearFilters}
            className="text-muted gap-1"
          >
            <X className="h-3.5 w-3.5" />
            Clear all
          </Button>
        ) : null}
      </div>

      {/* Advanced Filters */}
      {showAdvanced ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:flex-wrap rounded-lg border border-[var(--border)] bg-bg-secondary/50 p-3 animate-slide-in-top">
          <FilterSelect
            value={filters.client}
            options={CLIENT_OPTIONS}
            placeholder="Client"
            onChange={(v) => handleSelectChange("client", v)}
          />

          <FilterSelect
            value={filters.material}
            options={MATERIAL_OPTIONS}
            placeholder="Material"
            onChange={(v) => handleSelectChange("material", v)}
          />

          <FilterSelect
            value={filters.assignedUser}
            options={USER_OPTIONS}
            placeholder="Assigned To"
            onChange={(v) => handleSelectChange("assignedUser", v)}
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => handleSelectChange("dateFrom", e.target.value)}
              className={cn(
                "h-[32px] rounded-md border border-[var(--border)] bg-bg-secondary px-2 text-sm text-foreground",
                "transition-all duration-200 hover:border-[var(--border-hover)] focus:border-accent focus:outline-none"
              )}
              placeholder="From"
            />
            <span className="text-xs text-muted">to</span>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => handleSelectChange("dateTo", e.target.value)}
              className={cn(
                "h-[32px] rounded-md border border-[var(--border)] bg-bg-secondary px-2 text-sm text-foreground",
                "transition-all duration-200 hover:border-[var(--border-hover)] focus:border-accent focus:outline-none"
              )}
              placeholder="To"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ── Filter Select ─────────────────────────────────────────────────────── */

interface FilterSelectProps {
  readonly value: string;
  readonly options: readonly string[];
  readonly placeholder: string;
  readonly onChange: (value: string) => void;
}

function FilterSelect({ value, options, placeholder, onChange }: FilterSelectProps) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-[32px] appearance-none rounded-md border border-[var(--border)] bg-bg-secondary",
          "pl-3 pr-8 text-sm",
          "transition-all duration-200",
          "hover:border-[var(--border-hover)]",
          "focus:border-accent focus:outline-none focus:shadow-glow",
          value !== "All" && value !== "" ? "text-foreground" : "text-muted"
        )}
      >
        {options.map((opt) => (
          <option key={opt} value={opt} className="bg-bg-elevated text-foreground">
            {opt === "All" ? `${placeholder}: All` : opt}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
    </div>
  );
}
