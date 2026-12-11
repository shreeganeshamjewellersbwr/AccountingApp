"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Delete } from "lucide-react";
import { Select, cn } from "@/components/ui";
import { PIN_LENGTH } from "@/lib/pin-rules";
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
  const submitRef = useRef<HTMLButtonElement>(null);

  // which on-screen key to light up while its keyboard key is pressed
  const [lit, setLit] = useState<string | null>(null);

  function press(d: string) {
    setPin((p) => (p.length < PIN_LENGTH ? p + d : p));
  }

  // The 4th digit logs in by itself (extra key presses are ignored, so they cannot spoil the PIN).
  // Clicking the real button keeps its disabled state: nothing happens while already checking.
  useEffect(() => {
    if (pin.length === PIN_LENGTH) submitRef.current?.click();
  }, [pin]);

  // Laptops: the keyboard always types the PIN, wherever the focus is (after clicking a key,
  // the name list or empty space too). Digits/numpad type, Backspace deletes, Esc clears, Enter logs in.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flash = (k: string) => {
      setLit(k);
      clearTimeout(timer);
      timer = setTimeout(() => setLit(null), 140);
    };
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setPin((p) => (p.length < PIN_LENGTH ? p + e.key : p));
        flash(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setPin((p) => p.slice(0, -1));
        flash("del");
      } else if (e.key === "Escape") {
        setPin("");
        flash("clear");
      } else if (e.key === "Enter") {
        e.preventDefault();
        // clicking the real button respects its disabled state (PIN too short, already checking)
        submitRef.current?.click();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, []);

  return (
    <form ref={formRef} action={action} className="space-y-4 [@media(max-height:700px)]:space-y-3">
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
        <div
          role="status"
          aria-label={`${pin.length} digits entered`}
          className="flex h-14 items-center justify-center gap-3 rounded-2xl [@media(max-height:700px)]:h-12 border border-line-strong bg-surface-2">
          {Array.from({ length: PIN_LENGTH }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "size-3 rounded-full transition-all",
                i < pin.length ? "scale-110 bg-brand" : "bg-ink/12 ring-1 ring-ink/10",
              )}
            />
          ))}
        </div>
        {/* only on computers with a mouse/keyboard */}
        <p className="mt-1.5 hidden text-center text-[12px] text-muted [@media(hover:hover)]:block">
          You can also type your 4-digit PIN on the keyboard
        </p>
        {state?.error && <p className="mt-2 text-center text-[13px] text-danger">{state.error}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Key key={d} onClick={() => press(d)} lit={lit === d}>
            {d}
          </Key>
        ))}
        <Key onClick={() => setPin("")} subtle lit={lit === "clear"}>
          <span className="text-[13px]">Clear</span>
        </Key>
        <Key onClick={() => press("0")} lit={lit === "0"}>
          0
        </Key>
        <Key onClick={() => setPin((p) => p.slice(0, -1))} subtle lit={lit === "del"} aria-label="Delete">
          <Delete className="size-5" />
        </Key>
      </div>

      <button
        ref={submitRef}
        type="submit"
        disabled={pending || pin.length !== PIN_LENGTH || !userId}
        className="h-13 w-full rounded-2xl [@media(max-height:700px)]:h-12 bg-brand text-[16px] font-semibold text-white shadow-[0_10px_24px_-12px_rgb(30_37_89/0.9)] transition-all hover:bg-brand-700 disabled:opacity-40"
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
  lit,
  ...rest
}: {
  children: React.ReactNode;
  onClick: () => void;
  subtle?: boolean;
  lit?: boolean;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "num flex h-14 items-center justify-center rounded-2xl [@media(max-height:740px)]:h-12 text-[22px] font-medium transition-all active:scale-95",
        subtle ? "text-muted hover:bg-ink/5" : "border border-line bg-surface-2 text-ink hover:border-line-strong hover:bg-surface",
        lit && "scale-95 border-brand bg-brand-50 text-brand",
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
