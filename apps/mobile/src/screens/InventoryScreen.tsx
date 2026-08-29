import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { ArrowLeft, Boxes, MinusCircle, PackagePlus, PlusCircle } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import {
  applyStockMovementApi,
  createInventoryItemApi,
  deleteInventoryItemApi,
  fetchInventoryItems,
  fetchLowStock,
  receiveStockApi,
  updateInventoryItemApi,
} from "../lib/api";
import type { InventoryItem, InventoryLowStockItem } from "../types";
import type { RootStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";

type Mode = "list" | "add" | "receive" | "adjust";

export function InventoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { profile, token } = useAuth();

  const [mode, setMode] = useState<Mode>("list");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [lowStock, setLowStock] = useState<InventoryLowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  // form fields
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("piece");
  const [costPrice, setCostPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [reorder, setReorder] = useState("");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [inv, low] = await Promise.all([
        fetchInventoryItems(token, { search: search.trim() || undefined }),
        fetchLowStock(token).catch(() => ({ items: [] as InventoryLowStockItem[] })),
      ]);
      setItems(inv.items);
      setLowStock(low.items);
    } catch (err) {
      Alert.alert("Inventory", "Could not load inventory. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [token, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setName("");
    setCategory("");
    setUnit("piece");
    setCostPrice("");
    setSellPrice("");
    setReorder("");
    setQuantity("");
    setNotes("");
    setEditingId(null);
  };

  const switchMode = (m: Mode) => {
    resetForm();
    setMode(m);
  };

  const saveItem = async () => {
    if (busy || !token) return;
    if (!name.trim()) {
      Alert.alert("Item name required");
      return;
    }
    setBusy(true);
    try {
      const body = {
        name: name.trim(),
        category: category.trim() || "General",
        unit: unit.trim() || "piece",
        cost_price: costPrice ? Number(costPrice) : 0,
        selling_price: sellPrice ? Number(sellPrice) : 0,
        reorder_level: reorder ? Number(reorder) : 0,
      };
      if (editingId) {
        await updateInventoryItemApi(token, editingId, body);
      } else {
        await createInventoryItemApi(token, body);
      }
      resetForm();
      setMode("list");
      await load();
    } catch (err) {
      Alert.alert("Inventory", "Could not save item.");
    } finally {
      setBusy(false);
    }
  };

  const receive = async () => {
    if (busy || !token) return;
    const qty = Number(quantity);
    if (!name.trim() || !Number.isFinite(qty) || qty <= 0) {
      Alert.alert("Item name and quantity required");
      return;
    }
    setBusy(true);
    try {
      await receiveStockApi(token, {
        name: name.trim(),
        quantity: qty,
        category: category.trim() || undefined,
        unit: unit.trim() || undefined,
        cost_price: costPrice ? Number(costPrice) : undefined,
        selling_price: sellPrice ? Number(sellPrice) : undefined,
        reorder_level: reorder ? Number(reorder) : undefined,
        notes: notes.trim() || null,
      });
      resetForm();
      setMode("list");
      await load();
    } catch (err) {
      Alert.alert("Inventory", "Could not receive stock.");
    } finally {
      setBusy(false);
    }
  };

  const adjust = async (item: InventoryItem, delta: number) => {
    if (busy || !token) return;
    const qty = Math.abs(delta);
    setBusy(true);
    try {
      await applyStockMovementApi(token, {
        item_id: item.id,
        movement_type: "adjust",
        quantity: qty,
        notes: delta < 0 ? "Manual reduction" : "Manual addition",
      });
      await load();
    } catch (err) {
      Alert.alert("Inventory", "Could not adjust stock.");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = (item: InventoryItem) => {
    if (!token) return;
    Alert.alert("Delete item", `Delete ${item.name} from inventory?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteInventoryItemApi(token, item.id);
            await load();
          } catch {
            Alert.alert("Inventory", "Could not delete item.");
          }
        },
      },
    ]);
  };

  const lowSet = new Set(lowStock.map((i) => i.id));

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style={colors.statusBar} />
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.iconBtn}>
          <ArrowLeft size={20} color={colors.mist} />
        </Pressable>
        <Text style={styles.title}>Inventory</Text>
        <View style={{ width: 32 }} />
      </View>

      {mode === "list" ? (
        <View style={styles.body}>
          <View style={styles.toolbar}>
            <TextInput
              style={styles.search}
              value={search}
              onChangeText={setSearch}
              placeholder="Search items"
              placeholderTextColor={colors.mistMuted}
            />
            <Pressable style={styles.primaryBtn} onPress={() => switchMode("add")}>
              <PackagePlus size={16} color={colors.ink} />
              <Text style={styles.primaryBtnText}>New</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => switchMode("receive")}>
              <PlusCircle size={16} color={colors.mist} />
              <Text style={styles.secondaryBtnText}>Receive</Text>
            </Pressable>
          </View>

          {lowStock.length > 0 && (
            <View style={styles.lowBanner}>
              <Text style={styles.lowBannerTitle}>⚠️ Low stock ({lowStock.length})</Text>
              {lowStock.slice(0, 4).map((i) => (
                <Text key={i.id} style={styles.lowBannerText}>
                  {i.name}: {i.current_stock} {i.unit} — reorder at {i.reorder_level}
                </Text>
              ))}
            </View>
          )}

          {loading ? (
            <ActivityIndicator color={colors.sage} style={{ marginTop: 32 }} />
          ) : items.length === 0 ? (
            <Text style={styles.empty}>
              No inventory items yet. Say "Received 50 exercise books" in chat, or tap New to add one.
            </Text>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {items.map((item) => {
                const isLow = lowSet.has(item.id);
                return (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardName}>{item.name}</Text>
                        <Text style={styles.cardMeta}>
                          {item.category} · {item.unit}
                          {item.reorder_level > 0 ? ` · reorder ${item.reorder_level}` : ""}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => {
                          setEditingId(item.id);
                          setName(item.name);
                          setCategory(item.category);
                          setUnit(item.unit);
                          setCostPrice(String(item.cost_price || ""));
                          setSellPrice(String(item.selling_price || ""));
                          setReorder(String(item.reorder_level || ""));
                          setMode("add");
                        }}
                        hitSlop={8}
                      >
                        <Text style={styles.editText}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => confirmDelete(item)} hitSlop={8}>
                        <Text style={styles.deleteText}>✕</Text>
                      </Pressable>
                    </View>
                    <View style={styles.cardBottom}>
                      <View style={styles.stockWrap}>
                        <Text style={[styles.stockValue, isLow && styles.stockLow]}>
                          {item.current_stock}
                        </Text>
                        <Text style={styles.stockLabel}>
                          {item.unit} in stock{isLow ? " · LOW" : ""}
                        </Text>
                      </View>
                      <View style={styles.cardActions}>
                        <Pressable
                          style={styles.quickBtn}
                          onPress={() => adjust(item, -1)}
                          disabled={busy || item.current_stock <= 0}
                        >
                          <MinusCircle size={18} color={colors.danger} />
                        </Pressable>
                        <Pressable
                          style={styles.quickBtn}
                          onPress={() => adjust(item, 1)}
                          disabled={busy}
                        >
                          <PlusCircle size={18} color={colors.income} />
                        </Pressable>
                        <Pressable
                          style={styles.quickBtn}
                          onPress={() => {
                            setEditingId(item.id);
                            setName(item.name);
                            setQuantity("");
                            setMode("adjust");
                          }}
                        >
                          <Boxes size={18} color={colors.sage} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      ) : (
        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          <Text style={styles.formTitle}>
            {mode === "add"
              ? editingId
                ? "Edit item"
                : "Add inventory item"
              : mode === "receive"
                ? "Receive stock"
                : "Adjust stock"}
          </Text>

          <Text style={styles.label}>Item name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Exercise books" placeholderTextColor={colors.mistMuted} />

          {mode === "add" ? (
            <>
              <Text style={styles.label}>Category</Text>
              <TextInput style={styles.input} value={category} onChangeText={setCategory} placeholder="e.g. Stationery" placeholderTextColor={colors.mistMuted} />
              <Text style={styles.label}>Unit</Text>
              <TextInput style={styles.input} value={unit} onChangeText={setUnit} placeholder="piece / kg / carton" placeholderTextColor={colors.mistMuted} />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Cost price (₦)</Text>
                  <TextInput style={styles.input} value={costPrice} onChangeText={setCostPrice} keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mistMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Selling price (₦)</Text>
                  <TextInput style={styles.input} value={sellPrice} onChangeText={setSellPrice} keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mistMuted} />
                </View>
              </View>
              <Text style={styles.label}>Reorder level</Text>
              <TextInput style={styles.input} value={reorder} onChangeText={setReorder} keyboardType="numeric" placeholder="e.g. 10 (alert when stock hits this)" placeholderTextColor={colors.mistMuted} />
            </>
          ) : (
            <>
              <Text style={styles.label}>Quantity</Text>
              <TextInput style={styles.input} value={quantity} onChangeText={setQuantity} keyboardType="numeric" placeholder={mode === "receive" ? "e.g. 50" : "e.g. 5"} placeholderTextColor={colors.mistMuted} />
              {mode === "receive" ? (
                <>
                  <Text style={styles.label}>Category (optional)</Text>
                  <TextInput style={styles.input} value={category} onChangeText={setCategory} placeholder="e.g. Stationery" placeholderTextColor={colors.mistMuted} />
                  <Text style={styles.label}>Cost price (₦, optional)</Text>
                  <TextInput style={styles.input} value={costPrice} onChangeText={setCostPrice} keyboardType="numeric" placeholder="0" placeholderTextColor={colors.mistMuted} />
                  <Text style={styles.label}>Notes (optional)</Text>
                  <TextInput style={styles.input} value={notes} onChangeText={setNotes} placeholder="e.g. from Dangote" placeholderTextColor={colors.mistMuted} />
                </>
              ) : null}
              {mode === "adjust" ? (
                <Text style={styles.hint}>
                  {quantity ? `This will ${Number(quantity) >= 0 ? "add" : "reduce"} stock by ${Math.abs(Number(quantity))}.` : "Enter a quantity. Negative reduces stock (count/spoilage/returns)."}
                </Text>
              ) : null}
            </>
          )}

          <View style={styles.formButtons}>
            <Pressable style={styles.cancelBtn} onPress={() => switchMode("list")}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.primaryBtn, busy && styles.btnDisabled]}
              disabled={busy}
              onPress={() => {
                if (mode === "add") void saveItem();
                else if (mode === "receive") void receive();
                else if (mode === "adjust") {
                  if (!editingId || !token) return;
                  void adjust(editingId ? items.find((i) => i.id === editingId) ?? ({ id: editingId } as InventoryItem) : ({} as InventoryItem), Number(quantity) || 0);
                  switchMode("list");
                }
              }}
            >
              {busy ? (
                <ActivityIndicator color={colors.ink} size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode === "add" ? (editingId ? "Save changes" : "Add item") : mode === "receive" ? "Receive stock" : "Apply adjustment"}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.ink },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 10,
    },
    iconBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.iconBtnBg,
    },
    title: { flex: 1, color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 18 },
    body: { flex: 1, paddingHorizontal: 16 },
    toolbar: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 12 },
    search: {
      flex: 1,
      backgroundColor: c.inkCard,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      color: c.mist,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontFamily: "DMSans_400Regular",
      fontSize: 14,
    },
    primaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.sageBright,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    primaryBtnText: { color: c.ink, fontFamily: "DMSans_700Bold", fontSize: 13 },
    secondaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.iconBtnBg,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    secondaryBtnText: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 13 },
    lowBanner: {
      backgroundColor: c.warnBg,
      borderColor: c.warnBorder,
      borderWidth: 1,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
    },
    lowBannerTitle: { color: c.sageBright, fontFamily: "DMSans_700Bold", fontSize: 13, marginBottom: 4 },
    lowBannerText: { color: c.mistMuted, fontSize: 12, lineHeight: 18 },
    empty: { color: c.mistMuted, fontSize: 14, textAlign: "center", marginTop: 40, lineHeight: 22 },
    card: {
      backgroundColor: c.inkCard,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.line,
      padding: 14,
      marginBottom: 10,
    },
    cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    cardName: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 15 },
    cardMeta: { color: c.mistMuted, fontSize: 12, marginTop: 2 },
    editText: { color: c.sage, fontSize: 13, fontFamily: "DMSans_700Bold" },
    deleteText: { color: c.danger, fontSize: 14, paddingHorizontal: 4 },
    cardBottom: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 12,
    },
    stockWrap: { flexDirection: "row", alignItems: "baseline", gap: 6 },
    stockValue: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 20 },
    stockLow: { color: c.danger },
    stockLabel: { color: c.mistMuted, fontSize: 11 },
    cardActions: { flexDirection: "row", gap: 8 },
    quickBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.chipActiveBg,
    },
    formTitle: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 17, marginBottom: 16 },
    label: { color: c.mistMuted, fontSize: 12, marginBottom: 6, marginTop: 12, fontFamily: "DMSans_700Bold" },
    input: {
      backgroundColor: c.inkCard,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      color: c.mist,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontFamily: "DMSans_400Regular",
      fontSize: 14,
    },
    row: { flexDirection: "row", gap: 10 },
    hint: { color: c.mistMuted, fontSize: 12, marginTop: 8, lineHeight: 18 },
    formButtons: { flexDirection: "row", gap: 10, marginTop: 24, marginBottom: 32 },
    cancelBtn: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.iconBtnBg,
      borderRadius: 12,
      paddingVertical: 12,
    },
    cancelBtnText: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 14 },
    btnDisabled: { opacity: 0.5 },
  });
}