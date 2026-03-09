import React, { useState, useMemo, useEffect } from "react";

// ─── Moteur de calcul (Barème 2026) ───
const TRANCHES = [
  { min: 0, max: 11600, rate: 0 },
  { min: 11600, max: 29579, rate: 0.11 },
  { min: 29579, max: 84577, rate: 0.3 },
  { min: 84577, max: 181917, rate: 0.41 },
  { min: 181917, max: Infinity, rate: 0.45 },
];

// Coefficients de conversion approximatifs (Moyenne secteur privé)
const RATIO_BRUT_TO_NET_PAYE = 0.78; // -22% de cotisations
const RATIO_NET_FISCAL_TO_NET_PAYE = 1.03; // Le net fiscal est ~3% plus élevé que le net payé (CSG non déductible)

const convertToNetFiscal = (val, type) => {
  if (type === "brut")
    return val * RATIO_BRUT_TO_NET_PAYE * RATIO_NET_FISCAL_TO_NET_PAYE;
  if (type === "net_paye") return val * RATIO_NET_FISCAL_TO_NET_PAYE;
  return val; // Déjà en net fiscal
};

const convertToNetPaye = (val, type) => {
  if (type === "brut") return val * RATIO_BRUT_TO_NET_PAYE;
  if (type === "net_fiscal") return val / RATIO_NET_FISCAL_TO_NET_PAYE;
  return val;
};

function getParts(status, children) {
  const base = status === "couple" ? 2 : 1;
  if (children <= 2) return base + children * 0.5;
  return base + 1 + (children - 2);
}

function calculateTax(revenuNetFiscal, status, children) {
  const parts = getParts(status, children);
  const revenuImposable = Math.max(0, revenuNetFiscal * 0.9); // Abattement 10% auto
  const revenuParPart = revenuImposable / parts;

  let impotBrut = 0;
  for (const t of TRANCHES) {
    if (revenuParPart <= t.min) break;
    const taxable = Math.min(revenuParPart, t.max) - t.min;
    impotBrut += taxable * t.rate;
  }
  const impotTotal = Math.round(impotBrut * parts);
  return {
    impotNet: impotTotal,
    taux:
      revenuImposable > 0
        ? Math.round((impotTotal / revenuNetFiscal) * 100)
        : 0,
    parts,
  };
}

const fmt = (n) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);

// ─── Composants ───
const Tooltip = ({ title, text }) => (
  <div
    style={{
      fontSize: 11,
      color: "#6b7fa0",
      marginTop: 4,
      display: "flex",
      gap: 5,
      alignItems: "start",
    }}
  >
    <span style={{ color: "#4f8cff", fontWeight: "bold" }}>ⓘ</span>
    <span>
      <strong>{title} :</strong> {text}
    </span>
  </div>
);

function IncomeSection({
  label,
  value,
  onChange,
  type,
  onTypeChange,
  showI2,
  value2,
  onChange2,
}) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.03)",
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        border: "1px solid rgba(255,255,255,0.05)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 15,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: "#4f8cff",
            textTransform: "uppercase",
          }}
        >
          {label}
        </div>
        <select
          value={type}
          onChange={(e) => onTypeChange(e.target.value)}
          style={{
            background: "#1e293b",
            color: "#fff",
            border: "1px solid #4f8cff",
            borderRadius: 6,
            padding: "4px 8px",
            fontSize: 12,
          }}
        >
          <option value="brut">Brut Annuel</option>
          <option value="net_paye">Net à payer (avant impôt)</option>
          <option value="net_fiscal">
            Net Fiscal (sur feuille d'imposition)
          </option>
        </select>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: 30,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: 13, color: "#8a9bb5" }}>Individu 1</span>
            <span style={{ fontWeight: 700, fontFamily: "monospace" }}>
              {fmt(value)}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="150000"
            step="500"
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            style={{ width: "100%", accentColor: "#4f8cff" }}
          />
        </div>
        {showI2 && (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: 13, color: "#8a9bb5" }}>Individu 2</span>
              <span style={{ fontWeight: 700, fontFamily: "monospace" }}>
                {fmt(value2)}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="150000"
              step="500"
              value={value2}
              onChange={(e) => onChange2(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#4f8cff" }}
            />
          </div>
        )}
      </div>

      <div
        style={{
          marginTop: 15,
          padding: "10px",
          background: "rgba(0,0,0,0.2)",
          borderRadius: 8,
        }}
      >
        {type === "brut" && (
          <Tooltip
            title="Brut"
            text="Salaire avant retrait des cotisations sociales (retraite, chômage, santé)."
          />
        )}
        {type === "net_paye" && (
          <Tooltip
            title="Net à payer"
            text="Ce qui arrive réellement sur votre compte chaque mois avant l'impôt."
          />
        )}
        {type === "net_fiscal" && (
          <Tooltip
            title="Net Fiscal"
            text="Base utilisée par les impôts. C'est votre Net à payer + la CSG/CRDS non déductible."
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [status, setStatus] = useState("couple");
  const [type, setType] = useState("brut");
  const [i1, setI1] = useState(50000);
  const [i2, setI2] = useState(30000);
  const [children, setChildren] = useState(0);

  const netFiscalFoyer =
    convertToNetFiscal(i1, type) +
    (status === "couple" ? convertToNetFiscal(i2, type) : 0);
  const netPayeMensuelFoyer =
    (convertToNetPaye(i1, type) +
      (status === "couple" ? convertToNetPaye(i2, type) : 0)) /
    12;

  const tax = useMemo(
    () => calculateTax(netFiscalFoyer, status, children),
    [netFiscalFoyer, status, children]
  );
  const resteAVivreMensuel = netPayeMensuelFoyer - tax.impotNet / 12;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a1120",
        color: "#e8ecf2",
        padding: "40px 20px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ maxWidth: 850, margin: "0 auto" }}>
        <header style={{ textAlign: "center", marginBottom: 40 }}>
          <h1
            style={{
              fontSize: 28,
              fontWeight: 900,
              color: "#4f8cff",
              marginBottom: 10,
            }}
          >
            Déchiffrez votre Impôt 2026
          </h1>
          <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
            {["solo", "couple"].map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                style={{
                  padding: "8px 20px",
                  borderRadius: 20,
                  border: "1px solid #4f8cff",
                  background: status === s ? "#4f8cff" : "transparent",
                  color: "#fff",
                  cursor: "pointer",
                  textTransform: "capitalize",
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </header>

        <IncomeSection
          label="Vos Revenus Annuels"
          value={i1}
          onChange={setI1}
          value2={i2}
          onChange2={setI2}
          type={type}
          onTypeChange={setType}
          showI2={status === "couple"}
        />

        <div
          style={{
            background: "rgba(168,85,247,0.05)",
            borderRadius: 16,
            padding: 20,
            marginBottom: 30,
            border: "1px solid rgba(168,85,247,0.2)",
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: "#a855f7",
              marginBottom: 15,
            }}
          >
            ENFANTS À CHARGE
          </div>
          <input
            type="range"
            min="0"
            max="6"
            value={children}
            onChange={(e) => setChildren(Number(e.target.value))}
            style={{ width: "100%", accentColor: "#a855f7" }}
          />
          <div style={{ textAlign: "right", fontWeight: "bold", marginTop: 5 }}>
            {children} enfant(s) = {tax.parts} parts
          </div>
        </div>

        {/* RÉSUMÉ PÉDAGOGIQUE */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 20,
            marginBottom: 30,
          }}
        >
          <div
            style={{
              background: "#1e293b",
              padding: 20,
              borderRadius: 16,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 11, color: "#6b7fa0", marginBottom: 10 }}>
              NET À PAYER (MOYEN / MOIS)
            </div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>
              {fmt(netPayeMensuelFoyer)}
            </div>
            <div style={{ fontSize: 10, color: "#4ade80", marginTop: 5 }}>
              Avant prélèvement à la source
            </div>
          </div>
          <div
            style={{
              background: "#1e293b",
              padding: 20,
              borderRadius: 16,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 11, color: "#6b7fa0", marginBottom: 10 }}>
              IMPÔT SUR LE REVENU
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#f87171" }}>
              - {fmt(tax.impotNet / 12)}{" "}
              <span style={{ fontSize: 12 }}>/mois</span>
            </div>
            <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 5 }}>
              Soit {tax.taux}% de taux moyen
            </div>
          </div>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg, #4f8cff, #a855f7)",
            padding: "30px",
            borderRadius: 24,
            textAlign: "center",
            boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
          }}
        >
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              opacity: 0.9,
              marginBottom: 10,
            }}
          >
            VOTRE RESTE À VIVRE RÉEL (DANS LA POCHE)
          </div>
          <div
            style={{ fontSize: 56, fontWeight: 900, fontFamily: "monospace" }}
          >
            {fmt(resteAVivreMensuel)}
          </div>
          <div style={{ fontSize: 14, marginTop: 10, opacity: 0.8 }}>
            Par mois, pour tout le foyer
          </div>
        </div>
      </div>
    </div>
  );
}
