"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
import { Input } from "@/components/ui/input";

type PasswordInputProps = {
  id: string;
  name: string;
  value: string;
  autoComplete: string;
  invalid?: boolean;
  describedBy?: string;
  onBlur: () => void;
  onChange: (value: string) => void;
};

export function PasswordInput({
  id,
  name,
  value,
  autoComplete,
  invalid,
  describedBy,
  onBlur,
  onChange,
}: PasswordInputProps) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-full ps-5 pe-14"
      />
      <motion.button
        type="button"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        onClick={() => setShow((v) => !v)}
        whileHover={{ backgroundColor: "rgba(127,127,127,0.12)" }}
        whileTap={{ scale: 0.9 }}
        className="absolute end-1 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </motion.button>
    </div>
  );
}
