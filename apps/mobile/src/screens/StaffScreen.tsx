import React, { useEffect, useMemo, useState } from "react";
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
import { useNavigation } from "@react-navigation/native";
import { ArrowLeft, Mail, Share2 } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import {
  acceptStaffInviteApi,
  createStaffInviteApi,
  fetchStaffMembers,
  resendStaffInviteApi,
  revokeStaffApi,
} from "../lib/api";
import type { StaffMember, StaffRole } from "../types";
import { shareStaffInvite } from "../lib/shareStaffInvite";
import type { ThemeColors } from "../theme/colors";

const ROLES: StaffRole[] = ["manager", "cashier", "viewer"];

export function StaffScreen() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { token, profile, staffContext, refreshProfile } = useAuth();
  const isOwner = staffContext?.role === "owner" || !staffContext?.membership;
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<StaffRole>("cashier");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!token || !isOwner) return;
    const res = await fetchStaffMembers(token);
    setStaff(res.staff);
  };

  useEffect(() => {
    void load();
  }, [token, isOwner]);

  const createInvite = async () => {
    if (!token) return;
    if (!email.trim()) {
      Alert.alert("Staff email required");
      return;
    }
    setBusy(true);
    try {
      const res = await createStaffInviteApi(token, {
        email: email.trim(),
        display_name: name.trim() || null,
        role,
      });
      setEmail("");
      setName("");
      await load();
      Alert.alert(
        "Staff invite created",
        res.email_status === "sent"
          ? `Invite email sent to ${res.staff.email}. You can also share the invite from the staff list.`
          : `Invite created for ${res.staff.email}. Email delivery is ${res.email_status || "pending"}; you can share the code from the staff list.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const acceptInvite = async () => {
    if (!token || !inviteCode.trim()) {
      Alert.alert("Invite code required");
      return;
    }
    setBusy(true);
    try {
      const res = await acceptStaffInviteApi(token, inviteCode.trim());
      setInviteCode("");
      await refreshProfile();
      Alert.alert("Staff access active", `You joined ${res.context.business.business_name}.`);
    } finally {
      setBusy(false);
    }
  };

  const revoke = (member: StaffMember) => {
    if (!token) return;
    Alert.alert("Revoke staff access?", `Remove ${member.email} from this business?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Revoke",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              await revokeStaffApi(token, member.id);
              await load();
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const resend = async (member: StaffMember) => {
    if (!token) return;
    setBusy(true);
    try {
      const res = await resendStaffInviteApi(token, member.id);
      Alert.alert(
        res.email_status === "sent" ? "Email sent!" : "Email issue",
        res.email_status === "sent"
          ? `Invite email resent to ${member.email}.`
          : res.email_status === "failed"
            ? "Email delivery failed. Try sharing the invite code manually."
            : `Email delivery is ${res.email_status || "pending"}.`,
      );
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
        <Text style={styles.title}>User & Staff</Text>
        <Text style={styles.sub}>{profile?.email}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {isOwner ? "Business Owner / User" : `Staff · ${staffContext?.role}`}
          </Text>
        </View>

        <Text style={styles.section}>Staff login</Text>
        <View style={styles.card}>
          <Text style={styles.body}>
            Staff should create/sign in with their own email, then enter the invite code from the business owner.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Staff invite code"
            placeholderTextColor={colors.mistMuted}
            autoCapitalize="characters"
            value={inviteCode}
            onChangeText={setInviteCode}
          />
          <Pressable style={[styles.primary, busy && styles.disabled]} onPress={() => void acceptInvite()} disabled={busy}>
            {busy ? <ActivityIndicator color="#130F0A" /> : <Text style={styles.primaryText}>Accept staff invite</Text>}
          </Pressable>
        </View>

        {isOwner ? (
          <>
            <Text style={styles.section}>Invite staff</Text>
            <View style={styles.card}>
              <TextInput style={styles.input} placeholder="Staff email" placeholderTextColor={colors.mistMuted} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              <TextInput style={styles.input} placeholder="Display name optional" placeholderTextColor={colors.mistMuted} value={name} onChangeText={setName} />
              <View style={styles.roles}>
                {ROLES.map((r) => (
                  <Pressable key={r} style={[styles.role, role === r && styles.roleOn]} onPress={() => setRole(r)}>
                    <Text style={[styles.roleText, role === r && styles.roleTextOn]}>{r.toUpperCase()}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.sub}>Manager: edit records. Cashier: record sales/expenses. Viewer: read-only reporting.</Text>
              <Pressable style={[styles.primary, busy && styles.disabled]} onPress={() => void createInvite()} disabled={busy}>
                <Text style={styles.primaryText}>Create staff invite</Text>
              </Pressable>
            </View>

            <Text style={styles.section}>Current staff</Text>
            {staff.length === 0 ? <Text style={styles.sub}>No staff invites yet.</Text> : null}
            {staff.map((member) => (
              <View key={member.id} style={styles.member}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberEmail}>{member.email}</Text>
                  <Text style={styles.sub}>{member.role} · {member.status}</Text>
                  {member.status === "invited" ? <Text style={styles.code}>{member.invite_code}</Text> : null}
                </View>
                <View style={styles.memberActions}>
                  {member.status === "invited" ? (
                    <>
                      <Pressable
                        onPress={() => void shareStaffInvite(member)}
                        hitSlop={8}
                        style={styles.shareButton}
                      >
                        <Share2 size={16} color={colors.sageBright} />
                        <Text style={styles.shareText}>Share</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void resend(member)}
                        hitSlop={8}
                        style={styles.shareButton}
                      >
                        <Mail size={16} color={colors.sageBright} />
                        <Text style={styles.shareText}>Resend Email</Text>
                      </Pressable>
                    </>
                  ) : null}
                  {member.status !== "revoked" ? (
                    <Pressable onPress={() => revoke(member)} hitSlop={8}>
                      <Text style={styles.revoke}>Revoke</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.ink },
    content: { padding: 20, gap: 12, paddingBottom: 48 },
    back: { flexDirection: "row", alignItems: "center", gap: 6 },
    backText: { color: c.mistMuted, fontFamily: "DMSans_400Regular" },
    title: { color: c.mist, fontFamily: "Fraunces_600SemiBold", fontSize: 32 },
    sub: { color: c.mistMuted, fontFamily: "DMSans_400Regular", fontSize: 13 },
    body: { color: c.mist, fontFamily: "DMSans_400Regular", lineHeight: 21 },
    badge: { alignSelf: "flex-start", backgroundColor: c.warnBg, borderColor: c.warnBorder, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
    badgeText: { color: c.mist, fontFamily: "DMSans_700Bold", fontSize: 12 },
    section: { marginTop: 16, color: c.sageBright, fontFamily: "DMSans_700Bold", textTransform: "uppercase", fontSize: 12, letterSpacing: 0.6 },
    card: { backgroundColor: c.inkCard, borderColor: c.line, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
    input: { color: c.mist, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, fontFamily: "DMSans_400Regular" },
    primary: { backgroundColor: c.sageBright, borderRadius: 14, padding: 14, alignItems: "center" },
    primaryText: { color: "#130F0A", fontFamily: "DMSans_700Bold" },
    disabled: { opacity: 0.65 },
    roles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    role: { borderColor: c.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8 },
    roleOn: { backgroundColor: c.chipActiveBg, borderColor: c.sageBright },
    roleText: { color: c.mistMuted, fontFamily: "DMSans_700Bold", fontSize: 12 },
    roleTextOn: { color: c.mist },
    member: { backgroundColor: c.inkCard, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 12, flexDirection: "row", gap: 10, alignItems: "center" },
    memberEmail: { color: c.mist, fontFamily: "DMSans_700Bold" },
    code: { color: c.sageBright, fontFamily: "DMSans_700Bold", marginTop: 4 },
    memberActions: { alignItems: "flex-end", gap: 10 },
    shareButton: { flexDirection: "row", alignItems: "center", gap: 5 },
    shareText: { color: c.sageBright, fontFamily: "DMSans_700Bold" },
    revoke: { color: c.danger, fontFamily: "DMSans_700Bold" },
  });
}
