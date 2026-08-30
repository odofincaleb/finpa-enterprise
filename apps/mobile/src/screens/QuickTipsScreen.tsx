import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { ArrowLeft } from "lucide-react-native";
import { useTheme } from "../context/ThemeContext";
import { APP_TIER, type ThemeColors } from "../theme/colors";

type TipBlock = {
  title: string;
  examples: string[];
  note?: string;
};

// Shared phrases every tier understands.
const CORE_TIPS: TipBlock[] = [
  {
    title: "Record a sale",
    examples: [
      "Sold 5 shirts ₦75,000 POS",
      "Sold bread 2500 cash",
      "Sale ₦12,000 transfer",
    ],
    note: "Amount + what you sold. Add POS, cash, transfer, or credit.",
  },
  {
    title: "Record an expense",
    examples: [
      "Paid rent ₦250,000",
      "Paid transport 3500",
      "Inventory 48000 transfer",
    ],
  },
  {
    title: "Debtors",
    examples: [
      "Add a customer who still owes you, then record partial payments until the balance is zero.",
    ],
  },
];

// Enterprise-only phrases (inventory, branches, purchase orders, invoices, portal).
const ENTERPRISE_TIPS: TipBlock[] = [
  {
    title: "Inventory — receive stock",
    examples: [
      "Received 50 exercise books",
      "Bought 20 cartons of oil",
      "Restock 100 notebooks",
    ],
    note: "New items are added automatically. Sales reduce stock automatically.",
  },
  {
    title: "Inventory — check stock",
    examples: [
      "How many exercise books left?",
      "What's my stock for rice?",
      "What's low on stock?",
    ],
    note: "Low-stock alerts tell you what to reorder and how many.",
  },
  {
    title: "Purchase orders",
    examples: [
      "Order 50 bags of rice from Dangote",
      "Order 20 cartons of oil from Zenith",
    ],
    note: "Creates a supplier (if new) and a purchase order. When the goods arrive, mark the PO line as received in the portal — stock updates automatically.",
  },
  {
    title: "Branches",
    examples: [
      "Add a branch (e.g. Lekki, Ikeja) in the Branches screen.",
      "Transfer stock between branches — Main 100 → Lekki 30.",
    ],
    note: "Sales and expenses can be recorded per branch; the owner still sees one consolidated view.",
  },
  {
    title: "Invoices",
    examples: [
      "Create an invoice from any sale record in the web portal.",
      "Mark an invoice paid / partially paid — status rolls sent → partial → paid.",
    ],
    note: "Open the invoice in your browser and print or save as PDF to email your customer.",
  },
  {
    title: "Web portal & reports",
    examples: [
      "Open https://finpa-business.fideantech.com/portal on any laptop.",
      "Check today / week / month profit, branch comparison, and top items.",
      "Export daily, weekly, and monthly reports as CSV.",
    ],
    note: "Bulk import debtors from CSV: download the template on the Debtors page, fill it in, upload.",
  },
];

export function QuickTipsScreen() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isEnterprise = APP_TIER === "enterprise";
  const tips = isEnterprise ? [...CORE_TIPS, ...ENTERPRISE_TIPS] : CORE_TIPS;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <ArrowLeft size={20} color={colors.mist} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.title}>Quick tips</Text>
        <Text style={styles.lead}>
          {isEnterprise
            ? "Short phrases FINPA Enterprise understands — record sales, expenses, stock, and orders by chat; manage the rest in the web portal."
            : "Short phrases FINPA Business understands when you record a sale or expense."}
        </Text>

        {isEnterprise ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>✨ ENTERPRISE FEATURES INCLUDED</Text>
          </View>
        ) : null}

        {tips.map((block) => (
          <View key={block.title} style={styles.block}>
            <Text style={styles.blockTitle}>{block.title}</Text>
            {block.examples.map((ex) => (
              <View key={ex} style={styles.example}>
                <Text style={styles.quote}>“{ex}”</Text>
              </View>
            ))}
            {block.note ? <Text style={styles.note}>{block.note}</Text> : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.ink },
    content: { padding: 20, paddingBottom: 48 },
    back: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 16,
    },
    backText: {
      fontFamily: "DMSans_500Medium",
      color: c.mist,
      fontSize: 15,
    },
    title: {
      fontFamily: "Fraunces_600SemiBold",
      fontSize: 28,
      color: c.mist,
      marginBottom: 8,
    },
    lead: {
      fontFamily: "DMSans_400Regular",
      fontSize: 15,
      lineHeight: 22,
      color: c.mistMuted,
      marginBottom: 20,
    },
    badge: {
      alignSelf: "flex-start",
      backgroundColor: c.modeActive,
      borderWidth: 1,
      borderColor: c.warnBorder,
      borderRadius: 999,
      paddingVertical: 6,
      paddingHorizontal: 14,
      marginBottom: 24,
    },
    badgeText: {
      fontFamily: "DMSans_700Bold",
      fontSize: 11,
      letterSpacing: 1,
      color: c.sageBright,
    },
    block: { marginBottom: 28 },
    blockTitle: {
      fontFamily: "DMSans_700Bold",
      fontSize: 13,
      color: c.sageBright,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 10,
    },
    example: {
      backgroundColor: c.inkCard,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginBottom: 8,
    },
    quote: {
      fontFamily: "DMSans_500Medium",
      fontSize: 14,
      lineHeight: 20,
      color: c.mist,
    },
    note: {
      fontFamily: "DMSans_400Regular",
      fontSize: 13,
      lineHeight: 19,
      color: c.mistMuted,
      marginTop: 4,
    },
  });
}
