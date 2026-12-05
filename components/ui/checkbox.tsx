"use client"

import * as React from "react"
import { Checkbox as CheckboxPrimitive } from "@radix-ui/react-checkbox"
import { cva, type VariantProps } from "@/lib/cva"
import { cn } from "@/lib/utils"

const checkboxVariants = cva(
  "inline-flex items-center justify-center rounded-sm border-border text-primary-foreground bg-transparent shadow ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default: "shadow",
      },
      size: {
        default: "h-4 w-4",
        sm: "h-3 w-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface CheckboxProps
  extends React.ComponentPropsWithoutRef<typeof CheckboxPrimitive>,
    VariantProps<typeof checkboxVariants> {
  indeterminate?: boolean
}

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive>,
  CheckboxProps
>(({ className, variant, size, indeterminate, checked, ...props }, ref) => (
  <CheckboxPrimitive
    ref={ref}
    checked={indeterminate ? "indeterminate" : checked}
    className={cn(checkboxVariants({ variant, size, className }))}
    {...props}
  />
))
Checkbox.displayName = "Checkbox"

export { Checkbox }
