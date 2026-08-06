import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Radio,
  History,
  Map,
  Camera,
  FileBarChart,
  Settings,
  Users,
  Cog,
  LogOut,
  Sprout,
  ShieldCheck,
} from "lucide-react";
import { useAuthUser, authActions } from "@/lib/auth-store";
import { cn } from "@/lib/utils";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const farmerItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Live Monitoring", url: "/monitoring", icon: Radio },
  { title: "Alert History", url: "/history", icon: History },
  { title: "Camera Management", url: "/cameras", icon: Camera },
  { title: "Zone Management", url: "/zones", icon: Map },
  { title: "Reports", url: "/reports", icon: FileBarChart },
  { title: "Account Settings", url: "/settings", icon: Settings },
];

const adminItems = [
  { title: "User Management", url: "/admin/users", icon: Users },
  { title: "System Settings", url: "/admin/settings", icon: Cog },
];

export function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const user = useAuthUser();
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin";

  const items = isAdmin ? adminItems : farmerItems;

  const handleLogout = () => {
    authActions.logout();
    navigate({ to: "/login" });
  };

  const handleSwitchRole = () => {
    authActions.switchRole(isAdmin ? "farmer" : "admin");
    navigate({ to: isAdmin ? "/dashboard" : "/admin/users" });
  };

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border/60 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-700 text-white">
            <Sprout className="h-5 w-5" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-sm font-semibold text-sidebar-foreground">CropGuard</div>
            <div className="truncate text-[11px] text-sidebar-foreground/60">
              Smart Crop Protection
            </div>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60">
            {isAdmin ? "Administrator" : "Farmer"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = pathname === item.url;
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className={cn(
                        "min-h-11 text-sidebar-foreground hover:bg-brand-700/50 hover:text-white",
                        active && "bg-brand-700 text-white hover:bg-brand-700",
                      )}
                    >
                      <Link to={item.url}>
                        {/* <item.icon className="h-4 w-4" /> */}
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60 p-3">
        <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
          {user && (
            <div className="rounded-md bg-brand-700/40 px-3 py-2 text-xs text-sidebar-foreground">
              {/* <div className="truncate font-medium">{user.name}</div>
              <div className="truncate text-sidebar-foreground/70">{user.email}</div> */}
            </div>
          )}
          <button
            onClick={handleSwitchRole}
            className="flex min-h-11 items-center gap-2 rounded-md px-3 text-xs font-medium text-sidebar-foreground hover:bg-brand-700/50"
          >
            <ShieldCheck className="h-4 w-4" />
            Switch to {isAdmin ? "Farmer" : "Admin"} view
          </button>
          <button
            onClick={handleLogout}
            className="flex min-h-11 items-center gap-2 rounded-md px-3 text-xs font-medium text-sidebar-foreground hover:bg-brand-700/50"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
