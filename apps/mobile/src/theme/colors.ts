export type ThemeMode = "light" | "dark";

/**
 * Which product tier this build is. The Enterprise APK ships with
 * com.finpa.enterprise.mobile, so we derive it from the native config at
 * runtime — this is more reliable than an EXPO_PUBLIC_* env var, which is
 * only inlined at JS bundle time and can silently default to "business".
 */
export const APP_TIER: "business" | "enterprise" = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Constants = require("expo-constants").default;
    const appConfig = Constants.expoConfig ?? Constants.manifest ?? {};
    const name = String(appConfig.name ?? "").toLowerCase();
    const pkg =
      String(appConfig.android?.package ?? "") +
      String(appConfig.ios?.bundleIdentifier ?? "");
    const id = name + " " + pkg;
    if (id.includes("enterprise")) return "enterprise";
  } catch {
    // fall through to env check
  }
  return process.env.EXPO_PUBLIC_APP_TIER === "enterprise" ? "enterprise" : "business";
})();

export type ThemeColors = {
  ink: string;
  inkSoft: string;
  inkCard: string;
  mist: string;
  mistMuted: string;
  sage: string;
  sageBright: string;
  teal: string;
  tealSoft: string;
  danger: string;
  income: string;
  line: string;
  overlay: string;
  /** LinearGradient stops (top → bottom) */
  gradient: [string, string, string];
  statusBar: "light" | "dark";
  iconBtnBg: string;
  modeActive: string;
  warnBg: string;
  warnBorder: string;
  overBg: string;
  overBorder: string;
  trackBg: string;
  chipActiveBg: string;
};

// FINPA Business: espresso/charcoal + amber/gold + emerald accents.
const businessDark: ThemeColors = {
  ink: "#130F0A",
  inkSoft: "#1E1710",
  inkCard: "#251C12",
  mist: "#FFF7E6",
  mistMuted: "#C9BCA2",
  sage: "#C9952C",
  sageBright: "#F2C14E",
  teal: "#0F8F65",
  tealSoft: "#18A979",
  danger: "#E26D5C",
  income: "#23C987",
  line: "rgba(242,193,78,0.16)",
  overlay: "rgba(19,15,10,0.76)",
  gradient: ["#2B1A08", "#130F0A", "#0D0A07"],
  statusBar: "light",
  iconBtnBg: "rgba(242,193,78,0.12)",
  modeActive: "rgba(242,193,78,0.24)",
  warnBg: "rgba(242,193,78,0.11)",
  warnBorder: "rgba(242,193,78,0.34)",
  overBg: "rgba(226,109,92,0.12)",
  overBorder: "rgba(226,109,92,0.35)",
  trackBg: "rgba(255,247,230,0.08)",
  chipActiveBg: "rgba(242,193,78,0.22)",
};

// FINPA Enterprise: deep emerald/forest ink + white + indigo/violet accents
// (identity distinct from Business charcoal/amber and FINPA navy/teal).
const enterpriseDark: ThemeColors = {
  ink: "#07130E",
  inkSoft: "#0E1F16",
  inkCard: "#14291D",
  mist: "#F3FFF9",
  mistMuted: "#A9C7B7",
  sage: "#34D399",
  sageBright: "#5EEAD4",
  teal: "#2DD4BF",
  tealSoft: "#14B8A6",
  danger: "#F87171",
  income: "#4ADE80",
  line: "rgba(94,234,212,0.18)",
  overlay: "rgba(7,19,14,0.78)",
  gradient: ["#0B2E1E", "#07130E", "#050C08"],
  statusBar: "light",
  iconBtnBg: "rgba(94,234,212,0.14)",
  modeActive: "rgba(52,211,153,0.26)",
  warnBg: "rgba(52,211,153,0.12)",
  warnBorder: "rgba(52,211,153,0.38)",
  overBg: "rgba(248,113,113,0.14)",
  overBorder: "rgba(248,113,113,0.4)",
  trackBg: "rgba(243,255,249,0.09)",
  chipActiveBg: "rgba(52,211,153,0.24)",
};

// Soft mint-paper light theme — sage accents, dark ink text.
const businessLight: ThemeColors = {
  ink: "#FFF8E8",
  inkSoft: "#F6E7C8",
  inkCard: "#FFFFFF",
  mist: "#21170B",
  mistMuted: "#715E3E",
  sage: "#B47A10",
  sageBright: "#A86500",
  teal: "#0F8F65",
  tealSoft: "#18A979",
  danger: "#B84635",
  income: "#087A53",
  line: "rgba(33,23,11,0.12)",
  overlay: "rgba(255,248,232,0.9)",
  gradient: ["#FFF0C8", "#FFF8E8", "#F2DFC0"],
  statusBar: "dark",
  iconBtnBg: "rgba(180,122,16,0.1)",
  modeActive: "rgba(180,122,16,0.16)",
  warnBg: "rgba(180,122,16,0.09)",
  warnBorder: "rgba(180,122,16,0.24)",
  overBg: "rgba(184,70,53,0.1)",
  overBorder: "rgba(184,70,53,0.28)",
  trackBg: "rgba(33,23,11,0.08)",
  chipActiveBg: "rgba(180,122,16,0.14)",
};

// Enterprise light: cool mint paper with emerald text.
const enterpriseLight: ThemeColors = {
  ink: "#F4FBF7",
  inkSoft: "#DCEFE4",
  inkCard: "#FFFFFF",
  mist: "#0C2B1C",
  mistMuted: "#3E6A53",
  sage: "#0F8F65",
  sageBright: "#0A7A53",
  teal: "#0F766E",
  tealSoft: "#0D9488",
  danger: "#B84635",
  income: "#087A53",
  line: "rgba(12,43,28,0.12)",
  overlay: "rgba(244,251,247,0.9)",
  gradient: ["#DFF3E7", "#F4FBF7", "#D6EADF"],
  statusBar: "dark",
  iconBtnBg: "rgba(15,143,101,0.1)",
  modeActive: "rgba(15,143,101,0.16)",
  warnBg: "rgba(15,143,101,0.09)",
  warnBorder: "rgba(15,143,101,0.24)",
  overBg: "rgba(184,70,53,0.1)",
  overBorder: "rgba(184,70,53,0.28)",
  trackBg: "rgba(12,43,28,0.08)",
  chipActiveBg: "rgba(15,143,101,0.14)",
};

export const darkColors: ThemeColors = APP_TIER === "enterprise" ? enterpriseDark : businessDark;
export const lightColors: ThemeColors = APP_TIER === "enterprise" ? enterpriseLight : businessLight;

/** @deprecated Prefer useTheme().colors — kept as dark default for boot screens */
export const colors = darkColors;
