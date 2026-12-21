"use client";
import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface AppIconProps {
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({ className }) => {
  return (
    <div className={cn("relative size-16", className)}>
      <Image src="/favicon.svg" alt="Handigo" fill loading="lazy" />
    </div>
  );
};

export const AppIconWithText: React.FC<AppIconProps> = ({ className }) => {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Image src="/favicon.svg" alt="Handigo" width={32} height={32} />
      <span className="text-foreground font-heading font-semibold text-lg">
        Handigo
      </span>
    </div>
  );
};

export const AppIconWithTextSmall: React.FC<AppIconProps> = ({ className }) => {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Image src="/favicon.svg" alt="Handigo" width={24} height={24} />
      <span className="text-foreground font-heading font-semibold text-sm">
        Handigo
      </span>
    </div>
  );
};

export const AppIconWithTextLarge: React.FC<AppIconProps> = ({ className }) => {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Image src="/favicon.svg" alt="Handigo" width={48} height={48} />
      <span className="text-foreground font-heading font-semibold text-xl">
        Handigo
      </span>
    </div>
  );
};
