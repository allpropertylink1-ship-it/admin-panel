"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  CheckCircle,
  ClipboardList,
  Eye,
  EyeOff,
  Flag,
  X,
} from "@/components/ui/icons";

type Tab = "requests" | "reports";

interface AdminUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  phone?: string | null;
}

interface AdminRequest {
  id: string;
  slug: string;
  title: string;
  description: string;
  propertyType: string;
  listingPurpose: string;
  subType: string | null;
  pricePeriod: string;
  minPrice: string | number | null;
  maxPrice: string | number | null;
  currency: string;
  city: string;
  region: string | null;
  neighbourhood: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  plotSize: string | number | null;
  plotSizeUnit: string;
  features: string[];
  status: string;
  expiresAt: string;
  createdAt: string;
  viewCount: number;
  hiddenAt: string | null;
  hiddenBy: string | null;
  hiddenReason: string | null;
  user: AdminUser;
  responseCount: number;
  reportCount: number;
}

interface AdminResponse {
  id: string;
  responderId: string;
  propertyId: string | null;
  listingTitle: string;
  listingSlug: string;
  listingCity: string;
  listingPriceText: string;
  message: string | null;
  hiddenAt: string | null;
  hiddenReason: string | null;
  createdAt: string;
  responder: AdminUser;
  messages: {
    id: string;
    senderId: string;
    body: string;
    hiddenAt: string | null;
    hiddenReason: string | null;
    createdAt: string;
    sender: AdminUser;
  }[];
}

interface AdminRequestDetail extends AdminRequest {
  responses: AdminResponse[];
  reports: AdminReport[];
}

interface AdminReport {
  id: string;
  targetType: "REQUEST" | "RESPONSE" | "MESSAGE";
  targetId: string;
  requestId: string | null;
  reason: string;
  status: "OPEN" | "REVIEWED" | "DISMISSED";
  createdAt: string;
  reviewedAt: string | null;
  reporter: AdminUser | null;
  request: { id: string; title: string; slug: string; status: string; hiddenAt: string | null } | null;
  response: { id: string; requestId: string; listingTitle: string; message: string | null; responderId: string; hiddenAt: string | null } | null;
  message: { id: string; responseId: string; body: string; senderId: string; hiddenAt: string | null } | null;
}

const TYPE_LABELS: Record<string, string> = {
  APARTMENT: "Apartment",
  HOUSE: "House",
  LAND: "Land",
  COMMERCIAL: "Commercial",
};
const PURPOSE_LABELS: Record<string, string> = {
  FOR_SALE: "For sale",
  FOR_RENT_LONG_TERM: "For rent",
  FOR_RENT_SHORT_TERM: "Short stay",
};
const PERIOD_LABELS: Record<string, string> = {
  TOTAL: "",
  PER_MONTH: "/ month",
  PER_NIGHT: "/ night",
  PER_WEEK: "/ week",
  PER_SQM: "/ sqm",
};
const REPORT_STATUS_LABELS: Record<string, string> = {
  OPEN: "Open",
  REVIEWED: "Reviewed",
  DISMISSED: "Dismissed",
};
const REPORT_STATUS_CLASSES: Record<string, string> = {
  OPEN: "bg-warning-50 text-warning-700 border-warning-500/20",
  REVIEWED: "bg-blue-50 text-blue-700 border-blue-200",
  DISMISSED: "bg-surface-secondary text-muted border-border",
};

const inputCls =
  "min-h-touch w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

function fullName(u: AdminUser | null | undefined): string {
  if (!u) return "Unknown";
  return [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
}

function effectiveStatus(r: Pick<AdminRequest, "status" | "expiresAt">): string {
  if (r.status === "OPEN" && new Date(r.expiresAt).getTime() <= Date.now()) return "EXPIRED";
  return r.status;
}

function statusClass(status: string): string {
  if (status === "OPEN") return "bg-success/10 text-success-700 border-success/20";
  if (status === "CLOSED") return "bg-surface-secondary text-muted border-border";
  return "bg-warning-50 text-warning-700 border-warning-500/20";
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function budgetText(r: Pick<AdminRequest, "minPrice" | "maxPrice" | "currency" | "pricePeriod">): string {
  const toNum = (v: string | number | null) => {
    if (v === null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const min = toNum(r.minPrice);
  const max = toNum(r.maxPrice);
  const cur = (r.currency || "KES").toUpperCase();
  const period = PERIOD_LABELS[r.pricePeriod] ?? "";
  const fmt = (n: number) => n.toLocaleString("en-KE");
  let base = "Budget open";
  if (min !== null && max !== null) base = `${cur} ${fmt(min)} – ${fmt(max)}`;
  else if (min !== null) base = `From ${cur} ${fmt(min)}`;
  else if (max !== null) base = `Up to ${cur} ${fmt(max)}`;
  return period ? `${base} ${period}` : base;
}

function reportTargetSummary(rep: AdminReport): string {
  if (rep.targetType === "REQUEST") return rep.request?.title || "(request removed)";
  if (rep.targetType === "RESPONSE") {
    return rep.response ? `${rep.response.listingTitle}${rep.response.message ? ` — ${rep.response.message}` : ""}` : "(reply removed)";
  }
  return rep.message?.body || "(message removed)";
}

export default function AdminPropertyRequestsPage() {
  const [tab, setTab] = useState<Tab>("requests");
  const [banner, setBanner] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  // Requests tab
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [reqTotal, setReqTotal] = useState(0);
  const [reqTotalPages, setReqTotalPages] = useState(1);
  const [reqPage, setReqPage] = useState(1);
  const [reqLoading, setReqLoading] = useState(true);
  const [reqError, setReqError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [hiddenFilter, setHiddenFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [searchFilter, setSearchFilter] = useState("");

  // Reports tab
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [repTotal, setRepTotal] = useState(0);
  const [repTotalPages, setRepTotalPages] = useState(1);
  const [repPage, setRepPage] = useState(1);
  const [repLoading, setRepLoading] = useState(false);
  const [repError, setRepError] = useState("");
  const [repStatusFilter, setRepStatusFilter] = useState("");
  const [repTargetFilter, setRepTargetFilter] = useState("");

  // Detail modal
  const [detail, setDetail] = useState<AdminRequestDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Reason dialog
  const [reasonDialog, setReasonDialog] = useState<{ title: string; hint: string; run: (reason: string) => Promise<void> } | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const loadRequests = useCallback(async () => {
    setReqLoading(true);
    setReqError("");
    try {
      const params = new URLSearchParams({ page: String(reqPage), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      if (hiddenFilter) params.set("hidden", hiddenFilter);
      if (typeFilter) params.set("type", typeFilter);
      if (purposeFilter) params.set("purpose", purposeFilter);
      if (cityFilter.trim()) params.set("city", cityFilter.trim());
      if (searchFilter.trim()) params.set("search", searchFilter.trim());
      const { data, error } = await api.get<{
        requests: AdminRequest[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/api/admin/property-requests?${params.toString()}`);
      if (error || !data) throw new Error(error || "Failed to load property requests.");
      setRequests(data.requests);
      setReqTotal(data.pagination.total);
      setReqTotalPages(Math.max(1, data.pagination.totalPages));
    } catch (e) {
      setReqError(e instanceof Error ? e.message : "Failed to load property requests.");
      setRequests([]);
    } finally {
      setReqLoading(false);
    }
  }, [reqPage, statusFilter, hiddenFilter, typeFilter, purposeFilter, cityFilter, searchFilter]);

  const loadReports = useCallback(async () => {
    setRepLoading(true);
    setRepError("");
    try {
      const params = new URLSearchParams({ page: String(repPage), limit: "20" });
      if (repStatusFilter) params.set("status", repStatusFilter);
      if (repTargetFilter) params.set("targetType", repTargetFilter);
      const { data, error } = await api.get<{
        reports: AdminReport[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/api/admin/property-requests/reports?${params.toString()}`);
      if (error || !data) throw new Error(error || "Failed to load reports.");
      setReports(data.reports);
      setRepTotal(data.pagination.total);
      setRepTotalPages(Math.max(1, data.pagination.totalPages));
    } catch (e) {
      setRepError(e instanceof Error ? e.message : "Failed to load reports.");
      setReports([]);
    } finally {
      setRepLoading(false);
    }
  }, [repPage, repStatusFilter, repTargetFilter]);

  useEffect(() => {
    if (tab !== "requests") return;
    const t = setTimeout(() => { void loadRequests(); }, 200);
    return () => clearTimeout(t);
  }, [tab, loadRequests, refreshKey]);

  useEffect(() => {
    if (tab !== "reports") return;
    void loadReports();
  }, [tab, loadReports, refreshKey]);

  async function openDetail(id: string) {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      const { data, error } = await api.get<{ request: AdminRequestDetail }>(`/api/admin/property-requests/requests/${id}`);
      if (error || !data?.request) throw new Error(error || "Could not load the request.");
      setDetail(data.request);
    } catch (e) {
      setBanner({ kind: "error", message: e instanceof Error ? e.message : "Could not load the request." });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function refreshDetail() {
    if (detail) await openDetail(detail.id);
  }

  async function hideRequest(r: AdminRequest) {
    setReasonDialog({
      title: `Hide request "${r.title}"`,
      hint: "The request will disappear from the public site. Give a short reason.",
      run: async (reason) => {
        const { error } = await api.post(`/api/admin/property-requests/requests/${r.id}/hide`, { reason });
        if (error) throw new Error(error);
        setBanner({ kind: "success", message: "Request hidden." });
      },
    });
    setReasonText("");
    setReasonError("");
  }

  async function unhideRequest(id: string) {
    setActionBusy(true);
    try {
      const { error } = await api.post(`/api/admin/property-requests/requests/${id}/unhide`);
      if (error) throw new Error(error);
      setBanner({ kind: "success", message: "Request is visible again." });
      refresh();
      await refreshDetail();
    } catch (e) {
      setBanner({ kind: "error", message: e instanceof Error ? e.message : "Could not unhide the request." });
    } finally {
      setActionBusy(false);
    }
  }

  function hideResponse(resp: AdminResponse) {
    setReasonDialog({
      title: `Hide reply "${resp.listingTitle}"`,
      hint: "The reply will be hidden from the requester. Give a short reason.",
      run: async (reason) => {
        const { error } = await api.post(`/api/admin/property-requests/responses/${resp.id}/hide`, { reason });
        if (error) throw new Error(error);
        setBanner({ kind: "success", message: "Reply hidden." });
        await refreshDetail();
      },
    });
    setReasonText("");
    setReasonError("");
  }

  async function unhideResponse(id: string) {
    setActionBusy(true);
    try {
      const { error } = await api.post(`/api/admin/property-requests/responses/${id}/unhide`);
      if (error) throw new Error(error);
      setBanner({ kind: "success", message: "Reply is visible again." });
      await refreshDetail();
    } catch (e) {
      setBanner({ kind: "error", message: e instanceof Error ? e.message : "Could not unhide the reply." });
    } finally {
      setActionBusy(false);
    }
  }

  function hideMessage(msg: AdminResponse["messages"][number]) {
    setReasonDialog({
      title: "Hide message",
      hint: "The message will be hidden from the thread. Give a short reason.",
      run: async (reason) => {
        const { error } = await api.post(`/api/admin/property-requests/messages/${msg.id}/hide`, { reason });
        if (error) throw new Error(error);
        setBanner({ kind: "success", message: "Message hidden." });
        await refreshDetail();
      },
    });
    setReasonText("");
    setReasonError("");
  }

  async function unhideMessage(id: string) {
    setActionBusy(true);
    try {
      const { error } = await api.post(`/api/admin/property-requests/messages/${id}/unhide`);
      if (error) throw new Error(error);
      setBanner({ kind: "success", message: "Message is visible again." });
      await refreshDetail();
    } catch (e) {
      setBanner({ kind: "error", message: e instanceof Error ? e.message : "Could not unhide the message." });
    } finally {
      setActionBusy(false);
    }
  }

  async function submitReason(e: React.FormEvent) {
    e.preventDefault();
    if (!reasonDialog || actionBusy) return;
    if (reasonText.trim().length < 1 || reasonText.trim().length > 500) {
      setReasonError("Reason is required and must be 500 characters or less.");
      return;
    }
    setActionBusy(true);
    setReasonError("");
    try {
      await reasonDialog.run(reasonText.trim());
      setReasonDialog(null);
      refresh();
      await refreshDetail();
    } catch (err) {
      setReasonError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActionBusy(false);
    }
  }

  async function reviewReport(id: string, status: "REVIEWED" | "DISMISSED") {
    setActionBusy(true);
    try {
      const { error } = await api.patch(`/api/admin/property-requests/reports/${id}`, { status });
      if (error) throw new Error(error);
      setBanner({ kind: "success", message: `Report marked ${REPORT_STATUS_LABELS[status].toLowerCase()}.` });
      refresh();
      await refreshDetail();
    } catch (e) {
      setBanner({ kind: "error", message: e instanceof Error ? e.message : "Could not update the report." });
    } finally {
      setActionBusy(false);
    }
  }

  function resetRequestFilters() {
    setStatusFilter("");
    setHiddenFilter("");
    setTypeFilter("");
    setPurposeFilter("");
    setCityFilter("");
    setSearchFilter("");
    setReqPage(1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground">Property Requests</h1>
          <p className="mt-1 text-sm text-muted">
            Moderate public requests, replies and messages, and handle reports.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="touch-target rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-background"
        >
          Refresh
        </button>
      </div>

      {banner && (
        <div
          role={banner.kind === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            banner.kind === "error"
              ? "border-error/20 bg-error-50 text-error-700"
              : "border-success/20 bg-success/10 text-success-700"
          )}
        >
          <span className="flex items-start gap-2">
            {banner.kind === "error" ? <AlertCircle size={16} className="mt-0.5 shrink-0" /> : <CheckCircle size={16} className="mt-0.5 shrink-0" />}
            {banner.message}
          </span>
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss message" className="shrink-0">
            <X size={15} />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-border">
        {([
          { key: "requests", label: "Requests" },
          { key: "reports", label: "Reports" },
        ] as const).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "touch-target -mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "requests" && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <label className="relative block sm:col-span-2">
              <span className="sr-only">Search requests</span>
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => { setSearchFilter(e.target.value); setReqPage(1); }}
                placeholder="Search title, description, slug, email…"
                className={inputCls}
              />
            </label>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setReqPage(1); }} aria-label="Status" className={inputCls}>
              <option value="">Any status</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
              <option value="EXPIRED">Expired</option>
            </select>
            <select value={hiddenFilter} onChange={(e) => { setHiddenFilter(e.target.value); setReqPage(1); }} aria-label="Visibility" className={inputCls}>
              <option value="">Visible & hidden</option>
              <option value="0">Visible only</option>
              <option value="1">Hidden only</option>
            </select>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setReqPage(1); }} aria-label="Property type" className={inputCls}>
              <option value="">Any type</option>
              {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select value={purposeFilter} onChange={(e) => { setPurposeFilter(e.target.value); setReqPage(1); }} aria-label="Purpose" className={inputCls}>
              <option value="">Any purpose</option>
              {Object.entries(PURPOSE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input
              type="text"
              value={cityFilter}
              onChange={(e) => { setCityFilter(e.target.value); setReqPage(1); }}
              placeholder="City"
              aria-label="City"
              className={inputCls}
            />
            <button
              type="button"
              onClick={resetRequestFilters}
              className="touch-target rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-muted hover:bg-background"
            >
              Clear filters
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm text-muted" role="status">
            <span>{reqLoading ? "Loading…" : `${reqTotal} request${reqTotal === 1 ? "" : "s"}`}</span>
            <span>Page {reqPage} of {reqTotalPages}</span>
          </div>

          {reqError ? (
            <div role="alert" className="rounded-xl border border-error/20 bg-error-50 px-4 py-3 text-sm text-error-700">
              {reqError}
            </div>
          ) : reqLoading ? (
            <div className="space-y-2">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl border border-border bg-card" />)}
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <ClipboardList size={28} className="mx-auto mb-2 text-muted" />
              <p className="text-sm text-muted">No property requests match these filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-border bg-background/60 text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Request</th>
                    <th className="px-4 py-3 font-semibold">Requester</th>
                    <th className="px-4 py-3 font-semibold">Type / Purpose</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Budget</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-center">Replies</th>
                    <th className="px-4 py-3 font-semibold text-center">Reports</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {requests.map((r) => {
                    const eff = effectiveStatus(r);
                    return (
                      <tr key={r.id} className={cn("align-top hover:bg-background/40", r.hiddenAt && "bg-error-50/40")}>
                        <td className="px-4 py-3">
                          <p className="max-w-[220px] truncate font-medium text-foreground" title={r.title}>{r.title}</p>
                          <p className="max-w-[220px] truncate text-xs text-muted">/{r.slug}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-foreground">{fullName(r.user)}</p>
                          <p className="text-xs text-muted">{r.user.email}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">
                          <p>{TYPE_LABELS[r.propertyType] ?? r.propertyType}</p>
                          <p>{PURPOSE_LABELS[r.listingPurpose] ?? r.listingPurpose}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">
                          {[r.neighbourhood, r.city].filter(Boolean).join(", ")}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-foreground">{budgetText(r)}</td>
                        <td className="px-4 py-3">
                          <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold", statusClass(eff))}>
                            {eff}
                          </span>
                          {r.hiddenAt && (
                            <p className="mt-1 text-[11px] font-medium text-error-600">Hidden</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center text-foreground">{r.responseCount}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={r.reportCount > 0 ? "font-semibold text-error-600" : "text-muted"}>{r.reportCount}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">{formatDate(r.createdAt)}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openDetail(r.id)}
                              className="touch-target inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background"
                            >
                              <Eye size={13} /> View
                            </button>
                            {r.hiddenAt ? (
                              <button
                                type="button"
                                onClick={() => void unhideRequest(r.id)}
                                disabled={actionBusy}
                                className="touch-target inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-success-700 hover:bg-success/10 disabled:opacity-50"
                              >
                                <Eye size={13} /> Unhide
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void hideRequest(r)}
                                disabled={actionBusy}
                                className="touch-target inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-error-600 hover:bg-error-50 disabled:opacity-50"
                              >
                                <EyeOff size={13} /> Hide
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {reqTotalPages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setReqPage((p) => Math.max(1, p - 1))}
                disabled={reqPage <= 1}
                className="touch-target rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-muted">Page {reqPage} of {reqTotalPages}</span>
              <button
                type="button"
                onClick={() => setReqPage((p) => Math.min(reqTotalPages, p + 1))}
                disabled={reqPage >= reqTotalPages}
                className="touch-target rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
            <select value={repStatusFilter} onChange={(e) => { setRepStatusFilter(e.target.value); setRepPage(1); }} aria-label="Report status" className={inputCls}>
              <option value="">Any status</option>
              <option value="OPEN">Open</option>
              <option value="REVIEWED">Reviewed</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
            <select value={repTargetFilter} onChange={(e) => { setRepTargetFilter(e.target.value); setRepPage(1); }} aria-label="Report target" className={inputCls}>
              <option value="">Any target</option>
              <option value="REQUEST">Requests</option>
              <option value="RESPONSE">Replies</option>
              <option value="MESSAGE">Messages</option>
            </select>
            <span className="self-center text-sm text-muted" role="status">
              {repLoading ? "Loading…" : `${repTotal} report${repTotal === 1 ? "" : "s"}`}
            </span>
          </div>

          {repError ? (
            <div role="alert" className="rounded-xl border border-error/20 bg-error-50 px-4 py-3 text-sm text-error-700">{repError}</div>
          ) : repLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl border border-border bg-card" />)}</div>
          ) : reports.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-12 text-center">
              <Flag size={28} className="mx-auto mb-2 text-muted" />
              <p className="text-sm text-muted">No reports found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border bg-background/60 text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Target</th>
                    <th className="px-4 py-3 font-semibold">Reported content</th>
                    <th className="px-4 py-3 font-semibold">Reporter</th>
                    <th className="px-4 py-3 font-semibold">Reason</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reports.map((rep) => (
                    <tr key={rep.id} className="align-top hover:bg-background/40">
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {rep.targetType}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="max-w-[260px] truncate text-foreground" title={reportTargetSummary(rep)}>
                          {reportTargetSummary(rep)}
                        </p>
                        {rep.request && (
                          <button
                            type="button"
                            onClick={() => void openDetail(rep.request!.id)}
                            className="mt-1 text-xs font-medium text-primary hover:underline"
                          >
                            View request
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-foreground">{fullName(rep.reporter)}</p>
                        <p className="text-xs text-muted">{rep.reporter?.email ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="max-w-[220px] whitespace-pre-line text-xs text-foreground">{rep.reason}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold", REPORT_STATUS_CLASSES[rep.status])}>
                          {REPORT_STATUS_LABELS[rep.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{formatDate(rep.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {rep.status === "OPEN" && (
                            <>
                              <button
                                type="button"
                                onClick={() => void reviewReport(rep.id, "REVIEWED")}
                                disabled={actionBusy}
                                className="touch-target rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-background disabled:opacity-50"
                              >
                                Mark reviewed
                              </button>
                              <button
                                type="button"
                                onClick={() => void reviewReport(rep.id, "DISMISSED")}
                                disabled={actionBusy}
                                className="touch-target rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background disabled:opacity-50"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {repTotalPages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setRepPage((p) => Math.max(1, p - 1))}
                disabled={repPage <= 1}
                className="touch-target rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-muted">Page {repPage} of {repTotalPages}</span>
              <button
                type="button"
                onClick={() => setRepPage((p) => Math.min(repTotalPages, p + 1))}
                disabled={repPage >= repTotalPages}
                className="touch-target rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Detail modal */}
      {detailOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8" role="dialog" aria-modal="true" aria-label="Request detail">
          <div className="relative w-full max-w-4xl rounded-2xl border border-border bg-card shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-card px-5 py-4">
              <h2 className="font-heading text-lg font-bold text-foreground">Request detail</h2>
              <button
                type="button"
                onClick={() => { setDetailOpen(false); setDetail(null); }}
                aria-label="Close detail"
                className="touch-target flex h-9 w-9 items-center justify-center rounded-full hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5">
              {detailLoading || !detail ? (
                <p className="py-12 text-center text-sm text-muted">Loading request…</p>
              ) : (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", statusClass(effectiveStatus(detail)))}>
                          {effectiveStatus(detail)}
                        </span>
                        {detail.hiddenAt && (
                          <span className="inline-flex rounded-full border border-error/20 bg-error-50 px-2.5 py-0.5 text-[11px] font-semibold text-error-700">
                            Hidden: {detail.hiddenReason || "no reason"}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-heading text-xl font-bold text-foreground">{detail.title}</h3>
                      <p className="mt-1 text-sm text-muted">
                        /{detail.slug} · created {formatDate(detail.createdAt)} · expires {formatDate(detail.expiresAt)} · {detail.viewCount} views
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {detail.hiddenAt ? (
                        <button
                          type="button"
                          onClick={() => void unhideRequest(detail.id)}
                          disabled={actionBusy}
                          className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-success-700 hover:bg-success/10 disabled:opacity-50"
                        >
                          <Eye size={14} /> Unhide request
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void hideRequest(detail)}
                          disabled={actionBusy}
                          className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-error-600 hover:bg-error-50 disabled:opacity-50"
                        >
                          <EyeOff size={14} /> Hide request
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background/50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Requester</p>
                      <p className="mt-1 font-medium text-foreground">{fullName(detail.user)}</p>
                      <p className="text-xs text-muted">{detail.user.email}</p>
                      {detail.user.phone && <p className="text-xs text-muted">{detail.user.phone}</p>}
                    </div>
                    <div className="rounded-xl border border-border bg-background/50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Wanted</p>
                      <p className="mt-1 text-foreground">
                        {TYPE_LABELS[detail.propertyType] ?? detail.propertyType} · {PURPOSE_LABELS[detail.listingPurpose] ?? detail.listingPurpose}
                        {detail.subType ? ` · ${detail.subType}` : ""}
                      </p>
                      <p className="text-xs text-muted">
                        {[detail.neighbourhood, detail.city, detail.region].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Budget</p>
                      <p className="mt-1 font-medium text-foreground">{budgetText(detail)}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Specs</p>
                      <p className="mt-1 text-xs text-muted">
                        {detail.bedrooms != null ? `${detail.bedrooms}+ bedrooms · ` : ""}
                        {detail.bathrooms != null ? `${detail.bathrooms}+ bathrooms · ` : ""}
                        {detail.plotSize != null ? `${Number(detail.plotSize).toLocaleString("en-KE")} ${detail.plotSizeUnit} plot · ` : ""}
                        {detail.responseCount} replies · {detail.reportCount} reports
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-heading text-sm font-semibold text-foreground">Description</h4>
                    <p className="mt-1 whitespace-pre-line text-sm text-muted">{detail.description}</p>
                    {detail.features.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {detail.features.map((f) => (
                          <span key={f} className="rounded-full border border-border px-2.5 py-0.5 text-xs text-foreground">{f}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  {detail.reports.length > 0 && (
                    <div>
                      <h4 className="font-heading text-sm font-semibold text-foreground">Reports on this request</h4>
                      <ul className="mt-2 space-y-2">
                        {detail.reports.map((rep) => (
                          <li key={rep.id} className="rounded-lg border border-border bg-background/50 px-3 py-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-foreground">{rep.targetType} · {REPORT_STATUS_LABELS[rep.status] ?? rep.status}</span>
                              <span className="text-muted">{formatDateTime(rep.createdAt)}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-line text-muted">{rep.reason}</p>
                            {rep.status === "OPEN" && (
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => void reviewReport(rep.id, "REVIEWED")}
                                  disabled={actionBusy}
                                  className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:bg-background disabled:opacity-50"
                                >
                                  Mark reviewed
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void reviewReport(rep.id, "DISMISSED")}
                                  disabled={actionBusy}
                                  className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted hover:bg-background disabled:opacity-50"
                                >
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <h4 className="font-heading text-sm font-semibold text-foreground">Replies ({detail.responses.length})</h4>
                    {detail.responses.length === 0 ? (
                      <p className="mt-2 text-sm text-muted">No replies yet.</p>
                    ) : (
                      <ul className="mt-2 space-y-3">
                        {detail.responses.map((resp) => (
                          <li key={resp.id} className={cn("rounded-xl border border-border p-3", resp.hiddenAt && "bg-error-50/40")}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-medium text-foreground">
                                  {resp.listingTitle}
                                  {resp.propertyId === null && <span className="ml-2 text-xs text-muted">(listing removed)</span>}
                                </p>
                                <p className="text-xs text-muted">
                                  {resp.listingCity} · {resp.listingPriceText} · by {fullName(resp.responder)} ({resp.responder.email}) · {formatDateTime(resp.createdAt)}
                                </p>
                                {resp.message && (
                                  <p className="mt-2 whitespace-pre-line rounded-lg bg-background px-3 py-2 text-sm text-foreground">{resp.message}</p>
                                )}
                                {resp.hiddenAt && (
                                  <p className="mt-1 text-xs font-medium text-error-600">Hidden: {resp.hiddenReason || "no reason"}</p>
                                )}
                              </div>
                              {resp.hiddenAt ? (
                                <button
                                  type="button"
                                  onClick={() => void unhideResponse(resp.id)}
                                  disabled={actionBusy}
                                  className="touch-target shrink-0 inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-success-700 hover:bg-success/10 disabled:opacity-50"
                                >
                                  <Eye size={13} /> Unhide reply
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void hideResponse(resp)}
                                  disabled={actionBusy}
                                  className="touch-target shrink-0 inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-error-600 hover:bg-error-50 disabled:opacity-50"
                                >
                                  <EyeOff size={13} /> Hide reply
                                </button>
                              )}
                            </div>

                            {resp.messages.length > 0 && (
                              <div className="mt-3 border-t border-border pt-2">
                                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Messages</p>
                                <ul className="space-y-2">
                                  {resp.messages.map((m) => (
                                    <li key={m.id} className={cn("rounded-lg border border-border px-3 py-2 text-xs", m.hiddenAt && "bg-error-50/60")}>
                                      <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          <p className="font-medium text-foreground">
                                            {fullName(m.sender)} <span className="font-normal text-muted">· {formatDateTime(m.createdAt)}</span>
                                          </p>
                                          <p className="mt-1 whitespace-pre-line text-foreground">{m.body}</p>
                                          {m.hiddenAt && (
                                            <p className="mt-1 font-medium text-error-600">Hidden: {m.hiddenReason || "no reason"}</p>
                                          )}
                                        </div>
                                        {m.hiddenAt ? (
                                          <button
                                            type="button"
                                            onClick={() => void unhideMessage(m.id)}
                                            disabled={actionBusy}
                                            className="shrink-0 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-success-700 hover:bg-success/10 disabled:opacity-50"
                                          >
                                            Unhide
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => void hideMessage(m)}
                                            disabled={actionBusy}
                                            className="shrink-0 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-error-600 hover:bg-error-50 disabled:opacity-50"
                                          >
                                            Hide
                                          </button>
                                        )}
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reason dialog */}
      {reasonDialog && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={reasonDialog.title}>
          <form onSubmit={submitReason} className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <h2 className="font-heading text-base font-bold text-foreground">{reasonDialog.title}</h2>
            <p className="mt-1 text-xs text-muted">{reasonDialog.hint}</p>
            {reasonError && (
              <p role="alert" className="mt-2 rounded-lg border border-error/20 bg-error-50 px-3 py-2 text-xs text-error-700">{reasonError}</p>
            )}
            <textarea
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder="Reason (required)…"
              className="mt-3 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonDialog(null)}
                disabled={actionBusy}
                className="touch-target rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-background disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="touch-target rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {actionBusy ? "Saving…" : "Confirm"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
