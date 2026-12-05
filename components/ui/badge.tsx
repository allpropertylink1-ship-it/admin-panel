"use client"

import * as React from "react"
import { cva, type VariantProps } from "@/lib/cva"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground shadow",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground",
        outline: "text-foreground",
        success: "border-transparent bg-emerald-50 text-emerald-700",
        "success-outline":
          "border-emerald-200 bg-emerald-50/50 text-emerald-700",
        "destructive-outline":
          "border-red-200 bg-red-50/50 text-red-700",
        info: "border-transparent bg-blue-50 text-blue-700",
        "info-outline": "border-blue-200 bg-blue-50/50 text-blue-700",
        warning: "border-transparent bg-amber-50 text-amber-700",
        "warning-outline":
          "border-amber-200 bg-amber-50/50 text-amber-700",
      },
      size: {
        default: "h-8 px-2.5 py-0.5",
        sm: "h-7 px-2 py-0.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, size, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(badgeVariants({ variant, size, className }), className)}
      {...props}
    />
  )
)
Badge.displayName = "Badge"

export { Badge }
