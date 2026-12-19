export const AVATAR_ICONS = [
  "Bot",
  "Sparkles",
  "Brain",
  "MessageSquare",
  "Headphones",
  "Cpu",
  "Zap",
  "Rocket",
  "ShieldCheck",
  "HeartHandshake",
  "UtensilsCrossed",
  "Coffee",
  "Stethoscope",
  "Pill",
  "GraduationCap",
  "BookOpen",
  "ShoppingBag",
  "ShoppingCart",
  "Store",
  "Dumbbell",
  "Flame",
  "Scissors",
  "Palette",
  "Building2",
  "Home",
  "Briefcase",
  "Calculator",
  "Plane",
  "Car",
  "Music",
  "Camera",
  "Globe",
  "Compass",
  "Lightbulb",
  "Wrench",
  "Star",
] as const;

export type AvatarIconName = (typeof AVATAR_ICONS)[number];

export const AVATAR_COLORS = [
  "#6366f1", // Indigo
  "#8b5cf6", // Violet
  "#a855f7", // Purple
  "#ec4899", // Pink
  "#f43f5e", // Rose
  "#ef4444", // Red
  "#f97316", // Orange
  "#f59e0b", // Amber
  "#eab308", // Yellow
  "#10b981", // Emerald
  "#14b8a6", // Teal
  "#06b6d4", // Cyan
  "#0ea5e9", // Sky
  "#3b82f6", // Blue
  "#334155", // Slate
  "#0f172a", // Dark
] as const;
