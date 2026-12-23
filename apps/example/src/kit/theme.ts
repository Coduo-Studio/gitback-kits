import { useColorScheme } from "react-native";

export type GitbackColors = { background: string; text: string; accent: string; muted: string };

export type GitbackTheme = {
  colors?: Partial<GitbackColors>;
  fontFamily?: string;
  radius?: number;
};

export type ResolvedTheme = { colors: GitbackColors; fontFamily: string | undefined; radius: number; inset: string };

export const SYSTEM_COLORS = {
  light: { background: "#ffffff", text: "#111827", accent: "#2563eb", muted: "#6b7280" },
  dark: { background: "#111827", text: "#f9fafb", accent: "#60a5fa", muted: "#9ca3af" },
} as const satisfies Record<"light" | "dark", GitbackColors>;

export const DEFAULT_RADIUS = 22;

export const INSET = { light: "rgba(0, 0, 0, 0.06)", dark: "rgba(0, 0, 0, 0.45)" } as const;

export function resolveTheme(theme: GitbackTheme | undefined, scheme: "light" | "dark"): ResolvedTheme {
  return {
    colors: { ...SYSTEM_COLORS[scheme], ...theme?.colors },
    fontFamily: theme?.fontFamily,
    radius: theme?.radius ?? DEFAULT_RADIUS,
    inset: INSET[scheme],
  };
}

export function useResolvedTheme(theme: GitbackTheme | undefined): ResolvedTheme {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return resolveTheme(theme, scheme);
}
