"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Minus, Plus } from "lucide-react"

interface NumericInputProps extends Omit<React.ComponentProps<"input">, "type" | "onChange" | "value"> {
  value: string | number
  onValueChange?: (value: string) => void
  min?: number
  max?: number
  step?: number
  stepper?: boolean
  allowDecimal?: boolean
}

function NumericInput({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  stepper = false,
  allowDecimal = false,
  className,
  ...props
}: NumericInputProps) {
  const clampValue = (val: string | number): string => {
    const str = String(val ?? "")
    if (str === "" || str === "-") return str
    const num = allowDecimal ? parseFloat(str) : parseInt(str, 10)
    if (isNaN(num)) return str
    if (min !== undefined && num < min) return String(min)
    if (max !== undefined && num > max) return String(max)
    return str
  }

  const [localValue, setLocalValue] = React.useState(() => clampValue(value))

  const editingRef = React.useRef(false)

  React.useEffect(() => {
    if (editingRef.current) return
    setLocalValue(String(value ?? ""))
  }, [value])

  const sanitize = (raw: string): string => {
    if (raw === "") return raw

    if (min !== undefined && min >= 0) {
      raw = raw.replace(/-/g, "")
      if (raw === "") return ""
    }

    if (raw === "-") return raw

    if (allowDecimal && (raw.endsWith(".") || raw === "0.")) return raw

    let cleaned = raw
    if (allowDecimal) {
      cleaned = raw.replace(/[^0-9.\-]/g, "")
      const parts = cleaned.split(".")
      if (parts.length > 2) {
        cleaned = parts[0] + "." + parts.slice(1).join("")
      }
    } else {
      cleaned = raw.replace(/[^0-9\-]/g, "")
    }

    if (cleaned.indexOf("-") > 0) {
      cleaned = cleaned.replace(/-/g, "")
    }

    return cleaned
  }

  const clamp = (val: string): string => {
    if (val === "" || val === "-" || val === "." || val === "-.") return val
    const num = allowDecimal ? parseFloat(val) : parseInt(val, 10)
    if (isNaN(num)) return ""
    if (min !== undefined && num < min) return String(min)
    if (max !== undefined && num > max) return String(max)
    return val
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    const sanitized = sanitize(raw)
    setLocalValue(sanitized)
    onValueChange?.(sanitized)
  }

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    editingRef.current = true
    props.onFocus?.(e)
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    editingRef.current = false

    let final = localValue.trim()

    if (final === "" || final === "-" || final === ".") {
      setLocalValue("")
      onValueChange?.("")
      props.onBlur?.(e)
      return
    }

    const num = allowDecimal ? parseFloat(final) : parseInt(final, 10)
    if (isNaN(num)) {
      setLocalValue("")
      onValueChange?.("")
      props.onBlur?.(e)
      return
    }

    let clamped = allowDecimal ? num : Math.floor(num)
    if (min !== undefined && clamped < min) clamped = min
    if (max !== undefined && clamped > max) clamped = max
    const str = String(clamped)
    setLocalValue(str)
    onValueChange?.(str)
    props.onBlur?.(e)
  }

  const isOutOfRange = React.useMemo(() => {
    if (localValue === "" || localValue === "-") return false
    const num = allowDecimal ? parseFloat(localValue) : parseInt(localValue, 10)
    if (isNaN(num)) return false
    if (min !== undefined && num < min) return true
    if (max !== undefined && num > max) return true
    return false
  }, [localValue, min, max, allowDecimal])

  const handleStep = (direction: 1 | -1) => {
    const current = allowDecimal ? parseFloat(localValue) : parseInt(localValue, 10)
    const base = isNaN(current) ? 0 : current
    let next = allowDecimal
      ? Math.round((base + direction * step) * 1000) / 1000
      : Math.floor(base + direction * step)
    if (min !== undefined && next < min) next = min
    if (max !== undefined && next > max) next = max
    const str = String(next)
    setLocalValue(str)
    onValueChange?.(str)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp") {
      e.preventDefault()
      handleStep(1)
    } else if (e.key === "ArrowDown") {
      e.preventDefault()
      handleStep(-1)
    }
    props.onKeyDown?.(e)
  }

  if (stepper) {
    return (
      <div className={cn("flex items-center", className)}>
        <button
          type="button"
          onClick={() => handleStep(-1)}
          className="flex items-center justify-center w-8 h-full rounded-l-md border border-r-0 border-input bg-muted/30 hover:bg-muted/60 transition-colors disabled:opacity-50 disabled:pointer-events-none"
          disabled={props.disabled || (min !== undefined && (parseFloat(localValue) || 0) <= min)}
          tabIndex={-1}
        >
          <Minus size={12} className="text-muted-foreground" />
        </button>
        <input
          {...props}
          type="text"
          inputMode={allowDecimal ? "decimal" : "numeric"}
          value={localValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className={cn(
            "h-9 w-full min-w-0 border border-input bg-transparent px-2 py-1 text-center text-base shadow-xs transition-[color,box-shadow] outline-none md:text-sm",
            "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
            "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
            "dark:bg-input/30 placeholder:text-muted-foreground",
            isOutOfRange && "border-destructive text-destructive focus-visible:border-destructive focus-visible:ring-destructive/30"
          )}
        />
        <button
          type="button"
          onClick={() => handleStep(1)}
          className="flex items-center justify-center w-8 h-full rounded-r-md border border-l-0 border-input bg-muted/30 hover:bg-muted/60 transition-colors disabled:opacity-50 disabled:pointer-events-none"
          disabled={props.disabled || (max !== undefined && (parseFloat(localValue) || 0) >= max)}
          tabIndex={-1}
        >
          <Plus size={12} className="text-muted-foreground" />
        </button>
      </div>
    )
  }

  return (
    <input
      {...props}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      value={localValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        isOutOfRange && "border-destructive text-destructive focus-visible:border-destructive focus-visible:ring-destructive/30",
        className
      )}
    />
  )
}

export { NumericInput }
