"use client";

import React from "react";
import {
  BookOpen,
  Briefcase,
  Building2,
  Car,
  Coffee,
  Coins,
  Dumbbell,
  Film,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Music,
  Plane,
  Repeat,
  Shield,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
  Zap,
  type LucideProps,
} from "lucide-react";
import type { Category, CategoryColorKey, CategoryIconKey } from "@/types/finance";
import { getCategoryColor } from "@/lib/constants";

const ICON_MAP: Record<CategoryIconKey, React.ComponentType<LucideProps>> = {
  utensils: Utensils,
  "shopping-basket": ShoppingBasket,
  car: Car,
  "shopping-bag": ShoppingBag,
  "graduation-cap": GraduationCap,
  film: Film,
  "heart-pulse": HeartPulse,
  smartphone: Smartphone,
  sparkles: Sparkles,
  plane: Plane,
  home: Home,
  repeat: Repeat,
  tag: Tag,
  briefcase: Briefcase,
  laptop: Laptop,
  "building-2": Building2,
  wallet: Wallet,
  gift: Gift,
  coffee: Coffee,
  dumbbell: Dumbbell,
  music: Music,
  "book-open": BookOpen,
  fuel: Fuel,
  shield: Shield,
  zap: Zap,
  coins: Coins,
};

export function CategoryIconGlyph({
  icon,
  className = "h-4 w-4",
  strokeWidth = 1.85,
}: {
  icon: CategoryIconKey;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = ICON_MAP[icon] ?? Tag;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}

export function CategoryBadge({
  category,
  icon,
  color,
  size = "md",
}: {
  category?: Category;
  icon?: CategoryIconKey;
  color?: CategoryColorKey;
  size?: "sm" | "md" | "lg";
}) {
  const resolvedIcon = icon ?? category?.icon ?? "tag";
  const resolvedColor = getCategoryColor(color ?? category?.color ?? "slate");

  const sizeClass =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : "h-10 w-10 rounded-xl";

  const glyphSize =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-5 w-5" : "h-[18px] w-[18px]";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${sizeClass} ${resolvedColor.bgClass} ${resolvedColor.textClass}`}
    >
      <CategoryIconGlyph icon={resolvedIcon} className={glyphSize} />
    </span>
  );
}
