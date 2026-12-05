"use client"

import * as React from "react"
import * as SeparatorPrimitive from "@radix-ui/react-separator"
import { cva, type VariantProps } from "@/lib/cva"
import { cn } from "@/lib/utils"

const separatorVariants = cva(
  "mx-1 h-[1px] w-full bg-border",
  {
    variants: {
      orient: {
        horizontal: "mx-1 h-[1px] w-full",
        vertical: "w-[1px] h-full my-auto",
      },
      sepClass: {
        default: "",
        dashed: "border-dashed",
      },
    },
    defaultVariants: {
      orient: "horizontal",
      sepClass: "default",
    },
  }
)

export interface SeparatorProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>,
    "orientation"
  >,
    VariantProps<typeof separatorVariants> {
  className?: string
  orient?: "horizontal" | "vertical"
}

const Separator = React.forwardRef<
  React.ElementRef<typeof SeparatorPrimitive.Root>,
  SeparatorProps
>(({ className, orient, sepClass, ...props }, ref) => (
  <SeparatorPrimitive.Root
    ref={ref}
    decorative
    orientation={orient ?? "horizontal"}
    className={cn(
      separatorVariants({ orient, sepClass }),
      className
    )}
    {...props}
  />
))
Separator.displayName = "Separator"

export { Separator }
