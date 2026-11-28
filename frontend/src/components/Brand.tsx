import { Link } from "react-router-dom";
import logo from "../assets/logo.svg";
import { cn } from "../utils/cn";

export function Brand({
  to = "/",
  variant = "dark",
  size = "md",
  className,
}: {
  to?: string;
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClasses = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";
  const textClasses = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";
  return (
    <Link
      to={to}
      className={cn("inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4", className)}
      aria-label="Salama Access home"
    >
      <img src={logo} alt="" className={cn("shrink-0 rounded-xl", sizeClasses)} />
      <span className={cn("font-bold tracking-tight", textClasses, variant === "light" ? "text-white" : "text-slate-950")}>
        Salama Access
      </span>
    </Link>
  );
}
