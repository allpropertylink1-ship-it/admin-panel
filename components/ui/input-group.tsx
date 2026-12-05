"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface InputGroupProps
  extends React.HTMLAttributes<HTMLDivElement> {}

const InputGroup = React.forwardRef<HTMLDivElement, InputGroupProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-center gap-1", className)}
      {...props}
    />
  )
)
InputGroup.displayName = "InputGroup"

export interface InputGroupAddonProps
  extends React.HTMLAttributes<HTMLSpanElement> {}

interface InputGroupAddonPropsWithAlign extends InputGroupAddonProps {
  align?: "start" | "end" | "inline-start" | "inline-end"
}

const InputGroupAddon = React.forwardRef<
  HTMLSpanElement,
  InputGroupAddonPropsWithAlign
>(({ className, align, ...props }, ref) => {
  return (
    <span
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-3 px-3 text-muted-foreground",
        align === "inline-start" && "rounded-l-md border-r-0",
        align === "inline-end" && "rounded-r-md border-l-0",
        className
      )}
      {...props}
    />
  )
})
InputGroupAddon.displayName = "InputGroupAddon"

export interface InputGroupInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const InputGroupInput = React.forwardRef<
  HTMLInputElement,
  InputGroupInputProps
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
))
InputGroupInput.displayName = "InputGroupInput"

export interface InputGroupButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

interface InputGroupButtonPropsWithSize extends InputGroupButtonProps {
  size?: "default" | "sm" | "icon-xs"
}

const InputGroupButton = React.forwardRef<
  HTMLButtonElement,
  InputGroupButtonPropsWithSize
>(({ className, size = "default", ...props }, ref) => {
  const sizeClass =
    size === "icon-xs" ? "h-6 w-6 p-0" : "h-10 px-3"
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-md border border-input bg-transparent px-3 py-1 text-sm font-medium shadow-sm hover:bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
        size === "default" && "rounded-r-md border-l-0",
        sizeClass,
        className
      )}
      {...props}
    />
  )
})
InputGroupButton.displayName = "InputGroupButton"

export {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupButton,
}
