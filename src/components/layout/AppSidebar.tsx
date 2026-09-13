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
import { useAppSelector, useAppDispatch, selectCurrentUser, logout, switchRole } from "@/store";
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
  { title: "Live Alerts", url: "/alerts", icon: ShieldCheck },
  { title: "Alert History", url: "/history", icon: History },
  { title: "Camera Management", url: "/cameras", icon: Camera },
  { title: "Zone Management", url: "/zones", icon: Map },
  { title: "Reports", url: "/reports", icon: FileBarChart },
  { title: "Account Settings", url: "/settings", icon: Settings },
];

const adminItems = [
  { title: "User Management", url: "/admin/users", icon: Users },
  { title: "System Settings", url: "/admin/settings", icon: Cog },
  { title: "Account Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const user = useAppSelector(selectCurrentUser);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin";

  const items = isAdmin ? adminItems : farmerItems;

  const handleLogout = () => {
    dispatch(logout());
    navigate({ to: "/login" });
  };

  const handleSwitchRole = () => {
    dispatch(switchRole(isAdmin ? "farmer" : "admin"));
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
                const Icon = item.icon;
                const active = pathname === item.url;
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                      className={cn(
                        "min-h-11 text-sidebar-foreground hover:bg-brand-700/50 hover:text-white transition-colors",
                        active && "bg-brand-700 text-white hover:bg-brand-700 font-medium",
                      )}
                    >
                      <Link to={item.url} className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate group-data-[collapsible=icon]:hidden">
                          {item.title}
                        </span>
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
        {/* Expanded footer content */}
        <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
          {user && (
            <div className="flex flex-col rounded-md bg-brand-700/40 px-3 py-2 text-xs text-sidebar-foreground">
              <span className="font-semibold truncate">{user.name || "User"}</span>
              <span className="truncate text-[11px] opacity-75">{user.email}</span>
            </div>
          )}
          <button
            onClick={handleSwitchRole}
            className="flex min-h-11 items-center gap-2 rounded-md px-3 text-xs font-medium text-sidebar-foreground hover:bg-brand-700/50 transition-colors"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Switch to {isAdmin ? "Farmer" : "Admin"} view</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex min-h-11 items-center gap-2 rounded-md px-3 text-xs font-medium text-sidebar-foreground hover:bg-brand-700/50 transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Log out</span>
          </button>
        </div>

        {/* Collapsed icon-only footer content */}
        <div className="hidden flex-col items-center gap-2 group-data-[collapsible=icon]:flex">
          <button
            onClick={handleSwitchRole}
            title={`Switch to ${isAdmin ? "Farmer" : "Admin"} view`}
            className="grid h-9 w-9 place-items-center rounded-md text-sidebar-foreground hover:bg-brand-700/50 transition-colors"
            aria-label="Switch role"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>
          <button
            onClick={handleLogout}
            title="Log out"
            className="grid h-9 w-9 place-items-center rounded-md text-sidebar-foreground hover:bg-brand-700/50 transition-colors"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
