import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Car,
  ClipboardList,
  Compass,
  CreditCard,
  Globe,
  HelpCircle,
  History,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Mail,
  Map,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Percent,
  RotateCcw,
  Scale,
  Settings,
  Sparkles,
  Star,
  Tag,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";
import type { Permission } from "@/lib/permissions";

export type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  desc: string;
  /** Other words people may type when looking for this page. */
  words?: string;
  perm: Permission;
};

export type NavGroup = { title: string; items: NavItem[]; openByDefault?: boolean };

/** Ordered by how often each area is used in a working day. */
export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Daily work",
    openByDefault: true,
    items: [
      {
        to: "/admin",
        label: "Dashboard",
        icon: LayoutDashboard,
        desc: "What needs doing today",
        perm: "dashboard.view",
      },
      {
        to: "/admin/bookings",
        label: "Bookings",
        icon: CalendarCheck,
        desc: "Every booking and request",
        words: "reservations guests",
        perm: "bookings.view",
      },
      {
        to: "/admin/ops/today",
        label: "Day sheet",
        icon: ClipboardList,
        desc: "Today's tours, guides and pickups",
        words: "today schedule",
        perm: "ops.view",
      },
      {
        to: "/admin/ops/calendar",
        label: "Calendar",
        icon: CalendarDays,
        desc: "Bookings by month",
        perm: "ops.view",
      },
      {
        to: "/admin/abandoned",
        label: "Unfinished bookings",
        icon: RotateCcw,
        desc: "Guests who left before paying",
        words: "abandoned",
        perm: "bookings.view",
      },
    ],
  },
  {
    title: "Customers",
    openByDefault: true,
    items: [
      {
        to: "/admin/inbox",
        label: "Inbox",
        icon: Inbox,
        desc: "WhatsApp and Gmail in one place",
        words: "whatsapp gmail email chat messages reply",
        perm: "messages.view",
      },
      {
        to: "/admin/messages",
        label: "Contact form",
        icon: MessageSquare,
        desc: "Messages sent from your website",
        words: "messages website",
        perm: "messages.view",
      },
      {
        to: "/admin/leads",
        label: "Leads and chats",
        icon: MessagesSquare,
        desc: "WhatsApp and AI enquiries",
        perm: "bookings.view",
      },
      {
        to: "/admin/reviews",
        label: "Reviews",
        icon: Star,
        desc: "Approve guest reviews",
        perm: "reviews.manage",
      },
    ],
  },
  {
    title: "Money",
    openByDefault: true,
    items: [
      {
        to: "/admin/orders",
        label: "Online payments",
        icon: CreditCard,
        desc: "Payments, invoices and refunds",
        words: "orders paypal invoice refund",
        perm: "orders.view",
      },
      {
        to: "/admin/reconciliation",
        label: "Balances and cash",
        icon: Scale,
        desc: "Who has paid and what is still owed",
        words: "reconciliation settle outstanding",
        perm: "orders.view",
      },
      {
        to: "/admin/commission",
        label: "Commission",
        icon: Percent,
        desc: "Your share and guide balances",
        perm: "payments.manage",
      },
    ],
  },
  {
    title: "Tours and offers",
    items: [
      {
        to: "/admin/tours",
        label: "Tours",
        icon: Map,
        desc: "Tour pages and prices",
        words: "catalogue",
        perm: "tours.manage",
      },
      {
        to: "/admin/custom-builder",
        label: "Custom tour builder",
        icon: Wrench,
        desc: "Build-your-own options",
        perm: "tours.manage",
      },
      {
        to: "/admin/meetup-points",
        label: "Meeting points",
        icon: MapPin,
        desc: "Where guests meet the tuk tuk",
        words: "meetup pickup",
        perm: "ops.manage",
      },
      {
        to: "/admin/discounts",
        label: "Discount codes",
        icon: Tag,
        desc: "Promo codes",
        words: "coupon",
        perm: "discounts.manage",
      },
      {
        to: "/admin/promotions",
        label: "Promotions",
        icon: Megaphone,
        desc: "Banners and popups",
        words: "campaign",
        perm: "settings.manage",
      },
    ],
  },
  {
    title: "Guides and fleet",
    items: [
      {
        to: "/admin/ops",
        label: "Dispatch",
        icon: Compass,
        desc: "Jobs, requests and partners",
        words: "operations jobs",
        perm: "ops.view",
      },
      {
        to: "/admin/ops/team",
        label: "Guides and drivers",
        icon: UserRound,
        desc: "Who runs the tours",
        perm: "ops.manage",
      },
      {
        to: "/admin/ops/vehicles",
        label: "Vehicles",
        icon: Car,
        desc: "Your tuk tuks",
        words: "fleet",
        perm: "ops.manage",
      },
    ],
  },
  {
    title: "Website content",
    items: [
      {
        to: "/admin/blog",
        label: "Journal",
        icon: BookOpen,
        desc: "Stories and news",
        words: "blog posts",
        perm: "content.manage",
      },
      {
        to: "/admin/ai-writer",
        label: "AI writer",
        icon: Sparkles,
        desc: "Draft articles with AI",
        perm: "content.manage",
      },
      {
        to: "/admin/guide",
        label: "Travel guide",
        icon: Compass,
        desc: "Guide articles",
        words: "seo",
        perm: "content.manage",
      },
      {
        to: "/admin/destinations",
        label: "Destinations",
        icon: MapPin,
        desc: "Area pages for Google",
        perm: "content.manage",
      },
      {
        to: "/admin/faqs",
        label: "FAQs",
        icon: HelpCircle,
        desc: "Questions and answers",
        perm: "faqs.manage",
      },
    ],
  },
  {
    title: "Setup",
    items: [
      {
        to: "/admin/settings",
        label: "Settings",
        icon: Settings,
        desc: "Brand, booking rules, payments",
        words: "logo paypal contact homepage",
        perm: "settings.manage",
      },
      {
        to: "/admin/team",
        label: "Staff logins",
        icon: Users,
        desc: "Who can use this panel",
        words: "team members roles",
        perm: "team.manage",
      },
      {
        to: "/admin/emails",
        label: "Emails",
        icon: Mail,
        desc: "Templates and delivery log",
        perm: "emails.manage",
      },
      {
        to: "/admin/guest-messages",
        label: "WhatsApp messages",
        icon: MessageCircle,
        desc: "Ready-written guest texts",
        words: "guest messages templates",
        perm: "emails.manage",
      },
      {
        to: "/admin/web-intel",
        label: "Web Intelligence",
        icon: Globe,
        desc: "Find partners and research",
        perm: "marketing.manage",
      },
      {
        to: "/admin/api",
        label: "API keys",
        icon: KeyRound,
        desc: "Connect other apps",
        perm: "api.manage",
      },
      {
        to: "/admin/audit-log",
        label: "Activity log",
        icon: History,
        desc: "Who changed what",
        words: "audit",
        perm: "settings.manage",
      },
    ],
  },
];

/** Bottom tab bar on phones. */
export const MOBILE_TABS: { to: string; label: string }[] = [
  { to: "/admin", label: "Home" },
  { to: "/admin/bookings", label: "Bookings" },
  { to: "/admin/ops/today", label: "Day sheet" },
  { to: "/admin/inbox", label: "Inbox" },
];

/** The most specific menu entry for the current address. */
export function activeNavPath(items: NavItem[], pathname: string): string | null {
  let best: string | null = null;
  for (const { to } of items) {
    const hit =
      to === "/admin"
        ? pathname === "/admin" || pathname === "/admin/"
        : pathname === to || pathname.startsWith(`${to}/`);
    if (hit && (!best || to.length > best.length)) best = to;
  }
  return best;
}
