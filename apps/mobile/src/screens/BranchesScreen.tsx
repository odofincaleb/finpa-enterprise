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
import { ArrowLeft, Building2, MapPin, Phone, PlusCircle } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { createBranchApi, deleteBranchApi, fetchBranches, updateBranchApi } from "../lib/api";
import type { Branch } from "../types";
import type { RootStackParamList } from "../navigation/types";
import type { ThemeColors } from "../theme/colors";

type Mode = "list" | "form";

export function BranchesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { token } = useAuth();

  const [mode, setMode] = useState<Mode>("list");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchBranches(token, { includeInactive: true });
      setBranches(res.branches);
    } catch (err) {
      Alert.alert("Branches", "Could not load branches. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setName("");
    setLocation("");
    setPhone("");
    setEditingId(null);
  };

  const startAdd = () => {
    resetForm();
    setMode("form");
  };

  const startEdit = (b: Branch) => {
    setName(b.name);
    setLocation(b.location ?? "");
    setPhone(b.phone ?? "");
    setEditingId(b.id);
    setMode("form");
  };

  const save = async () => {
    if (busy || !token) return;
    if (!name.trim()) {
      Alert.alert("Branch name required");
      return;
    }
    setBusy(true);
    try {
      if (editingId) {
        await updateBranchApi(token, editingId, {
          name: name.trim(),
          location: location.trim() || null,
          phone: phone.trim() || null,
        });
      } else {
        await createBranchApi(token, {
          name: name.trim(),
          location: location.trim() || null,
          phone: phone.trim() || null,
        });
      }
      resetForm();
      setMode("list");
      await load();
    } catch (err) {
      Alert.alert("Branches", "Could not save branch.");
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (b: Branch) => {
    if (!token) return;
    try {
      await updateBranchApi(token, b.id, { is_active: !b.is_active });
      await load();
    } catch {
      Alert.alert("Branches", "Could not update branch.");
    }
  };

  const confirmDelete = (b: Branch) => {
    if (!token) return;
    Alert.alert("Delete branch", `Delete ${b.name}? Transactions stay, but the branch link is removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteBranchApi(token, b.id);
            await load();
          } catch {
            Alert.alert("Branches", "Could not delete branch (keep at least one).");
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style={colors.statusBar} />
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.iconBtn}>
          <ArrowLeft size={20} color={colors.mist} />
        </Pressable>
        <Text style={styles.title}>Branches</Text>
        <View style={{ width: 32 }} />
      </View>

      {mode === "list" ? (
        <View style={styles.body}>
          <Pressable style={styles.primaryBtn} onPress={startAdd}>
            <PlusCircle size={16} color={colors.ink} />
            <Text style={styles.primaryBtnText}>Add branch</Text>
          </Pressable>
          <Text style={styles.hint}>
            Branches are stores, campuses or outlets. Record sales/expenses per branch and see
            each branch's performance + the whole business.
          </Text>

          {loading ? (
            <ActivityIndicator color={colors.sage} style={{ marginTop: 32 }} />
          ) : branches.length === 0 ? (
            <Text style={styles.empty}>No branches yet. Tap "Add branch" to create one.</Text>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {branches.map((b) => (
                <View key={b.id} style={[styles.card, !b.is_active && styles.cardInactive]}>
                  <View style={styles.cardTop}>
                    <Building2 size={18} color={colors.sage} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardName}>{b.name}</Text>
                      {b.location ? (
                        <Text style={styles.cardMeta}>
                          <MapPin size={12} color={colors.mistMuted} /> {b.location}
                        </Text>
                      ) : null}
                      {b.phone ? (
                        <Text style={styles.cardMeta}>
                          <Phone size={12} color={colors.mistMuted} /> {b.phone}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable onPress={() => startEdit(b)} hitSlop={8}>
                      <Text style={styles.editText}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => confirmDelete(b)} hitSlop={8}>
                      <Text style={styles.deleteText}>✕</Text>
                    </Pressable>
                  </View>
                  <Pressable onPress={() => toggleActive(b)} hitSlop={8}>
                    <Text style={[styles.statusText, !b.is_active && styles.statusInactive]}>
                      {b.is_active ? "● Active" : "○ Inactive"} — tap to toggle
                    </Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      ) : (
        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          <Text style={styles.formTitle}>{editingId ? "Edit branch" : "Add branch"}</Text>

          <Text style={styles.label}>Branch name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Main Campus / Lekki Store"
            placeholderTextColor={colors.mistMuted}
          />

          <Text style={styles.label}>Location (optional)</Text>
          <TextInput
            style={styles.input}
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. Ikeja, Lagos"
            placeholderTextColor={colors.mistMuted}
          />

          <Text style={styles.label}>Phone (optional)</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="e.g. 08012345678"
            placeholderTextColor={colors.mistMuted}
            keyboardType="phone-pad"
          />

          <View style={styles.formButtons}>
            <Pressable style={styles.cancelBtn} onPress={() => { resetForm(); setMode("list"); }}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.primaryBtn, busy && styles.btnDisabled]} disabled={busy} onPress={() => void save()}>
              {busy ? <ActivityIndicator color={colors.ink} size="small" /> : <Text style={styles.primaryBtnText}>{editingId ? "Save changes" : "Add branch"}</Text>}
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
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
    iconBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.iconBtnBg },
    title: { flex: 1, color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 18 },
    body: { flex: 1, paddingHorizontal: 16 },
    primaryBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      backgroundColor: c.sageBright, borderRadius: 12, paddingVertical: 12, marginTop: 4,
    },
    primaryBtnText: { color: c.ink, fontFamily: "DMSans_700Bold", fontSize: 14 },
    hint: { color: c.mistMuted, fontSize: 12, lineHeight: 18, marginTop: 10, marginBottom: 12 },
    empty: { color: c.mistMuted, fontSize: 14, textAlign: "center", marginTop: 40, lineHeight: 22 },
    card: {
      backgroundColor: c.inkCard, borderRadius: 14, borderWidth: 1, borderColor: c.line,
      padding: 14, marginBottom: 10,
    },
    cardInactive: { opacity: 0.55 },
    cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    cardName: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 15, flexShrink: 1 },
    cardMeta: { color: c.mistMuted, fontSize: 12, marginTop: 2 },
    editText: { color: c.sage, fontSize: 13, fontFamily: "DMSans_700Bold", paddingHorizontal: 4 },
    deleteText: { color: c.danger, fontSize: 14, paddingHorizontal: 4 },
    statusText: { color: c.income, fontSize: 12, marginTop: 10, fontFamily: "DMSans_700Bold" },
    statusInactive: { color: c.mistMuted },
    formTitle: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 17, marginBottom: 16 },
    label: { color: c.mistMuted, fontSize: 12, marginBottom: 6, marginTop: 12, fontFamily: "DMSans_700Bold" },
    input: {
      backgroundColor: c.inkCard, borderRadius: 12, borderWidth: 1, borderColor: c.line,
      color: c.mist, paddingHorizontal: 12, paddingVertical: 10,
      fontFamily: "DMSans_400Regular", fontSize: 14,
    },
    formButtons: { flexDirection: "row", gap: 10, marginTop: 24, marginBottom: 32 },
    cancelBtn: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.iconBtnBg, borderRadius: 12, paddingVertical: 12 },
    cancelBtnText: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 14 },
    btnDisabled: { opacity: 0.5 },
  });
}