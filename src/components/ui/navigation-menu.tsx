"use client";

import * as React from "react";
import * as NavMenu from "@radix-ui/react-navigation-menu";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const NavigationMenu = React.forwardRef<
  React.ElementRef<typeof NavMenu.Root>,
  React.ComponentPropsWithoutRef<typeof NavMenu.Root> & {
    /** Render the dropdown viewport above the bar when pinned near the bottom. */
    openUp?: boolean;
    viewportClassName?: string;
  }
>(({ className, children, openUp = false, viewportClassName, ...props }, ref) => (
  <NavMenu.Root
    ref={ref}
    className={cn("relative z-20 flex max-w-max items-center justify-center", className)}
    {...props}
  >
    {children}
    <NavigationMenuViewport openUp={openUp} className={viewportClassName} />
  </NavMenu.Root>
));
NavigationMenu.displayName = "NavigationMenu";

export const NavigationMenuList = React.forwardRef<
  React.ElementRef<typeof NavMenu.List>,
  React.ComponentPropsWithoutRef<typeof NavMenu.List>
>(({ className, ...props }, ref) => (
  <NavMenu.List
    ref={ref}
    className={cn("flex list-none items-center justify-center gap-1", className)}
    {...props}
  />
));
NavigationMenuList.displayName = "NavigationMenuList";

export const NavigationMenuItem = NavMenu.Item;

export const NavigationMenuTrigger = React.forwardRef<
  React.ElementRef<typeof NavMenu.Trigger>,
  React.ComponentPropsWithoutRef<typeof NavMenu.Trigger>
>(({ className, children, ...props }, ref) => (
  <NavMenu.Trigger
    ref={ref}
    className={cn(
      "group inline-flex h-9 items-center justify-center gap-1 rounded-xl px-3 text-xs font-medium transition-colors focus:outline-none disabled:pointer-events-none disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
    <ChevronDown
      className="h-3 w-3 opacity-70 transition-transform duration-200 group-data-[state=open]:rotate-180"
      aria-hidden="true"
    />
  </NavMenu.Trigger>
));
NavigationMenuTrigger.displayName = "NavigationMenuTrigger";

export const NavigationMenuContent = React.forwardRef<
  React.ElementRef<typeof NavMenu.Content>,
  React.ComponentPropsWithoutRef<typeof NavMenu.Content>
>(({ className, ...props }, ref) => (
  <NavMenu.Content
    ref={ref}
    className={cn("w-full md:w-auto", className)}
    {...props}
  />
));
NavigationMenuContent.displayName = "NavigationMenuContent";

export const NavigationMenuLink = NavMenu.Link;

export const NavigationMenuViewport = React.forwardRef<
  React.ElementRef<typeof NavMenu.Viewport>,
  React.ComponentPropsWithoutRef<typeof NavMenu.Viewport> & {
    openUp?: boolean;
  }
>(({ className, openUp = false, ...props }, ref) => (
  <div
    className={cn(
      "absolute left-1/2 flex -translate-x-1/2 justify-center",
      openUp ? "bottom-full mb-2" : "top-full mt-2"
    )}
  >
    <NavMenu.Viewport
      ref={ref}
      className={cn(
        "relative h-[var(--radix-navigation-menu-viewport-height)] w-full overflow-hidden rounded-2xl border shadow-2xl transition-[width,height] duration-200 md:w-[var(--radix-navigation-menu-viewport-width)]",
        className
      )}
      {...props}
    />
  </div>
));
NavigationMenuViewport.displayName = "NavigationMenuViewport";
