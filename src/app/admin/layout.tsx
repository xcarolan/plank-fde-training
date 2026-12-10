import { AdminNav, type AdminNavItem } from "@/components/admin-nav";
import { SiteHeader } from "@/components/site-header";

const navItems: AdminNavItem[] = [
  { href: "/admin", label: "Overview" },
  // Points at the current settings page until it moves under /admin.
  { href: "/settings", label: "Settings" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-5xl flex-1 gap-12 px-6 py-16">
        <aside className="w-40 shrink-0">
          <AdminNav items={navItems} />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </>
  );
}
