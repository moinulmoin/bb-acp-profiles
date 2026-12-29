import { useId, type ComponentProps, type ReactNode } from "react";
import { experimental_Icon as Icon } from "@get-bb/plugin-sdk/app";
import type { AgentKind } from "../schema.js";
import { AGENT_ICONS } from "./agent-icons.js";
import type { StatusTone } from "./state.js";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const BUTTON_VARIANTS = {
  primary: "bg-foreground text-background hover:bg-foreground/90",
  outline: "border border-input bg-transparent text-foreground hover:bg-state-hover",
  ghost: "text-muted-foreground hover:bg-state-hover hover:text-foreground",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
};

export function buttonClass(
  variant: keyof typeof BUTTON_VARIANTS = "outline",
  className?: string,
): string {
  return cx(
    "inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
    BUTTON_VARIANTS[variant],
    className,
  );
}

export function Button({
  variant,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof BUTTON_VARIANTS }) {
  return <button type="button" {...props} className={buttonClass(variant, className)} />;
}

export function IconButton({
  icon,
  label,
  spinning,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  icon: string;
  label: string;
  spinning?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={cx(
        "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-state-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 max-md:pointer-coarse:size-9",
        className,
      )}
    >
      <Icon
        name={icon}
        aria-hidden
        className={cx("size-4", spinning && "animate-spin motion-reduce:animate-none")}
      />
    </button>
  );
}

const DOT_TONES: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-destructive",
  off: "border border-muted-foreground",
};

export function StatusDot({ tone }: { tone: StatusTone }) {
  return <span aria-hidden className={cx("size-1.5 shrink-0 rounded-full", DOT_TONES[tone])} />;
}

const PILL_TONES: Record<StatusTone, string> = {
  success: "text-success-foreground",
  warning: "text-warning-text",
  error: "text-destructive-text",
  off: "text-muted-foreground",
};

export function StatusPill({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full border border-border px-2 text-xs font-medium",
        PILL_TONES[tone],
      )}
    >
      <StatusDot tone={tone} />
      {label}
    </span>
  );
}

export function AgentMark({ agent, className }: { agent: AgentKind; className?: string }) {
  const IconMark = AGENT_ICONS[agent];
  return (
    <span
      aria-hidden
      className={cx(
        "flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-foreground",
        className,
      )}
    >
      <IconMark className="size-3.5" />
    </span>
  );
}

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {description ? (
        <p className="mt-0.5 text-xs leading-snug text-subtle-foreground">{description}</p>
      ) : null}
      <div className="mt-3 divide-y divide-border border-y border-border">{children}</div>
    </section>
  );
}

interface FieldControlProps {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
}

/** Label and description on the left, control on the right; stacks when the pane is narrow. */
export function Field({
  label,
  description,
  error,
  group,
  children,
}: {
  label: string;
  description?: ReactNode;
  error?: string;
  /** The control is static text or several inputs that carry their own labels. */
  group?: boolean;
  children: (control: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-x-8 gap-y-2 py-3.5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="min-w-0">
        {group ? (
          <span className="text-sm text-foreground">{label}</span>
        ) : (
          <label htmlFor={id} className="text-sm text-foreground">
            {label}
          </label>
        )}
        {description ? (
          <p id={descriptionId} className="mt-0.5 text-xs leading-snug text-subtle-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <div className="min-w-0 space-y-1.5">
        {children({
          id,
          "aria-describedby":
            cx(description ? descriptionId : null, error ? errorId : null) || undefined,
          "aria-invalid": error ? true : undefined,
        })}
        {error ? (
          <p id={errorId} className="text-xs text-destructive-text">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const CONTROL_CLASS =
  "h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground placeholder:text-subtle-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive max-md:pointer-coarse:h-10";

export function TextInput({ mono, className, ...props }: ComponentProps<"input"> & { mono?: boolean }) {
  return (
    <input
      type="text"
      autoComplete="off"
      {...(mono ? { spellCheck: false, autoCapitalize: "off", autoCorrect: "off" } : {})}
      {...props}
      className={cx(CONTROL_CLASS, mono && "font-mono text-xs", className)}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select
        {...props}
        className={cx(CONTROL_CLASS, "cursor-pointer appearance-none bg-background pr-8", className)}
      />
      <Icon
        name="ChevronDown"
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap gap-0.5 rounded-md bg-muted p-0.5"
    >
      {options.map((option) => (
        <label
          key={option.value}
          className="relative cursor-pointer rounded-sm px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-xs has-focus-visible:ring-1 has-focus-visible:ring-ring"
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  ...props
}: Omit<ComponentProps<"button">, "onChange" | "children"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      {...props}
      onClick={() => onChange(!checked)}
      className={cx(
        "inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full border shadow-xs transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "border-transparent bg-foreground" : "border-input bg-muted",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "size-3 rounded-full transition-transform duration-150 motion-reduce:transition-none",
          checked ? "translate-x-3 bg-background" : "translate-x-0.5 bg-muted-foreground",
        )}
      />
    </button>
  );
}

export function ToggleField({
  label,
  description,
  mechanism,
  checked,
  onChange,
}: {
  label: string;
  description: ReactNode;
  /** The CLI flag or variable this switch controls. */
  mechanism?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer text-sm text-foreground">
          {label}
        </label>
        <p id={`${id}-description`} className="mt-0.5 text-xs leading-snug text-subtle-foreground">
          {description}
          {mechanism ? (
            <code className="ml-1.5 font-mono text-2xs break-all text-muted-foreground">
              {mechanism}
            </code>
          ) : null}
        </p>
      </div>
      <span className="flex h-5 shrink-0 items-center">
        <Switch
          id={id}
          aria-describedby={`${id}-description`}
          checked={checked}
          onChange={onChange}
        />
      </span>
    </div>
  );
}

export function PageMessage({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 py-16 text-center">
      <h1 className="text-sm font-medium text-foreground">{title}</h1>
      {children ? <p className="max-w-sm text-sm text-muted-foreground">{children}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
