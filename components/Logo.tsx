const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The Ploceus app mark. */
export function Logo({
  size = 32,
}: {
  size?: number;
  color?: string;
  glyph?: string;
}) {
  return (
    <img
      src={`${BASE}/logo.png`}
      width={size}
      height={size}
      alt="Ploceus"
      draggable={false}
      style={{
        display: "block",
        flex: "0 0 auto",
        width: size,
        height: size,
        objectFit: "contain",
        userSelect: "none",
      }}
    />
  );
}
