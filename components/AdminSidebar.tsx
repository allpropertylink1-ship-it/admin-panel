"use client"

import { useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { useSidebar } from "@/components/DashboardHeader"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard, Users, UserCheck, Building2, Shield,
  Handshake, BarChart3, ScrollText, Settings, LogOut,
  X, Receipt, ShieldCheck, BookUser, Archive, Flag,
  Mail, Star, Briefcase, Bell, FileText, Hash, MessageCircle, TrendingUp,
  ClipboardList,
} from "@/components/ui/icons"

interface NavItem {
  href?: string
  label: string
  icon: React.ElementType
  permission: string
}

const navGroups: { group: string; items: NavItem[] }[] = [
  {
    group: "Dashboard",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard" },
    ],
  },
  {
    group: "Users",
    items: [
      { href: "/users", label: "All Users", icon: Users, permission: "users" },
      { href: "/properties", label: "Properties", icon: Building2, permission: "properties" },
      { href: "/property-requests", label: "Property Requests", icon: ClipboardList, permission: "properties" },
      { href: "/services", label: "Providers", icon: Briefcase, permission: "services" },
      { href: "/categories", label: "Categories", icon: Star, permission: "services" },
      { href: "/reviews", label: "Reviews", icon: Star, permission: "reviews" },
      { href: "/messages", label: "Contact Messages", icon: Mail, permission: "messages" },
      { href: "/users/deleted", label: "Deleted Accounts", icon: Archive, permission: "users" },
      { href: "/issues", label: "Issues Queue", icon: Flag, permission: "issues" },
    ],
  },
  {
    group: "Content",
    items: [
      { href: "/blog", label: "Blog Posts", icon: FileText, permission: "blog" },
      { href: "/blog/categories", label: "Blog Categories", icon: FileText, permission: "blog" },
      { href: "/blog/tags", label: "Blog Tags", icon: Hash, permission: "blog" },
      { href: "/blog/comments", label: "Comments", icon: MessageCircle, permission: "blog" },
    ],
  },
  {
    group: "APL Representatives",
    items: [
      { href: "/agents", label: "All Representatives", icon: Handshake, permission: "agents" },
      { href: "/claims", label: "Claims", icon: Receipt, permission: "claims" },
      { href: "/payouts", label: "Payouts", icon: Receipt, permission: "claims" },
    ],
  },
  {
    group: "Approvals & Verification",
    items: [
      { href: "/approvals", label: "Pending Approvals", icon: UserCheck, permission: "approvals" },
      { href: "/kyc", label: "KYC Verification", icon: Shield, permission: "kyc" },
    ],
  },
  {
    group: "Marketing",
    items: [
      { href: "/ads", label: "Ads Manager", icon: TrendingUp, permission: "ads" },
      { href: "/social-insights", label: "Social Insights", icon: BarChart3, permission: "socialInsights" },
      { href: "/social-posts", label: "Social Posts", icon: FileText, permission: "socialInsights" },
    ],
  },
  {
    group: "Disputes & Reports",
    items: [
      { href: "/disputes", label: "Disputes", icon: ScrollText, permission: "disputes" },
      { href: "/reports", label: "Reports", icon: BarChart3, permission: "reports" },
      { href: "/lifecycle", label: "Lifecycle", icon: ScrollText, permission: "properties" },
      { href: "/audit", label: "Audit Log", icon: BookUser, permission: "audit" },
    ],
  },
  {
    group: "Admin",
    items: [
      { href: "/admin-accounts", label: "Admin Accounts", icon: ShieldCheck, permission: "adminAccounts" },
      { href: "/security", label: "Security", icon: Shield, permission: "audit" },
      { href: "/delivery", label: "Delivery", icon: Bell, permission: "settings" },
      { href: "/feature-flags", label: "Feature Flags", icon: Flag, permission: "settings" },
      { href: "/settings", label: "Platform Settings", icon: Settings, permission: "settings" },
    ],
  },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const { user, logout: signOut } = useAuth()
  // Mobile menu state lives in DashboardHeader's SidebarContext (single source
  // of truth) so the header hamburger actually controls this menu.
  const { isOpen: mobileOpen, close: closeMobileNav } = useSidebar()

  // Escape key handler for mobile dropdown
  useEffect(() => {
    if (!mobileOpen) return
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileNav()
    }
    document.addEventListener("keydown", handleEscape)
    return () => document.removeEventListener("keydown", handleEscape)
  }, [mobileOpen, closeMobileNav])

  function canAccess(permission: string): boolean {
    if (!user) return false
    if (user.role === "SUPER_ADMIN") return true
    return !!user.permissions?.[permission]?.read
  }

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard"
    if (href === "/users") return pathname === "/users"
    if (href === "/issues") return pathname.startsWith("/issues")
    if (href === "/users/deleted") return pathname === "/users/deleted"
    if (href === "/approvals") return pathname.startsWith("/approvals")
    if (href === "/properties") return pathname.startsWith("/properties")
    if (href === "/property-requests") return pathname.startsWith("/property-requests")
    if (href === "/kyc") return pathname.startsWith("/kyc")
    if (href === "/claims") return pathname.startsWith("/claims")
    if (href === "/payouts") return pathname.startsWith("/payouts")
    if (href === "/agents") return pathname.startsWith("/agents")
    if (href === "/disputes") return pathname.startsWith("/disputes")
    if (href === "/reports") return pathname.startsWith("/reports")
    if (href === "/lifecycle") return pathname.startsWith("/lifecycle")
    if (href === "/delivery") return pathname.startsWith("/delivery")
    if (href === "/security") return pathname.startsWith("/security")
    if (href === "/audit") return pathname.startsWith("/audit")
    if (href === "/settings") return pathname.startsWith("/settings")
    if (href === "/feature-flags") return pathname.startsWith("/feature-flags")
    if (href === "/ads") return pathname.startsWith("/ads")
    if (href === "/categories") return pathname.startsWith("/categories")
    if (href === "/reviews") return pathname.startsWith("/reviews")
    if (href === "/messages") return pathname.startsWith("/messages")
    if (href === "/admin-accounts") return pathname.startsWith("/admin-accounts")
    if (href.startsWith("/services")) return pathname.startsWith("/services")
    if (href.startsWith("/blog")) return pathname.startsWith("/blog")
    return pathname === href
  }

  const renderNav = () => (
    <div className="space-y-2">
      {navGroups.map((group) => {
        const visibleItems = group.items.filter((item) => canAccess(item.permission))
        if (visibleItems.length === 0) return null
        return (
        <div key={group.group} className="mb-5 last:mb-0">
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary-200/50">
            {group.group}
          </p>
          <div className="space-y-0.5">
            {visibleItems.map((item) => (
              <Link
                key={item.href}
                href={item.href!}
                onClick={() => closeMobileNav()}
                className={cn(
                  "touch-target group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 lg:px-4",
                  isActive(item.href!)
                    ? "bg-sidebar-active text-white shadow-sm shadow-black/10"
                    : item.label === "Deleted Accounts"
                    ? "text-primary-300/50 hover:bg-sidebar-hover hover:text-primary-200/70"
                    : "text-primary-200/80 hover:bg-sidebar-hover hover:text-white"
                )}
              >
                {isActive(item.href!) && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-accent" />
                )}
                <item.icon size={18} className={cn("shrink-0", isActive(item.href!) && "text-accent")} />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
        )
      })}
    </div>
  )

  // Mobile nav with proper ARIA menu roles
  const renderMobileNav = () => (
    <>
      {navGroups.map((group) => {
        const visibleItems = group.items.filter((item) => canAccess(item.permission))
        if (visibleItems.length === 0) return null
        return (
        <div key={group.group} className="mb-4 last:mb-0">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {group.group}
          </p>
          <div className="space-y-1" role="group" aria-label={group.group}>
            {visibleItems.map((item) => (
              <Link
                key={item.href}
                href={item.href!}
                onClick={() => closeMobileNav()}
                role="menuitem"
                className={cn(
                  "touch-target relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive(item.href!)
                    ? "bg-sidebar-active text-white"
                    : item.label === "Deleted Accounts"
                    ? "text-primary-300/50 hover:bg-sidebar-hover hover:text-primary-200/70"
                    : "text-primary-200/80 hover:bg-sidebar-hover hover:text-white"
                )}
              >
                {isActive(item.href!) && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-accent" />
                )}
                <item.icon size={18} className={cn("shrink-0", isActive(item.href!) && "text-accent")} />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
        )
      })}
      <div className="border-t border-border pt-3 mt-2">
        <button
          onClick={() => { signOut(); closeMobileNav(); }}
          role="menuitem"
          className="touch-target flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-primary-300/70 transition-colors hover:bg-sidebar-hover hover:text-white"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Desktop Sidebar - always visible on lg+ */}
      <aside
        className={cn(
          "hidden lg:flex fixed inset-y-0 left-0 z-fixed w-64 max-w-[85vw] flex-col bg-sidebar shadow-2xl shadow-black/20 lg:static lg:w-56"
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-primary-800/30 px-5">
          <Link href="/dashboard" className="flex shrink-0 items-center rounded-lg bg-white p-1.5 shadow-sm" aria-label="All Property Link admin dashboard">
            <Image
              src="/logos/logo.png"
              alt="All Property Link"
              width={756}
              height={319}
              className="h-5 w-auto"
            />
          </Link>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">Admin Panel</p>
            <p className="text-[11px] text-primary-200/70 truncate">All Property Link</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 scrollbar-thin scrollbar-thumb-primary-800/50 scrollbar-track-transparent">
          {renderNav()}
        </nav>

        <div className="border-t border-primary-800/30 p-3">
          <button
            onClick={() => signOut()}
            className="touch-target flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-primary-300/70 transition-all duration-150 hover:bg-sidebar-hover hover:text-white"
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Dropdown Menu - controlled by DashboardHeader via SidebarContext */}
      {mobileOpen && (
        <div className="fixed inset-0 z-modal lg:hidden" role="menu" id="admin-mobile-nav">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/20" onClick={() => closeMobileNav()} />
          <div className="absolute right-4 top-[calc(4rem+env(safe-area-inset-top))] max-h-[calc(100dvh-5rem)] w-full max-w-[85vw] sm:w-64 overflow-y-auto rounded-2xl bg-white border border-border shadow-2xl">
            <div className="flex h-12 items-center justify-between px-4 border-b border-border">
              <span className="text-[15px] font-bold tracking-tight text-text-primary">Navigation</span>
              <button
                type="button"
                className="flex h-11 w-11 touch-target items-center justify-center rounded-full hover:bg-surface-secondary"
                onClick={() => closeMobileNav()}
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>
            <nav className="p-3 space-y-1" role="menu">
              {renderMobileNav()}
            </nav>
          </div>
        </div>
      )}
    </>
  )
}
