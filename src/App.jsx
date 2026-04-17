import { useState, useRef } from "react";

const MOCK_PATIENTS = [
  {
    id: "ICU-0042",
    name: "Patient A",
    age: 58,
    bed: "ICU Bed 3",
    dx: "Post CABG — Day 2",
    history: [
      { time: "06:00", pH: 7.28, pCO2: 52, pO2: 68, HCO3: 22, BE: -3, lactate: 3.8, FiO2: 0.6, SpO2: 91 },
      { time: "10:00", pH: 7.31, pCO2: 48, pO2: 75, HCO3: 23, BE: -2, lactate: 3.1, FiO2: 0.5, SpO2: 93 },
      { time: "14:00", pH: 7.34, pCO2: 44, pO2: 82, HCO3: 24, BE: -1, lactate: 2.4, FiO2: 0.45, SpO2: 95 },
      { time: "18:00", pH: 7.36, pCO2: 42, pO2: 88, HCO3: 24, BE: 0, lactate: 1.8, FiO2: 0.4, SpO2: 96 },
      { time: "22:00", pH: 7.38, pCO2: 40, pO2: 92, HCO3: 25, BE: 1, lactate: 1.2, FiO2: 0.35, SpO2: 97 },
    ],
  },
  {
    id: "ICU-0087",
    name: "Patient B",
    age: 71,
    bed: "ICU Bed 7",
    dx: "Sepsis — MODS",
    history: [
      { time: "06:00", pH: 7.22, pCO2: 30, pO2: 58, HCO3: 14, BE: -10, lactate: 6.2, FiO2: 0.8, SpO2: 86 },
      { time: "10:00", pH: 7.20, pCO2: 28, pO2: 55, HCO3: 12, BE: -12, lactate: 7.8, FiO2: 0.9, SpO2: 84 },
      { time: "14:00", pH: 7.24, pCO2: 32, pO2: 62, HCO3: 14, BE: -9, lactate: 5.5, FiO2: 0.8, SpO2: 88 },
      { time: "18:00", pH: 7.28, pCO2: 34, pO2: 70, HCO3: 16, BE: -7, lactate: 4.1, FiO2: 0.7, SpO2: 90 },
    ],
  },
];

const NORMAL_RANGES = {
  pH: [7.35, 7.45], pCO2: [35, 45], pO2: [80, 100], HCO3: [22, 26],
  BE: [-2, 2], lactate: [0, 2], SpO2: [95, 100],
};

function getStatus(key, val) {
  const r = NORMAL_RANGES[key];
  if (!r) return "normal";
  if (val < r[0]) return "low";
  if (val > r[1]) return "high";
  return "normal";
}

function TrendArrow({ data, param }) {
  if (!data || data.length < 2) return null;
  const last = data[data.length - 1][param];
  const prev = data[data.length - 2][param];
  const diff = last - prev;
  if (Math.abs(diff) < 0.01) return <span style={{ color: "var(--muted)", fontSize: 14 }}>→</span>;
  return diff > 0
    ? <span style={{ color: "#16a34a", fontSize: 14 }}>↑</span>
    : <span style={{ color: "#dc2626", fontSize: 14 }}>↓</span>;
}

function MiniChart({ data, param, color, height = 48, width = 120 }) {
  if (!data || data.length < 2) return null;
  const vals = data.map((d) => d[param]);
  const min = Math.min(...vals) - Math.abs(Math.min(...vals)) * 0.05;
  const max = Math.max(...vals) + Math.abs(Math.max(...vals)) * 0.05;
  const range = max - min || 1;
  const points = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * width;
    const y = height - ((v - min) / range) * (height - 8) - 4;
    return `${x},${y}`;
  }).join(" ");
  const nr = NORMAL_RANGES[param];
  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      {nr && (
        <rect
          x={0} width={width}
          y={height - ((Math.min(nr[1], max) - min) / range) * (height - 8) - 4}
          height={Math.max(4, ((Math.min(nr[1], max) - Math.max(nr[0], min)) / range) * (height - 8))}
          fill={color} opacity={0.1} rx={2}
        />
      )}
      <polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (
        <circle key={i} cx={(i / (vals.length - 1)) * width} cy={height - ((v - min) / range) * (height - 8) - 4} r={3} fill={color} />
      ))}
    </svg>
  );
}

function Pill({ status }) {
  const colors = { low: "#2563eb", high: "#dc2626", normal: "#16a34a", critical: "#dc2626" };
  const labels = { low: "LOW", high: "HIGH", normal: "NORMAL", critical: "CRITICAL" };
  const bg = { low: "#dbeafe", high: "#fee2e2", normal: "#dcfce7", critical: "#fee2e2" };
  return (
    <span style={{
      fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: "2px 7px", borderRadius: 4,
      color: colors[status], background: bg[status], textTransform: "uppercase",
    }}>
      {labels[status]}
    </span>
  );
}

// ── ABG Clinical Analysis Engine ─────────────────────────────
function analyzeABG(values) {
  const { pH, pCO2, pO2, HCO3, BE, lactate, FiO2 } = values;
  const findings = [];
  const suggestions = [];
  let severity = "normal";

  // Primary disorder
  let primary = "";
  if (pH < 7.35) {
    if (pCO2 > 45) { primary = "Respiratory Acidosis"; if (HCO3 > 26) primary += " (with metabolic compensation)"; }
    else if (HCO3 < 22) { primary = "Metabolic Acidosis"; if (pCO2 < 35) primary += " (with respiratory compensation)"; }
    else primary = "Mixed Acidosis";
    severity = pH < 7.2 ? "critical" : "high";
  } else if (pH > 7.45) {
    if (pCO2 < 35) { primary = "Respiratory Alkalosis"; if (HCO3 < 22) primary += " (with metabolic compensation)"; }
    else if (HCO3 > 26) { primary = "Metabolic Alkalosis"; if (pCO2 > 45) primary += " (with respiratory compensation)"; }
    else primary = "Mixed Alkalosis";
    severity = pH > 7.55 ? "critical" : "high";
  } else {
    primary = "Normal acid-base status";
    if (pCO2 > 45 && HCO3 > 26) primary = "Compensated Respiratory Acidosis";
    if (pCO2 < 35 && HCO3 < 22) primary = "Compensated Respiratory Alkalosis";
  }
  findings.push({ label: "Primary Disorder", value: primary, severity });

  // Anion Gap (estimated)
  const AG = 140 - 104 - HCO3;
  findings.push({ label: "Estimated Anion Gap", value: `${AG.toFixed(1)} mEq/L`, severity: AG > 12 ? "high" : "normal" });
  if (AG > 12) findings.push({ label: "AG Interpretation", value: "High anion gap — consider lactic acidosis, ketoacidosis, uremia, toxins (MUDPILES)", severity: "high" });

  // Oxygenation
  const PFratio = FiO2 > 0 ? (pO2 / FiO2).toFixed(0) : "—";
  const AaGradient = FiO2 > 0 ? ((FiO2 * 713 - pCO2 / 0.8) - pO2).toFixed(1) : "—";
  let oxyStatus = "normal";
  if (PFratio !== "—") {
    if (PFratio < 100) oxyStatus = "critical";
    else if (PFratio < 200) oxyStatus = "high";
    else if (PFratio < 300) oxyStatus = "low";
  }
  findings.push({ label: "P/F Ratio", value: `${PFratio}`, severity: oxyStatus });
  if (PFratio !== "—" && PFratio < 200) findings.push({ label: "ARDS Classification", value: PFratio < 100 ? "Severe ARDS" : "Moderate ARDS", severity: "critical" });
  findings.push({ label: "A-a Gradient", value: `${AaGradient} mmHg`, severity: AaGradient > 15 ? "high" : "normal" });

  // Lactate
  if (lactate > 4) { findings.push({ label: "Lactate", value: `${lactate} mmol/L — Severe tissue hypoperfusion`, severity: "critical" }); }
  else if (lactate > 2) { findings.push({ label: "Lactate", value: `${lactate} mmol/L — Elevated, monitor trend`, severity: "high" }); }

  // Base Excess
  if (BE < -5) findings.push({ label: "Base Excess", value: `${BE} — Significant base deficit`, severity: "high" });

  // Ventilator suggestions
  if (pCO2 > 50 && pH < 7.3) suggestions.push("Consider increasing minute ventilation (↑ RR or ↑ Tidal Volume) to reduce CO₂");
  if (pCO2 < 30 && pH > 7.5) suggestions.push("Consider reducing respiratory rate — patient is over-ventilating");
  if (PFratio !== "—" && PFratio < 200) suggestions.push("Consider prone positioning, increase PEEP, and assess recruitment potential");
  if (PFratio !== "—" && PFratio < 300 && PFratio >= 200) suggestions.push("Titrate FiO₂ down if SpO₂ >94%; consider PEEP optimization");
  if (lactate > 4) suggestions.push("Prioritize fluid resuscitation and source control — recheck lactate in 2-4 hrs");
  if (lactate > 2 && lactate <= 4) suggestions.push("Repeat lactate in 2-4 hours to assess trend; ensure adequate perfusion");
  if (pH < 7.15) suggestions.push("CRITICAL: Consider sodium bicarbonate if pH remains < 7.15 after ventilation optimization");
  if (pO2 < 60) suggestions.push("Urgent: pO₂ critically low — increase FiO₂, assess airway, consider intubation if not already ventilated");

  if (suggestions.length === 0 && severity === "normal") suggestions.push("Parameters within acceptable range — continue current management and routine monitoring");

  return { findings, suggestions, severity };
}

// ── Main App ────────────────────────────────────────────────
export default function ABGAnalyzer() {
  const [tab, setTab] = useState("analyze");
  const [uploadedImage, setUploadedImage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [manualMode, setManualMode] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(0);
  const [manualValues, setManualValues] = useState({ pH: "", pCO2: "", pO2: "", HCO3: "", BE: "", lactate: "", FiO2: "", SpO2: "" });
  const fileRef = useRef();

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setUploadedImage(ev.target.result);
      setOcrResult(null);
      setAnalysis(null);
      processImage(ev.target.result, file.type);
    };
    reader.readAsDataURL(file);
  };

  const processImage = async () => {
  setOcrResult({ error: "Image OCR is disabled in this prototype build. Please use 'Load Demo' or 'Manual Entry'." });
  setIsProcessing(false);
};
    

  const handleManualAnalyze = () => {
    const v = {
      pH: parseFloat(manualValues.pH) || 7.4,
      pCO2: parseFloat(manualValues.pCO2) || 40,
      pO2: parseFloat(manualValues.pO2) || 95,
      HCO3: parseFloat(manualValues.HCO3) || 24,
      BE: parseFloat(manualValues.BE) || 0,
      lactate: parseFloat(manualValues.lactate) || 1,
      FiO2: parseFloat(manualValues.FiO2) || 0.21,
    };
    if (v.FiO2 > 1) v.FiO2 = v.FiO2 / 100;
    setOcrResult(v);
    setAnalysis(analyzeABG(v));
  };

  const loadDemoSlip = () => {
    const demoValues = { pH: 7.28, pCO2: 52, pO2: 68, HCO3: 22, BE: -3, lactate: 3.8, FiO2: 0.6, SpO2: 91, Na: 138, K: 4.2, Ca: 1.1, Hb: 11.2, Glucose: 142 };
    setOcrResult(demoValues);
    setAnalysis(analyzeABG(demoValues));
    setUploadedImage(null);
    setManualMode(false);
  };

  const patient = MOCK_PATIENTS[selectedPatient];
  const lastABG = patient.history[patient.history.length - 1];

  const styles = {
    app: { fontFamily: "'DM Sans', 'Segoe UI', system-ui, sans-serif", background: "#f0f2f5", minHeight: "100vh", color: "#1a1a2e" },
    header: { background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)", color: "#fff", padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    logo: { display: "flex", alignItems: "center", gap: 10 },
    logoIcon: { width: 36, height: 36, borderRadius: 8, background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 },
    tabs: { display: "flex", gap: 4, background: "rgba(255,255,255,0.1)", borderRadius: 8, padding: 3 },
    tab: (active) => ({ padding: "8px 16px", borderRadius: 6, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, background: active ? "#fff" : "transparent", color: active ? "#0f172a" : "rgba(255,255,255,0.7)", transition: "all 0.2s" }),
    container: { maxWidth: 960, margin: "0 auto", padding: "20px 16px" },
    card: { background: "#fff", borderRadius: 12, padding: 20, marginBottom: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" },
    sectionTitle: { fontSize: 14, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#64748b", marginBottom: 12 },
    uploadZone: { border: "2px dashed #cbd5e1", borderRadius: 12, padding: 40, textAlign: "center", cursor: "pointer", transition: "all 0.2s", background: "#f8fafc" },
    valueGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 },
    valueCard: (status) => ({
      padding: "10px 12px", borderRadius: 8, background: status === "critical" || status === "high" ? "#fef2f2" : status === "low" ? "#eff6ff" : "#f0fdf4",
      borderLeft: `3px solid ${status === "critical" || status === "high" ? "#dc2626" : status === "low" ? "#2563eb" : "#16a34a"}`,
    }),
    input: { width: "100%", padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 14, boxSizing: "border-box", outline: "none" },
    btn: (variant) => ({
      padding: "10px 20px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 600,
      background: variant === "primary" ? "#0f172a" : variant === "demo" ? "#f59e0b" : "#e2e8f0",
      color: variant === "primary" || variant === "demo" ? "#fff" : "#334155",
      transition: "all 0.15s",
    }),
    finding: (severity) => ({
      padding: "10px 14px", borderRadius: 8, marginBottom: 8,
      background: severity === "critical" ? "#fef2f2" : severity === "high" ? "#fffbeb" : "#f0fdf4",
      borderLeft: `3px solid ${severity === "critical" ? "#dc2626" : severity === "high" ? "#f59e0b" : "#16a34a"}`,
    }),
    suggestion: { padding: "10px 14px", borderRadius: 8, marginBottom: 8, background: "#eff6ff", borderLeft: "3px solid #3b82f6" },
    patientCard: (active) => ({
      padding: 14, borderRadius: 10, cursor: "pointer", transition: "all 0.2s",
      background: active ? "#0f172a" : "#f8fafc", color: active ? "#fff" : "#1a1a2e",
      border: active ? "2px solid #0f172a" : "2px solid #e2e8f0",
    }),
    trendGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 },
    trendCard: { padding: 12, borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0" },
    badge: { display: "inline-block", padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 },
    proto: { fontSize: 10, background: "rgba(245,158,11,0.2)", color: "#f59e0b", padding: "3px 8px", borderRadius: 4, fontWeight: 700, letterSpacing: 0.5 },
  };

  return (
    <div style={styles.app}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={styles.header}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}>🫁</div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: -0.3 }}>ABG Insight</div>
            <div style={{ fontSize: 11, opacity: 0.6 }}>ICU Clinical Decision Support</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={styles.proto}>PROTOTYPE</span>
          <div style={styles.tabs}>
            <button style={styles.tab(tab === "analyze")} onClick={() => setTab("analyze")}>⚡ Analyze</button>
            <button style={styles.tab(tab === "trends")} onClick={() => setTab("trends")}>📈 Trends</button>
          </div>
        </div>
      </div>

      <div style={styles.container}>
        {/* ── ANALYZE TAB ── */}
        {tab === "analyze" && (
          <>
            <div style={styles.card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                <div style={styles.sectionTitle}>📷 Input ABG Report</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button style={styles.btn("demo")} onClick={loadDemoSlip}>▶ Load Demo</button>
                  <button style={{ ...styles.btn(), fontSize: 12 }} onClick={() => { setManualMode(!manualMode); setAnalysis(null); setOcrResult(null); }}>
                    {manualMode ? "📷 Upload Mode" : "⌨️ Manual Entry"}
                  </button>
                </div>
              </div>

              {!manualMode ? (
                <div>
                  <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleUpload} style={{ display: "none" }} />
                  <div style={styles.uploadZone} onClick={() => fileRef.current?.click()}>
                    {uploadedImage ? (
                      <img src={uploadedImage} alt="ABG Slip" style={{ maxWidth: "100%", maxHeight: 240, borderRadius: 8 }} />
                    ) : (
                      <div>
                        <div style={{ fontSize: 36, marginBottom: 8 }}>📋</div>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>Tap to upload or take photo of ABG slip</div>
                        <div style={{ fontSize: 13, color: "#94a3b8" }}>Supports all ABG analyzer printouts</div>
                      </div>
                    )}
                  </div>
                  {isProcessing && (
                    <div style={{ textAlign: "center", padding: 20 }}>
                      <div style={{ fontSize: 14, color: "#64748b", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                        <span className="spin" style={{ display: "inline-block", width: 18, height: 18, border: "2px solid #e2e8f0", borderTopColor: "#0f172a", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                        Extracting values via OCR…
                      </div>
                      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10, marginBottom: 14 }}>
                    {[
                      { key: "pH", label: "pH", placeholder: "7.35" },
                      { key: "pCO2", label: "pCO₂", placeholder: "40" },
                      { key: "pO2", label: "pO₂", placeholder: "95" },
                      { key: "HCO3", label: "HCO₃⁻", placeholder: "24" },
                      { key: "BE", label: "Base Excess", placeholder: "0" },
                      { key: "lactate", label: "Lactate", placeholder: "1.0" },
                      { key: "FiO2", label: "FiO₂ (%)", placeholder: "21" },
                      { key: "SpO2", label: "SpO₂ (%)", placeholder: "97" },
                    ].map((f) => (
                      <div key={f.key}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", marginBottom: 4 }}>{f.label}</div>
                        <input
                          style={styles.input}
                          type="number" step="any" placeholder={f.placeholder}
                          value={manualValues[f.key]}
                          onChange={(e) => setManualValues({ ...manualValues, [f.key]: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>
                  <button style={styles.btn("primary")} onClick={handleManualAnalyze}>⚡ Analyze ABG</button>
                </div>
              )}
            </div>

            {/* Extracted Values */}
            {ocrResult && !ocrResult.error && (
              <div style={styles.card}>
                <div style={styles.sectionTitle}>🔬 Extracted Values</div>
                <div style={styles.valueGrid}>
                  {[
                    { key: "pH", label: "pH", unit: "" },
                    { key: "pCO2", label: "pCO₂", unit: "mmHg" },
                    { key: "pO2", label: "pO₂", unit: "mmHg" },
                    { key: "HCO3", label: "HCO₃⁻", unit: "mEq/L" },
                    { key: "BE", label: "BE", unit: "mEq/L" },
                    { key: "lactate", label: "Lactate", unit: "mmol/L" },
                    { key: "SpO2", label: "SpO₂", unit: "%" },
                  ].filter((f) => ocrResult[f.key] != null).map((f) => {
                    const st = getStatus(f.key, ocrResult[f.key]);
                    return (
                      <div key={f.key} style={styles.valueCard(st)}>
                        <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>{f.label}</div>
                        <div style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                          {f.key === "pH" ? ocrResult[f.key]?.toFixed(2) : ocrResult[f.key]}
                          <span style={{ fontSize: 11, fontWeight: 400, color: "#94a3b8", marginLeft: 4 }}>{f.unit}</span>
                        </div>
                        <Pill status={st} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {ocrResult?.error && (
              <div style={{ ...styles.card, background: "#fef2f2", borderLeft: "3px solid #dc2626" }}>
                <div style={{ fontSize: 14, color: "#dc2626", fontWeight: 600 }}>{ocrResult.error}</div>
              </div>
            )}

            {/* Clinical Analysis */}
            {analysis && (
              <>
                <div style={styles.card}>
                  <div style={styles.sectionTitle}>🩺 Clinical Interpretation</div>
                  {analysis.findings.map((f, i) => (
                    <div key={i} style={styles.finding(f.severity)}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5 }}>{f.label}</div>
                      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{f.value}</div>
                    </div>
                  ))}
                </div>

                <div style={styles.card}>
                  <div style={styles.sectionTitle}>💡 Clinical Suggestions</div>
                  {analysis.suggestions.map((s, i) => (
                    <div key={i} style={styles.suggestion}>
                      <div style={{ fontSize: 14 }}>{s}</div>
                    </div>
                  ))}
                  <div style={{ marginTop: 14, padding: 10, background: "#fffbeb", borderRadius: 8, fontSize: 12, color: "#92400e" }}>
                    ⚠️ <strong>Clinical Disclaimer:</strong> AI-generated suggestions. All decisions must be validated by the treating physician. This tool is intended as decision support, not a replacement for clinical judgment.
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* ── TRENDS TAB ── */}
        {tab === "trends" && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12, marginBottom: 16 }}>
              {MOCK_PATIENTS.map((p, i) => (
                <div key={p.id} style={styles.patientCard(selectedPatient === i)} onClick={() => setSelectedPatient(i)}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{p.name} <span style={{ fontSize: 12, opacity: 0.6 }}>({p.id})</span></div>
                  <div style={{ fontSize: 12, marginTop: 2, opacity: 0.7 }}>{p.bed} · Age {p.age}</div>
                  <div style={{ fontSize: 12, marginTop: 4, fontWeight: 600 }}>{p.dx}</div>
                  <div style={{ fontSize: 11, marginTop: 6, opacity: 0.5 }}>{p.history.length} ABGs recorded</div>
                </div>
              ))}
            </div>

            <div style={styles.card}>
              <div style={styles.sectionTitle}>📊 ABG Trend — {patient.name} ({patient.dx})</div>
              <div style={styles.trendGrid}>
                {[
                  { key: "pH", label: "pH", color: "#8b5cf6" },
                  { key: "pCO2", label: "pCO₂", color: "#ef4444" },
                  { key: "pO2", label: "pO₂", color: "#3b82f6" },
                  { key: "HCO3", label: "HCO₃⁻", color: "#10b981" },
                  { key: "lactate", label: "Lactate", color: "#f59e0b" },
                  { key: "BE", label: "Base Excess", color: "#6366f1" },
                ].map((p) => (
                  <div key={p.key} style={styles.trendCard}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>{p.label}</span>
                      <TrendArrow data={patient.history} param={p.key} />
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: p.color, marginBottom: 6 }}>
                      {p.key === "pH" ? lastABG[p.key]?.toFixed(2) : lastABG[p.key]}
                    </div>
                    <MiniChart data={patient.history} param={p.key} color={p.color} width={130} />
                    <Pill status={getStatus(p.key, lastABG[p.key])} />
                  </div>
                ))}
              </div>
            </div>

            <div style={styles.card}>
              <div style={styles.sectionTitle}>📋 ABG History Log</div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
                      {["Time", "pH", "pCO₂", "pO₂", "HCO₃⁻", "BE", "Lactate", "FiO₂", "SpO₂"].map((h) => (
                        <th key={h} style={{ padding: "8px 10px", textAlign: "left", fontWeight: 700, color: "#64748b", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {patient.history.map((row, i) => (
                      <tr key={i} style={{ borderBottom: "1px solid #f1f5f9", background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                        <td style={{ padding: "8px 10px", fontWeight: 600 }}>{row.time}</td>
                        {["pH", "pCO2", "pO2", "HCO3", "BE", "lactate", "FiO2", "SpO2"].map((k) => {
                          const st = getStatus(k, row[k]);
                          return (
                            <td key={k} style={{ padding: "8px 10px", color: st === "high" || st === "critical" ? "#dc2626" : st === "low" ? "#2563eb" : "#1a1a2e", fontWeight: st !== "normal" ? 700 : 400 }}>
                              {k === "pH" ? row[k]?.toFixed(2) : row[k]}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Latest analysis for trend patient */}
            {(() => {
              const a = analyzeABG({ ...lastABG, FiO2: lastABG.FiO2 });
              return (
                <div style={styles.card}>
                  <div style={styles.sectionTitle}>🩺 Latest ABG Interpretation ({lastABG.time})</div>
                  {a.findings.map((f, i) => (
                    <div key={i} style={styles.finding(f.severity)}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5 }}>{f.label}</div>
                      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{f.value}</div>
                    </div>
                  ))}
                  {a.suggestions.map((s, i) => (
                    <div key={i} style={styles.suggestion}><div style={{ fontSize: 14 }}>{s}</div></div>
                  ))}
                </div>
              );
            })()}
          </>
        )}

        <div style={{ textAlign: "center", padding: "20px 0", fontSize: 11, color: "#94a3b8" }}>
          ABG Insight Prototype · For demonstration purposes only · Not for clinical use
        </div>
      </div>
    </div>
  );
}
