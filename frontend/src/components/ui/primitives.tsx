"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "bg-[#6366F1] text-white shadow-sm hover:bg-[#4F46E5]",
        accent:
          "bg-[#059669] text-white shadow-sm hover:bg-[#047857]",
        secondary:
          "bg-[#EBEFF9] text-[#312E81] hover:bg-[#E0E7FF]",
        outline:
          "border border-[#C7D2FE] bg-white text-[#312E81] hover:bg-[#F5F3FF]",
        ghost:
          "text-[#312E81] hover:bg-[#EBEFF9]",
        destructive:
          "bg-[#DC2626] text-white shadow-sm hover:bg-[#B91C1C]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3 text-xs",
        lg: "h-11 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#E0E7FF] bg-white text-[#312E81] shadow-[0_2px_8px_rgba(49,46,129,0.06)]",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1 border-b border-[#EEF2FF] px-6 py-4", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn("font-heading text-xl font-semibold text-[#312E81]", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6", className)} {...props} />;
}

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border",
  {
    variants: {
      tone: {
        indigo: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]",
        emerald: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
        amber: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
        rose: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
        slate: "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]",
      },
    },
    defaultVariants: {
      tone: "indigo",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, className }))} {...props} />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "w-full min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-base text-[#1E1B4B] placeholder:text-[#64748B] transition-colors focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 disabled:bg-[#F8FAFC] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "w-full min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-base text-[#1E1B4B] transition-colors focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 disabled:bg-[#F8FAFC] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full min-h-[92px] rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-base text-[#1E1B4B] placeholder:text-[#64748B] transition-colors focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-semibold text-[#312E81]"
      >
        {label}
        {required && (
          <span className="ml-1 text-[#DC2626]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-[#475569]">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-[#DC2626]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
