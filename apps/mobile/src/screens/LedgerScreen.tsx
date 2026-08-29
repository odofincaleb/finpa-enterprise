import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { ArrowLeft } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useBusiness } from "../context/BusinessContext";
import { useTheme } from "../context/ThemeContext";
import { formatMoney } from "../lib/currency";
import { canManageBusinessRecords, roleLabel } from "../lib/permissions";
import type { Expense, PaymentMethod, Sale } from "../types";
import type { ThemeColors } from "../theme/colors";
import type { RootStackParamList } from "../navigation/types";

type Row =
  | { kind: "sale"; source: Sale; id: string; title: string; amount: number; method: string; at: string }
  | { kind: "expense"; source: Expense; id: string; title: string; amount: number; method: string; at: string };

const METHODS: PaymentMethod[] = ["cash", "pos", "transfer", "credit"];

export function LedgerScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, "Ledger">>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { profile, staffContext } = useAuth();
  const { sales, expenses, loading, updateSale, updateExpense, deleteSale, deleteExpense } = useBusiness();
  const currency = profile?.preferred_currency ?? "NGN";
  const [editing, setEditing] = useState<Row | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [busy, setBusy] = useState(false);
  const [autoOpened, setAutoOpened] = useState<string | null>(null);
  const canManage = canManageBusinessRecords(staffContext);

  const rows: Row[] = [
    ...sales.map((s) => ({
      kind: "sale" as const,
      source: s,
      id: s.id,
      title: s.item_or_service || "Sale",
      amount: s.amount,
      method: s.payment_method,
      at: s.sold_at,
    })),
    ...expenses.map((e) => ({
      kind: "expense" as const,
      source: e,
      id: e.id,
      title: e.category || "Expense",
      amount: e.amount,
      method: e.payment_method,
      at: e.incurred_at,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const openEdit = (row: Row) => {
    if (!canManage) {
      Alert.alert("Read-only access", `${roleLabel(staffContext)} can view ledger entries but cannot edit or delete them.`);
      return;
    }
    setEditing(row);
    setTitle(row.title);
    setAmount(String(row.amount));
    setMethod((METHODS.includes(row.method as PaymentMethod) ? row.method : "cash") as PaymentMethod);
  };


  useEffect(() => {
    const editId = route.params?.editId;
    const editKind = route.params?.editKind;
    if (!editId || !editKind || autoOpened === `${editKind}:${editId}`) return;
    const row = rows.find((item) => item.kind === editKind && item.id === editId);
    if (!row) return;
    setAutoOpened(`${editKind}:${editId}`);
    openEdit(row);
  }, [route.params?.editId, route.params?.editKind, rows, autoOpened]);

  const saveEdit = async () => {
    if (!editing) return;
    const value = Number(amount.replace(/,/g, ""));
    if (!Number.isFinite(value) || value <= 0) {
      Alert.alert("Amount required", "Enter a valid amount.");
      return;
    }
    setBusy(true);
    try {
      if (editing.kind === "sale") {
        await updateSale(editing.id, {
          amount: value,
          item_or_service: title.trim() || "Sale",
          payment_method: method,
        });
      } else {
        await updateExpense(editing.id, {
          amount: value,
          category: title.trim() || "Expense",
          payment_method: method === "credit" ? "cash" : method,
        });
      }
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const removeEdit = () => {
    if (!editing) return;
    Alert.alert("Delete entry?", `Remove this ${editing.kind}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              if (editing.kind === "sale") await deleteSale(editing.id);
              else await deleteExpense(editing.id);
              setEditing(null);
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <ArrowLeft size={20} color={colors.mist} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Ledger</Text>
        <Text style={styles.sub}>{canManage ? "Tap any sale or expense to edit or delete it." : `${roleLabel(staffContext)} access: ledger is read-only.`}</Text>
        {loading && !rows.length ? (
          <ActivityIndicator color={colors.sage} style={{ marginTop: 40 }} />
        ) : rows.length === 0 ? (
          <Text style={styles.sub}>No entries yet.</Text>
        ) : (
          rows.map((row) => (
            <Pressable key={`${row.kind}-${row.id}`} style={styles.row} onPress={() => openEdit(row)}>
              <View style={styles.rowTextBlock}>
                <Text style={styles.rowTitle}>{row.title}</Text>
                <Text style={styles.rowMeta}>
                  {row.kind === "sale" ? "Sale" : "Expense"} · {row.method} · {new Date(row.at).toLocaleDateString()}
                </Text>
              </View>
              <Text style={[styles.amt, { color: row.kind === "sale" ? colors.income : colors.danger }]}>
                {row.kind === "sale" ? "+" : "-"}
                {formatMoney(row.amount, currency)}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal visible={Boolean(editing)} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit {editing?.kind}</Text>
            <TextInput style={styles.input} placeholder="Title/category" placeholderTextColor={colors.mistMuted} value={title} onChangeText={setTitle} />
            <TextInput style={styles.input} placeholder="Amount" placeholderTextColor={colors.mistMuted} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
            <View style={styles.methods}>
              {METHODS.filter((m) => editing?.kind === "sale" || m !== "credit").map((m) => (
                <Pressable key={m} onPress={() => setMethod(m)} style={[styles.chip, method === m && styles.chipOn]}>
                  <Text style={[styles.chipText, method === m && styles.chipTextOn]}>{m.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable style={styles.save} onPress={() => void saveEdit()} disabled={busy}>
              <Text style={styles.saveText}>{busy ? "Saving…" : "Save changes"}</Text>
            </Pressable>
            <Pressable style={styles.deleteBtn} onPress={removeEdit} disabled={busy}>
              <Text style={styles.deleteText}>Delete entry</Text>
            </Pressable>
            <Pressable style={styles.cancel} onPress={() => setEditing(null)} disabled={busy}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.ink },
    content: { padding: 20, paddingBottom: 40, gap: 10 },
    back: { flexDirection: "row", alignItems: "center", gap: 6 },
    backText: { color: c.mistMuted, fontFamily: "DMSans_400Regular", fontSize: 14 },
    title: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 32 },
    sub: { color: c.mistMuted, fontFamily: "DMSans_400Regular" },
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: c.inkCard, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.line, gap: 12 },
    rowTextBlock: { flex: 1 },
    rowTitle: { color: c.mist, fontFamily: "DMSans_500Medium" },
    rowMeta: { color: c.mistMuted, fontSize: 12, marginTop: 2 },
    amt: { fontFamily: "DMSans_700Bold" },
    modalOverlay: { flex: 1, backgroundColor: c.overlay, justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: c.inkSoft,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: 42,
      gap: 12,
      borderWidth: 1,
      borderColor: c.line,
      maxHeight: "88%",
    },
    modalTitle: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 24 },
    input: { backgroundColor: c.inkCard, color: c.mist, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: c.line, fontFamily: "DMSans_400Regular" },
    methods: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.line },
    chipOn: { backgroundColor: c.chipActiveBg, borderColor: c.sage },
    chipText: { color: c.mistMuted, fontFamily: "DMSans_500Medium" },
    chipTextOn: { color: c.mist },
    save: { backgroundColor: c.sageBright, borderRadius: 14, padding: 15, alignItems: "center" },
    saveText: { color: "#130F0A", fontFamily: "DMSans_700Bold" },
    deleteBtn: { borderColor: c.danger, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: "center" },
    deleteText: { color: c.danger, fontFamily: "DMSans_700Bold" },
    cancel: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 14,
      minHeight: 48,
      borderRadius: 12,
    },
    cancelText: { color: c.mist, fontFamily: "DMSans_700Bold" },
  });
}
