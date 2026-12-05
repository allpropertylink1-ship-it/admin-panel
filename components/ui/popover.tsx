"use client"

import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { cva, type VariantProps } from "@/lib/cva"
import { cn } from "@/lib/utils"

const Popover = PopoverPrimitive.Root

export interface PopoverTriggerProps
  extends PopoverPrimitive.PopoverTriggerProps {}

const PopoverTrigger = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.PopoverTrigger>,
  PopoverTriggerProps
>(({ className, ...props }, ref) => (
  <PopoverPrimitive.PopoverTrigger
    ref={ref}
    className={cn("inline-flex items-center justify-center", className)}
    {...props}
  />
))
PopoverTrigger.displayName = "PopoverTrigger"

const popoverContentVariants = cva(
  "z-50 w-60 rounded-xl border border-border bg-card p-4 shadow-lg outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
)

export interface PopoverContentProps
  extends PopoverPrimitive.PopoverContentProps {}

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.PopoverContent>,
  PopoverContentProps
>(({ className, align = "start", ...props }, ref) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      className={cn(popoverContentVariants(), className)}
      {...props}
    />
  </PopoverPrimitive.Portal>
))
PopoverContent.displayName = "PopoverContent"

export { Popover, PopoverTrigger, PopoverContent }
