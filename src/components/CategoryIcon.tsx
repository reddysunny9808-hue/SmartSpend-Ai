import React from "react";
import {
  Award,
  Briefcase,
  GraduationCap,
  HeartPulse,
  Laptop,
  Receipt,
  ShoppingBag,
  Tag,
  TrainFront,
  Utensils,
  Wallet,
} from "lucide-react";
import type { Category } from "../types/finance";

interface CategoryIconProps {
  category: Category;
  className?: string;
}

export function CategoryIcon({ category, className = "h-4 w-4" }: CategoryIconProps) {
  switch (category) {
    case "food":
      return <Utensils className={className} aria-hidden="true" />;
    case "travel":
      return <TrainFront className={className} aria-hidden="true" />;
    case "shopping":
      return <ShoppingBag className={className} aria-hidden="true" />;
    case "education":
      return <GraduationCap className={className} aria-hidden="true" />;
    case "bills":
      return <Receipt className={className} aria-hidden="true" />;
    case "health":
      return <HeartPulse className={className} aria-hidden="true" />;
    case "salary":
      return <Briefcase className={className} aria-hidden="true" />;
    case "freelance":
      return <Laptop className={className} aria-hidden="true" />;
    case "stipend":
      return <Award className={className} aria-hidden="true" />;
    default:
      return category === "other" ? (
        <Tag className={className} aria-hidden="true" />
      ) : (
        <Wallet className={className} aria-hidden="true" />
      );
  }
}
