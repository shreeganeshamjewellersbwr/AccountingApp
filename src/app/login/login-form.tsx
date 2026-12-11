"use client";

import { useActionState, useRef, useState } from "react";
import { Delete } from "lucide-react";
import { Select, cn } from "@/components/ui";
import type { LoginUser } from "@/server/users";
import { login, type LoginState } from "./actions";

export function LoginForm({ users, next }: { users: LoginUser[]; next: string }) {
  const [pin, setPin] = useState("");
  const [state, action, pending] = useActionState<LoginState, FormData>(async (prev, fd) => {
    const res = await login(prev, fd);
    if (res?.error) setPin("");
    return res;
  }, undefined);
  const [userId, setUserId] = useState(String(users[0]?.id ?? ""));
  const formRef = useRef<HTMLFormElement>(null);

  function press(d: string) {
    setPin((p) => (p.length < 8 ? p + d : p));
  }

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="pin" value={pin} />
      <div>
        <label className="mb-1.5 block text-[13px] font-medium text-ink-2">Who is logging in?</label>
        <Select name="userId" value={userId} onChange={(e) => setUserId(e.target.value)}>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} {u.role === "owner" ? "· Owner" : "· Staff"}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label className="mb-1.5 block text-[13px] font-medium text-ink-2">PIN</label>
        <div className="flex h-14 items-center justify-center gap-3 rounded-2xl border border-line-strong bg-surface-2">
          {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "size-3 rounded-full transition-all",
                i < pin.length ? "scale-110 bg-brand" : "bg-ink/12 ring-1 ring-ink/10",
              )}
            />
          ))}
        </div>
        {/* keyboard entry on computers */}
        <input
          aria-label="PIN"
          inputMode="numeric"
          autoComplete="current-password"
          className="sr-only"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
        />
        {state?.error && <p className="mt-2 text-center text-[13px] text-danger">{state.error}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Key key={d} onClick={() => press(d)}>
            {d}
          </Key>
        ))}
        <Key onClick={() => setPin("")} subtle>
          <span className="text-[13px]">Clear</span>
        </Key>
        <Key onClick={() => press("0")}>0</Key>
        <Key onClick={() => setPin((p) => p.slice(0, -1))} subtle aria-label="Delete">
          <Delete className="size-5" />
        </Key>
      </div>

      <button
        type="submit"
        disabled={pending || pin.length < 4 || !userId}
        className="h-13 w-full rounded-2xl bg-brand text-[16px] font-semibold text-white shadow-[0_10px_24px_-12px_rgb(30_37_89/0.9)] transition-all hover:bg-brand-700 disabled:opacity-40"
      >
        {pending ? "Checking…" : "Log in"}
      </button>
    </form>
  );
}

function Key({
  children,
  onClick,
  subtle,
  ...rest
}: {
  children: React.ReactNode;
  onClick: () => void;
  subtle?: boolean;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "num flex h-14 items-center justify-center rounded-2xl text-[22px] font-medium transition-all active:scale-95",
        subtle ? "text-muted hover:bg-ink/5" : "border border-line bg-surface-2 text-ink hover:border-line-strong hover:bg-surface",
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
