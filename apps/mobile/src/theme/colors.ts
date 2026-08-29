export type ThemeMode = "light" | "dark";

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

export const darkColors: ThemeColors = {
  // FINPA Business: espresso/charcoal + amber/gold + emerald accents.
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

/** Soft mint-paper light theme — sage accents, dark ink text (not purple/cream defaults). */
export const lightColors: ThemeColors = {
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

/** @deprecated Prefer useTheme().colors — kept as dark default for boot screens */
export const colors = darkColors;
