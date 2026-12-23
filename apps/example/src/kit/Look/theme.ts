import { createContext, useContext } from "react";
import { useColorScheme } from "react-native";

export type GitbackColors = { background: string; text: string; accent: string; muted: string };

export type GitbackTheme = {
  colors?: Partial<GitbackColors>;
  fontFamily?: string;
  radius?: number;
};

export type ResolvedTheme = { colors: GitbackColors; fontFamily: string | undefined; radius: number; inset: string; isDark: boolean };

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
    isDark: scheme === "dark",
  };
}

export function useResolvedTheme(theme: GitbackTheme | undefined): ResolvedTheme {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return resolveTheme(theme, scheme);
}

const ThemeContext = createContext<ResolvedTheme | null>(null);

export const ThemeProvider = ThemeContext.Provider;

export function useTheme(): ResolvedTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme needs a GitbackProvider above it");
  return theme;
}

export const SHELL_PADDING = 8;
const MAX_ROW_RADIUS = 24;

export const wellRadius = (theme: ResolvedTheme) => theme.radius + SHELL_PADDING;
export const shellRadius = (theme: ResolvedTheme) => wellRadius(theme) + SHELL_PADDING;
export const rowRadius = (theme: ResolvedTheme) => Math.min(wellRadius(theme), MAX_ROW_RADIUS);
export const innerRadius = (theme: ResolvedTheme) => Math.max(theme.radius - 8, 6);
