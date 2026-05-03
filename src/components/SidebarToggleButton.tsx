"use client";

import { useEffect, useState } from "react";
import { CollapseIcon, ExpandIcon } from "@/components/Icons";

export function SidebarToggleButton() {
  const [collapsed, setCollapsed] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
    document.querySelector(".app-shell")?.classList.toggle("sidebar-collapsed", collapsed);
  }, [collapsed]);

  return (
    <button
      aria-expanded={!collapsed}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      className="sidebar-collapse secondary"
      onClick={() => setCollapsed((current) => !current)}
      type="button"
    >
      {collapsed ? <ExpandIcon /> : <CollapseIcon />}
    </button>
  );
}
