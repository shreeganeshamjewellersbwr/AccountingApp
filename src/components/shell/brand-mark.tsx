/* eslint-disable @next/next/no-img-element -- a small static logo; next/image adds nothing here */

/** the shop's SGJ monogram (from the logo), shown in the sidebar, top bar and login */
export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/brand/sgj-mark.png"
      alt="SGJ"
      width={size}
      height={size}
      className="shrink-0 rounded-xl shadow-[0_6px_16px_-8px_rgb(16_16_42/0.8)] ring-1 ring-[#10102a]/10"
      style={{ width: size, height: size }}
    />
  );
}

/** the full logo for the login screen */
export function BrandLogo({ size = 200 }: { size?: number }) {
  return (
    <img
      src="/brand/sgj-logo.png"
      alt="SGJ · Shree Ganesham Jewellers"
      width={size}
      height={size}
      className="rounded-[28px]"
      style={{ width: size, height: size }}
    />
  );
}
