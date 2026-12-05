export type NavItem = {
  href: "/" | "/notes" | "/history" | "/settings";
  label: "Learn" | "My Notes" | "History" | "Settings";
  description: string;
};

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Learn",
    description: "Guided Binary Search tutor",
  },
  {
    href: "/notes",
    label: "My Notes",
    description: "Handwritten notebook & revision cards",
  },
  {
    href: "/history",
    label: "History",
    description: "Past learning sessions",
  },
  {
    href: "/settings",
    label: "Settings",
    description: "Theme, sound, and AI models",
  },
];
