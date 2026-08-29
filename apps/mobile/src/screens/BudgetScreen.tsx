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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { ArrowLeft } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useBusiness } from "../context/BusinessContext";
import { useTheme } from "../context/ThemeContext";
import { formatMoney } from "../lib/currency";
import type { ThemeColors } from "../theme/colors";

type BudgetMap = Record<string, number>;

const DEFAULT_LINES = ["Inventory", "Rent", "Utilities", "Salaries", "Transport", "Marketing", "Repairs", "Miscellaneous"];

function monthKey(userId: string) {
  const d = new Date();
  return `finpa-business.budget.${userId}.${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function customCategoryKey(userId: string) {
  return `finpa-business.budget.custom-categories.${userId}`;
}

function cleanCategory(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function BudgetScreen() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { profile } = useAuth();
  const { expenses, categories } = useBusiness();
  const currency = profile?.preferred_currency ?? "NGN";
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const names = useMemo(() => {
    const fromCats = categories.map((c) => c.name);
    return Array.from(new Set([...(fromCats.length ? fromCats : DEFAULT_LINES), ...DEFAULT_LINES, ...customCategories]));
  }, [categories, customCategories]);
  const [budgets, setBudgets] = useState<BudgetMap>({});
  const [newCategory, setNewCategory] = useState("");

  useEffect(() => {
    if (!profile?.id) return;
    void AsyncStorage.getItem(monthKey(profile.id)).then((raw) => {
      if (!raw) return;
      try {
        setBudgets(JSON.parse(raw) as BudgetMap);
      } catch {
        // ignore
      }
    });
    void AsyncStorage.getItem(customCategoryKey(profile.id)).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) setCustomCategories(parsed.filter(Boolean));
      } catch {
        // ignore
      }
    });
  }, [profile?.id]);

  const saveCustomCategories = async (next: string[]) => {
    if (!profile?.id) return;
    setCustomCategories(next);
    await AsyncStorage.setItem(customCategoryKey(profile.id), JSON.stringify(next));
  };

  const addCategory = async () => {
    const category = cleanCategory(newCategory);
    if (!category) {
      Alert.alert("Category name required", "Enter a budget category name first.");
      return;
    }
    const exists = names.some((n) => n.toLowerCase() === category.toLowerCase());
    if (exists) {
      Alert.alert("Category already exists", `${category} is already on your budget list.`);
      return;
    }
    await saveCustomCategories([...customCategories, category]);
    setNewCategory("");
  };

  const removeCustomCategory = async (category: string) => {
    const next = customCategories.filter((item) => item !== category);
    await saveCustomCategories(next);
    setBudgets((prev) => {
      const copy = { ...prev };
      delete copy[category];
      return copy;
    });
  };

  const save = async () => {
    if (!profile?.id) return;
    await AsyncStorage.setItem(monthKey(profile.id), JSON.stringify(budgets));
    await AsyncStorage.setItem(customCategoryKey(profile.id), JSON.stringify(customCategories));
    Alert.alert("Budget saved", "This monthly budget and your custom categories are saved on this phone.");
  };

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const spentByCat = expenses.reduce<Record<string, number>>((acc, e) => {
    if (new Date(e.incurred_at) < monthStart) return acc;
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});
  const budgetTotal = names.reduce((sum, n) => sum + (budgets[n] || 0), 0);
  const spentTotal = Object.values(spentByCat).reduce((sum, n) => sum + n, 0);
  const remaining = budgetTotal - spentTotal;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style={colors.statusBar} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <ArrowLeft size={20} color={colors.mist} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Budget</Text>
        <Text style={styles.sub}>Set monthly spending limits and compare actual expenses.</Text>

        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>This month</Text>
          <Text style={styles.big}>{formatMoney(remaining, currency)} left</Text>
          <Text style={styles.sub}>Budget {formatMoney(budgetTotal, currency)} · Spent {formatMoney(spentTotal, currency)}</Text>
        </View>

        <View style={styles.addBox}>
          <Text style={styles.addTitle}>Create budget category</Text>
          <Text style={styles.sub}>Add categories that match your business, e.g. Generator fuel, Stock purchase, Delivery.</Text>
          <View style={styles.addRow}>
            <TextInput
              style={[styles.input, styles.addInput]}
              placeholder="New category name"
              placeholderTextColor={colors.mistMuted}
              value={newCategory}
              onChangeText={setNewCategory}
              returnKeyType="done"
              onSubmitEditing={() => void addCategory()}
            />
            <Pressable style={styles.addBtn} onPress={() => void addCategory()}>
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>

        {names.map((name) => {
          const budget = budgets[name] || 0;
          const spent = spentByCat[name] || 0;
          const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
          const over = budget > 0 && spent > budget;
          const removable = customCategories.includes(name);
          return (
            <View key={name} style={styles.card}>
              <View style={styles.rowTop}>
                <Text style={styles.name}>{name}</Text>
                <Text style={[styles.spent, over && { color: colors.danger }]}>{formatMoney(spent, currency)}</Text>
              </View>
              <TextInput
                style={styles.input}
                placeholder="Monthly budget"
                placeholderTextColor={colors.mistMuted}
                keyboardType="decimal-pad"
                value={budget ? String(budget) : ""}
                onChangeText={(text) => {
                  const value = Number(text.replace(/,/g, ""));
                  setBudgets((prev) => ({ ...prev, [name]: Number.isFinite(value) ? value : 0 }));
                }}
              />
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${pct}%`, backgroundColor: over ? colors.danger : colors.sageBright }]} />
              </View>
              <View style={styles.rowTop}>
                <Text style={styles.sub}>{budget ? `${pct}% used` : "No budget set"}</Text>
                {removable ? (
                  <Pressable onPress={() => void removeCustomCategory(name)} hitSlop={8}>
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}

        <Pressable style={styles.save} onPress={() => void save()}>
          <Text style={styles.saveText}>Save budget</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.ink },
    content: { padding: 20, gap: 12, paddingBottom: 56 },
    back: { flexDirection: "row", alignItems: "center", gap: 6 },
    backText: { color: c.mistMuted, fontFamily: "DMSans_400Regular" },
    title: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 32 },
    sub: { color: c.mistMuted, fontFamily: "DMSans_400Regular", fontSize: 13 },
    summary: { backgroundColor: c.warnBg, borderColor: c.warnBorder, borderWidth: 1, borderRadius: 18, padding: 16 },
    summaryLabel: { color: c.sageBright, fontFamily: "DMSans_700Bold", textTransform: "uppercase", fontSize: 12 },
    big: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 28, marginTop: 6 },
    addBox: { backgroundColor: c.inkCard, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.line, gap: 8 },
    addTitle: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 15 },
    addRow: { flexDirection: "row", gap: 8, alignItems: "center" },
    addInput: { flex: 1 },
    addBtn: { backgroundColor: c.sageBright, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13 },
    addBtnText: { color: "#130F0A", fontFamily: "DMSans_700Bold" },
    card: { backgroundColor: c.inkCard, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.line, gap: 8 },
    rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
    name: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 15, flex: 1 },
    spent: { color: c.mist, fontFamily: "DMSans_700Bold" },
    input: { color: c.mist, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, fontFamily: "DMSans_400Regular" },
    track: { height: 8, backgroundColor: c.trackBg, borderRadius: 99, overflow: "hidden" },
    bar: { height: 8, borderRadius: 99 },
    removeText: { color: c.danger, fontFamily: "DMSans_700Bold", fontSize: 12 },
    save: { backgroundColor: c.sageBright, borderRadius: 14, padding: 16, alignItems: "center", marginTop: 8 },
    saveText: { color: "#130F0A", fontFamily: "DMSans_700Bold" },
  });
}
