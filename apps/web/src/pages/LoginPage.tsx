import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { signIn, session } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session) {
    navigate("/", { replace: true });
  }

  const submit = async () => {
    setBusy(true);
    setError(null);
    const err = await signIn(email.trim(), password);
    setBusy(false);
    if (err) setError(err);
    else navigate("/", { replace: true });
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #2B1A08, #130F0A 60%, #0D0A07)", color: "#FFF7E6" }}>
      <div style={{ width: 380, background: "#1E1710", border: "1px solid rgba(242,193,78,0.2)", borderRadius: 20, padding: 32, boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 24, fontWeight: 900, color: "#F2C14E" }}>FINPA <span style={{ color: "#FFF7E6" }}>Enterprise</span></div>
        <div style={{ fontSize: 13, color: "#C9BCA2", margin: "4px 0 24px" }}>Admin Portal — sign in with your FINPA account</div>
        <label style={{ fontSize: 12, color: "#C9BCA2", fontWeight: 700 }}>Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          style={{ ...inputStyle, marginTop: 6 }}
          placeholder="you@business.com"
        />
        <label style={{ fontSize: 12, color: "#C9BCA2", fontWeight: 700, display: "block", marginTop: 14 }}>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          onKeyDown={(e) => e.key === "Enter" && submit()}
          style={{ ...inputStyle, marginTop: 6 }}
          placeholder="••••••••"
        />
        {error ? <div style={{ color: "#E26D5C", fontSize: 13, marginTop: 12 }}>{error}</div> : null}
        <button
          onClick={submit}
          disabled={busy}
          style={{ ...btnStyle, marginTop: 20, opacity: busy ? 0.6 : 1 }}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <div style={{ fontSize: 12, color: "#C9BCA2", marginTop: 16, lineHeight: 1.6 }}>
          Use the same email + password as the FINPA Business mobile app. Requires an active
          subscription PIN.
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  background: "#130F0A",
  border: "1px solid rgba(242,193,78,0.24)",
  borderRadius: 10,
  color: "#FFF7E6",
  padding: "12px 14px",
  fontSize: 14,
  outline: "none",
};

const btnStyle: React.CSSProperties = {
  width: "100%",
  background: "#F2C14E",
  border: "none",
  color: "#130F0A",
  padding: "13px",
  borderRadius: 10,
  fontWeight: 800,
  fontSize: 15,
  cursor: "pointer",
};
