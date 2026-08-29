import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ArrowLeft } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useBusiness } from "../context/BusinessContext";
import { useTheme } from "../context/ThemeContext";
import { fetchDebtorDetail } from "../lib/api";
import { formatMoney } from "../lib/currency";
import type { Debtor, DebtorPayment } from "../types";
import type { RootStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";

type Props = NativeStackScreenProps<RootStackParamList, "DebtorDetail">;

function parseAmount(value: string) {
  return Number(value.replace(/,/g, ""));
}

export function DebtorDetailScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { token, profile } = useAuth();
  const {
    recordDebtorPayment,
    markDebtorPaid,
    updateDebtor,
    deleteDebtor,
    debtors,
  } = useBusiness();
  const currency = profile?.preferred_currency ?? "NGN";
  const [debtor, setDebtor] = useState<Debtor | undefined>(
    debtors.find((d) => d.id === route.params.id),
  );
  const [payments, setPayments] = useState<DebtorPayment[]>([]);
  const [amount, setAmount] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [total, setTotal] = useState("");
  const [paid, setPaid] = useState("");
  const [notes, setNotes] = useState("");

  const fillForm = (next: Debtor) => {
    setName(next.customer_name);
    setPhone(next.phone ?? "");
    setTotal(String(next.total_amount));
    setPaid(String(next.amount_paid));
    setNotes(next.notes ?? "");
  };

  useEffect(() => {
    if (!token) return;
    void fetchDebtorDetail(token, route.params.id).then((res) => {
      setDebtor(res.debtor);
      setPayments(res.payments);
      fillForm(res.debtor);
    });
  }, [token, route.params.id]);

  useEffect(() => {
    const latest = debtors.find((d) => d.id === route.params.id);
    if (latest) {
      setDebtor(latest);
      if (!editing) fillForm(latest);
    }
  }, [debtors, route.params.id, editing]);

  if (!debtor) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.meta}>Debtor not found</Text>
      </SafeAreaView>
    );
  }

  const reload = async () => {
    if (!token) return;
    const res = await fetchDebtorDetail(token, debtor.id);
    setDebtor(res.debtor);
    setPayments(res.payments);
    fillForm(res.debtor);
  };

  const saveDebtor = async () => {
    const totalValue = parseAmount(total);
    const paidValue = parseAmount(paid || "0");
    if (!name.trim() || !Number.isFinite(totalValue) || totalValue <= 0) {
      Alert.alert("Name and total amount required");
      return;
    }
    if (!Number.isFinite(paidValue) || paidValue < 0 || paidValue > totalValue) {
      Alert.alert("Paid amount is invalid", "Paid amount must be between 0 and the total amount.");
      return;
    }
    setBusy(true);
    try {
      const status = paidValue >= totalValue ? "paid" : paidValue > 0 ? "partial" : "open";
      const next = await updateDebtor(debtor.id, {
        customer_name: name.trim(),
        phone: phone.trim() || null,
        total_amount: totalValue,
        amount_paid: paidValue,
        notes: notes.trim() || null,
        status,
      });
      if (next) {
        setDebtor(next);
        fillForm(next);
      }
      setEditing(false);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert("Delete debtor?", "This removes the debtor record and its linked credit sale if it was created from this debtor.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              await deleteDebtor(debtor.id);
              navigation.goBack();
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const pay = async () => {
    const value = parseAmount(amount);
    if (!Number.isFinite(value) || value <= 0) {
      Alert.alert("Enter a payment amount");
      return;
    }
    setBusy(true);
    try {
      await recordDebtorPayment(debtor.id, value);
      setAmount("");
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <ArrowLeft size={20} color={colors.mist} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>{debtor.customer_name}</Text>
        <Text style={styles.meta}>{debtor.phone || "No phone"}</Text>
        <Text style={styles.meta}>
          Total {formatMoney(debtor.total_amount, currency)} · paid {formatMoney(debtor.amount_paid, currency)} · balance {formatMoney(debtor.balance, currency)}
        </Text>
        {debtor.notes ? <Text style={styles.note}>📝 {debtor.notes}</Text> : null}

        <View style={styles.actionsRow}>
          <Pressable style={styles.secondary} onPress={() => setEditing((v) => !v)} disabled={busy}>
            <Text style={styles.secondaryText}>{editing ? "Cancel edit" : "Edit debtor"}</Text>
          </Pressable>
          <Pressable style={styles.deleteBtn} onPress={confirmDelete} disabled={busy}>
            <Text style={styles.deleteText}>Delete</Text>
          </Pressable>
        </View>

        {editing ? (
          <View style={styles.editBox}>
            <Text style={styles.section}>Edit debtor</Text>
            <TextInput style={styles.input} placeholder="Customer name" placeholderTextColor={colors.mistMuted} value={name} onChangeText={setName} />
            <TextInput style={styles.input} placeholder="Phone" placeholderTextColor={colors.mistMuted} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <TextInput style={styles.input} placeholder="Total amount" placeholderTextColor={colors.mistMuted} value={total} onChangeText={setTotal} keyboardType="decimal-pad" />
            <TextInput style={styles.input} placeholder="Amount paid" placeholderTextColor={colors.mistMuted} value={paid} onChangeText={setPaid} keyboardType="decimal-pad" />
            <TextInput style={[styles.input, styles.notesInput]} placeholder="Notes" placeholderTextColor={colors.mistMuted} value={notes} onChangeText={setNotes} multiline textAlignVertical="top" />
            <Pressable style={[styles.save, busy && styles.disabled]} onPress={() => void saveDebtor()} disabled={busy}>
              <Text style={styles.saveText}>{busy ? "Saving…" : "Save debtor"}</Text>
            </Pressable>
          </View>
        ) : null}

        <TextInput
          style={styles.input}
          placeholder="Payment amount"
          placeholderTextColor={colors.mistMuted}
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
        />
        <Pressable style={[styles.save, busy && styles.disabled]} onPress={() => void pay()} disabled={busy}>
          <Text style={styles.saveText}>Add payment</Text>
        </Pressable>
        {debtor.status !== "paid" ? (
          <Pressable
            style={styles.secondary}
            onPress={() => void markDebtorPaid(debtor).then(reload)}
            disabled={busy}
          >
            <Text style={styles.secondaryText}>Mark as paid</Text>
          </Pressable>
        ) : null}
        <Text style={styles.section}>Payment history</Text>
        {payments.length === 0 ? (
          <Text style={styles.meta}>No payments yet</Text>
        ) : (
          payments.map((p) => (
            <View key={p.id} style={styles.row}>
              <Text style={styles.rowTitle}>{formatMoney(p.amount_paid, currency)}</Text>
              <Text style={styles.meta}>{new Date(p.paid_at).toLocaleString()}</Text>
              {p.note ? <Text style={styles.note}>{p.note}</Text> : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.ink },
    content: { padding: 20, gap: 10, paddingBottom: 40 },
    back: { flexDirection: "row", alignItems: "center", gap: 6 },
    backText: { color: c.mistMuted },
    title: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 32 },
    meta: { color: c.mistMuted },
    note: { color: c.mistMuted, fontFamily: "DMSans_400Regular", marginTop: 2 },
    input: {
      backgroundColor: c.inkCard,
      color: c.mist,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: c.line,
    },
    notesInput: { minHeight: 84 },
    editBox: { gap: 10, marginTop: 6 },
    actionsRow: { flexDirection: "row", gap: 10, marginTop: 8 },
    save: { backgroundColor: c.teal, borderRadius: 14, padding: 14, alignItems: "center" },
    disabled: { opacity: 0.65 },
    saveText: { color: "#fff", fontFamily: "DMSans_700Bold" },
    secondary: {
      flex: 1,
      borderRadius: 14,
      padding: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.line,
    },
    secondaryText: { color: c.mist, fontFamily: "DMSans_700Bold" },
    deleteBtn: {
      borderRadius: 14,
      padding: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.danger,
      minWidth: 96,
    },
    deleteText: { color: c.danger, fontFamily: "DMSans_700Bold" },
    section: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 22, marginTop: 8 },
    row: {
      backgroundColor: c.inkCard,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: c.line,
    },
    rowTitle: { color: c.mist, fontFamily: "DMSans_700Bold" },
  });
}
