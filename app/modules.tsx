"use client";

import { useMemo, useState } from "react";

/* ------------------------------------------------------------------ */
/* Chemical Management                                                 */
/* ------------------------------------------------------------------ */

type HazardGroup = "acid" | "base" | "oxidiser" | "organic" | "reactive" | "toxic";

type Chemical = {
  id: string;
  name: string;
  formula: string;
  use: string;
  ghs: string;
  health: string;
  oel: string;
  controls: string;
  groups: HazardGroup[];
};

const chemicals: Chemical[] = [
  {
    id: "h2so4",
    name: "Sulfuric acid",
    formula: "H2SO4",
    use: "Acid leaching of uranium ore; pH control",
    ghs: "Corrosive (skin/eye), harmful mist",
    health: "Severe burns; acid mist respiratory and dental erosion",
    oel: "1 mg/m3 (mist, 8h TWA)",
    controls: "Closed transfer, mist suppression, acid PPE matrix, eyewash/shower",
    groups: ["acid"],
  },
  {
    id: "naoh",
    name: "Sodium hydroxide",
    formula: "NaOH",
    use: "Neutralisation, alkaline pH control",
    ghs: "Corrosive (skin/eye)",
    health: "Severe caustic burns; aerosol irritation",
    oel: "2 mg/m3 (ceiling)",
    controls: "Segregate from acids, splash PPE, bunded storage",
    groups: ["base"],
  },
  {
    id: "na2co3",
    name: "Sodium carbonate",
    formula: "Na2CO3",
    use: "Alkaline (carbonate) leaching of uranium",
    ghs: "Irritant",
    health: "Eye and respiratory irritation from dust",
    oel: "Manage as nuisance dust; local limit",
    controls: "Dust control, LEV at bagging, respiratory protection",
    groups: ["base"],
  },
  {
    id: "h2o2",
    name: "Hydrogen peroxide",
    formula: "H2O2",
    use: "Oxidant; uranium peroxide (yellowcake) precipitation",
    ghs: "Oxidiser, corrosive",
    health: "Burns; decomposition releases oxygen and heat",
    oel: "1 ppm (8h TWA)",
    controls: "Segregate from organics/metals, vented storage, no confinement",
    groups: ["oxidiser"],
  },
  {
    id: "naclo3",
    name: "Sodium chlorate",
    formula: "NaClO3",
    use: "Oxidant in acid leach circuit",
    ghs: "Strong oxidiser, harmful",
    health: "Fire intensifier; harmful if swallowed",
    oel: "Local limit; avoid dust",
    controls: "Isolate from fuels/organics, no combustible contact, dry store",
    groups: ["oxidiser"],
  },
  {
    id: "mno2",
    name: "Pyrolusite (manganese dioxide)",
    formula: "MnO2",
    use: "Oxidant for ferric/uranyl in acid leach",
    ghs: "Oxidiser, harmful (Mn)",
    health: "Manganese neurotoxicity on chronic dust inhalation",
    oel: "0.02 mg/m3 (Mn respirable)",
    controls: "Dust suppression, biological Mn watch, RPE",
    groups: ["oxidiser", "toxic"],
  },
  {
    id: "nh3",
    name: "Ammonia / ammonium sulfate",
    formula: "NH3",
    use: "ADU (ammonium diuranate) precipitation",
    ghs: "Toxic gas, corrosive",
    health: "Respiratory tract burns; acute inhalation risk",
    oel: "25 ppm (8h TWA)",
    controls: "Gas detection, scrubbers, segregate from acids/oxidisers",
    groups: ["base", "toxic"],
  },
  {
    id: "kerosene",
    name: "Kerosene (SX diluent)",
    formula: "C9-C16",
    use: "Solvent extraction organic phase diluent",
    ghs: "Flammable, aspiration hazard",
    health: "CNS effects, dermatitis, aspiration pneumonitis",
    oel: "200 mg/m3 (as total hydrocarbons)",
    controls: "Bonding/earthing, no ignition sources, vapour control",
    groups: ["organic"],
  },
  {
    id: "amine",
    name: "Tertiary amine extractant",
    formula: "R3N (e.g. Alamine 336)",
    use: "Uranium solvent extraction (amine circuit)",
    ghs: "Harmful, irritant",
    health: "Skin/eye irritation, sensitisation potential",
    oel: "Manufacturer guidance; skin notation",
    controls: "Closed mixer-settlers, gloves, skin protection",
    groups: ["organic"],
  },
  {
    id: "cao",
    name: "Quicklime / lime",
    formula: "CaO / Ca(OH)2",
    use: "Neutralisation, tailings and effluent pH",
    ghs: "Corrosive, water-reactive (exothermic)",
    health: "Caustic burns; heat on hydration",
    oel: "5 mg/m3 (CaO)",
    controls: "Keep dry, dust control, segregate from acids/water",
    groups: ["base", "reactive"],
  },
  {
    id: "an",
    name: "Ammonium nitrate (ANFO)",
    formula: "NH4NO3",
    use: "Blasting oxidiser (with diesel fuel oil)",
    ghs: "Oxidiser, explosive under confinement",
    health: "Detonation/fire; decomposition NOx gases",
    oel: "Magazine controls; NOx post-blast",
    controls: "Licensed magazine, isolate from fuels/heat, blast exclusion",
    groups: ["oxidiser", "reactive"],
  },
  {
    id: "diesel",
    name: "Diesel fuel",
    formula: "C10-C22",
    use: "Mobile fleet, generators, ANFO fuel phase",
    ghs: "Flammable, harmful, DPM emissions",
    health: "Diesel particulate (carcinogen), dermatitis",
    oel: "DPM as elemental carbon; local limit",
    controls: "Cab filtration, ventilation, bunded fuel, ignition control",
    groups: ["organic"],
  },
  {
    id: "hno3",
    name: "Nitric acid",
    formula: "HNO3",
    use: "Laboratory assay, digestion, cleaning",
    ghs: "Corrosive, oxidiser",
    health: "Burns; NOx fumes on contact with metals/organics",
    oel: "2 ppm (8h TWA)",
    controls: "Fume cupboard, segregate from organics/bases",
    groups: ["acid", "oxidiser"],
  },
  {
    id: "floc",
    name: "Flocculant (polyacrylamide)",
    formula: "(C3H5NO)n",
    use: "Thickener/clarifier settling aid",
    ghs: "Low acute hazard; slip hazard, acrylamide trace",
    health: "Residual acrylamide monomer neuro/repro concern",
    oel: "Acrylamide 0.03 mg/m3 (skin)",
    controls: "Spill/slip control, monomer spec on SDS, gloves",
    groups: ["toxic"],
  },
];

const groupLabels: Record<HazardGroup, string> = {
  acid: "Acid",
  base: "Alkali / base",
  oxidiser: "Oxidiser",
  organic: "Flammable / organic",
  reactive: "Reactive",
  toxic: "Toxic / health",
};

function compatibility(
  a: Chemical,
  b: Chemical,
): { level: "ok" | "warn" | "danger"; title: string; detail: string } {
  if (a.id === b.id) {
    return { level: "ok", title: "Same substance", detail: "Bulk together per SDS storage class." };
  }
  const has = (chem: Chemical, group: HazardGroup) => chem.groups.includes(group);
  const cross = (g1: HazardGroup, g2: HazardGroup) =>
    (has(a, g1) && has(b, g2)) || (has(a, g2) && has(b, g1));

  if (cross("acid", "base")) {
    return {
      level: "danger",
      title: "Incompatible - segregate",
      detail: "Acid + alkali react exothermically (violent neutralisation, heat, spatter). Store in separate bunded areas.",
    };
  }
  if (cross("oxidiser", "organic")) {
    return {
      level: "danger",
      title: "Incompatible - segregate",
      detail: "Oxidiser + fuel/organic is a fire and explosion combination. Keep oxidisers isolated from all combustibles.",
    };
  }
  if (cross("oxidiser", "acid")) {
    return {
      level: "warn",
      title: "Caution - do not co-store",
      detail: "Acid can liberate gases/heat from oxidisers. Segregate and control ventilation.",
    };
  }
  if (cross("reactive", "acid") || cross("reactive", "base")) {
    return {
      level: "warn",
      title: "Caution - reactive pairing",
      detail: "Water-reactive/energetic material near acids or bases can generate heat or gas. Keep dry and separated.",
    };
  }
  if (cross("toxic", "acid") || cross("toxic", "oxidiser")) {
    return {
      level: "warn",
      title: "Caution - review SDS",
      detail: "Contact may release toxic decomposition products. Verify segregation on the combined SDS assessment.",
    };
  }
  return {
    level: "ok",
    title: "Compatible for co-storage",
    detail: "No major cross-reactivity flagged. Still store per SDS class and keep secondary containment.",
  };
}

export function ChemicalManagementModule() {
  const [aId, setAId] = useState(chemicals[0].id);
  const [bId, setBId] = useState(chemicals[1].id);

  const chemA = chemicals.find((c) => c.id === aId) ?? chemicals[0];
  const chemB = chemicals.find((c) => c.id === bId) ?? chemicals[1];
  const verdict = compatibility(chemA, chemB);

  const hazardCounts = useMemo(() => {
    const counts: Record<HazardGroup, number> = {
      acid: 0, base: 0, oxidiser: 0, organic: 0, reactive: 0, toxic: 0,
    };
    for (const chem of chemicals) {
      for (const group of chem.groups) counts[group] += 1;
    }
    return counts;
  }, []);

  return (
    <section className="program-workspace">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Chemical management</p>
            <h3>Uranium process chemical register and segregation</h3>
          </div>
          <span className="badge">GHS + SDS + compatibility</span>
        </div>
        <p>
          Every process reagent is mapped to its use in the leach, solvent
          extraction and precipitation circuits, its GHS hazard, exposure limit,
          controls and storage compatibility. The register connects chemical
          hazard to the exposure, medical surveillance and OEL modules so a single
          substance drives sampling, health checks and storage rules.
        </p>
      </article>

      <div className="hazard-tiles">
        {(Object.keys(hazardCounts) as HazardGroup[]).map((group) => (
          <div className={`hazard-tile ${group}`} key={group}>
            <strong>{hazardCounts[group]}</strong>
            <span>{groupLabels[group]}</span>
          </div>
        ))}
      </div>

      <article className="panel tool-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Storage segregation checker</p>
            <h3>Compatibility and co-storage decision</h3>
          </div>
          <span className="badge">Interactive</span>
        </div>
        <div className="tool-inputs">
          <label>
            Chemical A
            <select value={aId} onChange={(event) => setAId(event.target.value)}>
              {chemicals.map((chem) => (
                <option key={chem.id} value={chem.id}>{chem.name}</option>
              ))}
            </select>
          </label>
          <label>
            Chemical B
            <select value={bId} onChange={(event) => setBId(event.target.value)}>
              {chemicals.map((chem) => (
                <option key={chem.id} value={chem.id}>{chem.name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="decision-banner">
          <div>
            <p className="eyebrow">
              {chemA.name} + {chemB.name}
            </p>
            <strong>{verdict.title}</strong>
            <span>{verdict.detail}</span>
          </div>
          <span className={`pill ${verdict.level}`}>
            {verdict.level === "danger" ? "Segregate" : verdict.level === "warn" ? "Caution" : "Compatible"}
          </span>
        </div>
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Process chemical register</p>
            <h3>Hazard, exposure limit and control basis</h3>
          </div>
          <span className="badge">{chemicals.length} substances</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Chemical</th>
                <th>Process use</th>
                <th>GHS hazard</th>
                <th>Health effect</th>
                <th>Exposure limit</th>
                <th>Key controls</th>
              </tr>
            </thead>
            <tbody>
              {chemicals.map((chem) => (
                <tr key={chem.id}>
                  <td>
                    <strong>{chem.name}</strong>
                    <small>{chem.formula}</small>
                  </td>
                  <td>{chem.use}</td>
                  <td>{chem.ghs}</td>
                  <td>{chem.health}</td>
                  <td>{chem.oel}</td>
                  <td>{chem.controls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Sustainability                                                      */
/* ------------------------------------------------------------------ */

const sustainabilityPrograms = [
  {
    title: "Radiological environmental stewardship",
    focus: "Boundary dose, environmental radionuclides, source-term control",
    metric: "Public dose 0.3 mSv/y vs 1 mSv/y limit",
    link: "Feeds Community Exposure and public dose modelling",
  },
  {
    title: "Tailings and NORM waste management",
    focus: "TSF integrity, radon flux, seepage, NORM residue and clearance",
    metric: "Radon flux 92% of baseline; 2 clearance surveys pending",
    link: "GISTM-aligned; pairs with tailings intelligence platform",
  },
  {
    title: "Water stewardship",
    focus: "Consumption, recycle rate, uranium/sulfate in discharge and seepage",
    metric: "78% water recycled; discharge within licence limits",
    link: "Feeds food/water pathway screening",
  },
  {
    title: "Energy and GHG intensity",
    focus: "Diesel and grid energy, emissions per tonne uranium produced",
    metric: "12 t CO2e per tU; diesel fleet electrification pilot",
    link: "Cross-links ClimateRisk360 for IFRS S2 disclosure",
  },
  {
    title: "Mine closure and rehabilitation",
    focus: "Radiological remediation, landform, revegetation, financial provision",
    metric: "34% of disturbed land under active rehabilitation",
    link: "Closure dose criteria tied to radiation programs",
  },
  {
    title: "Community and social performance",
    focus: "Dust and radon to community, grievances, local health indicators",
    metric: "0 boundary exceedances; grievance log current",
    link: "Cross-links ESG360 for GRI/social disclosure",
  },
];

const disclosureAlignment = [
  { framework: "IAEA Safety Standards (GSR Part 3, NORM guidance)", scope: "Radiation protection of workers, public and environment", status: "Mapped" },
  { framework: "ICMM Mining Principles", scope: "Environmental stewardship, tailings, closure, community", status: "Mapped" },
  { framework: "GISTM (tailings)", scope: "Tailings storage facility safety and disclosure", status: "In progress" },
  { framework: "IFRS S2 / TCFD (via ClimateRisk360)", scope: "Climate risk, GHG intensity, transition", status: "Cross-linked" },
  { framework: "GRI + JSE/ESG (via ESG360)", scope: "Enterprise ESG, social and governance disclosure", status: "Cross-linked" },
  { framework: "Towards Sustainable Mining (TSM)", scope: "Tailings, water, biodiversity, community protocols", status: "Planned" },
];

function bandTone(value: number, good: number, warn: number, higherIsBetter = true) {
  if (higherIsBetter) {
    if (value >= good) return "ok";
    if (value >= warn) return "warn";
    return "danger";
  }
  if (value <= good) return "ok";
  if (value <= warn) return "warn";
  return "danger";
}

export function SustainabilityModule() {
  const [waterRecycled, setWaterRecycled] = useState("78");
  const [ghgIntensity, setGhgIntensity] = useState("12");
  const [landRehab, setLandRehab] = useState("34");
  const [publicDose, setPublicDose] = useState("0.3");

  const water = Number.parseFloat(waterRecycled);
  const ghg = Number.parseFloat(ghgIntensity);
  const rehab = Number.parseFloat(landRehab);
  const dose = Number.parseFloat(publicDose);

  const waterScore = Math.max(0, Math.min(100, water));
  const ghgScore = Math.max(0, Math.min(100, 100 - (ghg - 5) * 4));
  const rehabScore = Math.max(0, Math.min(100, rehab));
  const doseScore = Math.max(0, Math.min(100, 100 - dose * 100));
  const index = Math.round((waterScore + ghgScore + rehabScore + doseScore) / 4);
  const indexTone = index >= 70 ? "ok" : index >= 45 ? "warn" : "danger";

  return (
    <section className="program-workspace">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Sustainability</p>
            <h3>Radiological environmental and social stewardship</h3>
          </div>
          <span className="badge">Uranium-specific ESG nexus</span>
        </div>
        <p>
          Scoped to the environmental and social performance that only a uranium
          exposure platform can evidence: radiological stewardship, tailings and
          NORM, water, energy intensity, closure and community. Enterprise-wide
          disclosure is delegated to the integrated ESG360 and ClimateRisk360
          platforms below rather than duplicated here.
        </p>
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Integrated disclosure suite</p>
            <h3>Enterprise ESG and climate platforms</h3>
          </div>
          <span className="badge">Connected apps</span>
        </div>
        <div className="integration-grid">
          <a className="integration-card" href="https://esg360.riskexposome360.com" target="_blank" rel="noopener noreferrer">
            <h4>ESG360</h4>
            <span>
              Enterprise ESG management across GRI, IFRS, ESRS and JSE with SDG
              alignment. Handles group-level social and governance disclosure.
            </span>
            <b>Open ESG360 -&gt;</b>
          </a>
          <a className="integration-card" href="https://climaterisk360.riskexposome360.com" target="_blank" rel="noopener noreferrer">
            <h4>ClimateRisk360</h4>
            <span>
              Climate risk assessment and IFRS S2 / TCFD disclosure with NGFS
              scenario analysis, transition and physical risk and carbon cost.
            </span>
            <b>Open ClimateRisk360 -&gt;</b>
          </a>
        </div>
      </article>

      <article className="panel tool-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Sustainability scorecard</p>
            <h3>Live performance index</h3>
          </div>
          <span className="badge">Interactive</span>
        </div>
        <div className="tool-inputs four">
          <label>
            Water recycled (%)
            <input value={waterRecycled} onChange={(event) => setWaterRecycled(event.target.value)} />
          </label>
          <label>
            GHG intensity (t CO2e/tU)
            <input value={ghgIntensity} onChange={(event) => setGhgIntensity(event.target.value)} />
          </label>
          <label>
            Land rehabilitated (%)
            <input value={landRehab} onChange={(event) => setLandRehab(event.target.value)} />
          </label>
          <label>
            Public dose (mSv/y)
            <input value={publicDose} onChange={(event) => setPublicDose(event.target.value)} />
          </label>
        </div>
        <div className="stat-grid">
          <div className={`stat-tile ${bandTone(water, 75, 50)}`}>
            <span>Water recycled</span>
            <strong>{Number.isFinite(water) ? `${water}%` : "-"}</strong>
          </div>
          <div className={`stat-tile ${bandTone(ghg, 10, 18, false)}`}>
            <span>GHG intensity</span>
            <strong>{Number.isFinite(ghg) ? `${ghg}` : "-"}</strong>
          </div>
          <div className={`stat-tile ${bandTone(rehab, 60, 30)}`}>
            <span>Rehabilitated land</span>
            <strong>{Number.isFinite(rehab) ? `${rehab}%` : "-"}</strong>
          </div>
          <div className={`stat-tile ${bandTone(dose, 0.3, 1, false)}`}>
            <span>Public dose</span>
            <strong>{Number.isFinite(dose) ? `${dose} mSv/y` : "-"}</strong>
          </div>
        </div>
        <div className="decision-banner">
          <div>
            <p className="eyebrow">Composite sustainability index</p>
            <strong>{index} / 100</strong>
            <span>
              Weighted blend of water reuse, emissions intensity, rehabilitation
              progress and public radiological dose. Screening indicator for board
              and ESG reporting.
            </span>
          </div>
          <span className={`pill ${indexTone}`}>
            {index >= 70 ? "On track" : index >= 45 ? "Developing" : "Priority"}
          </span>
        </div>
      </article>

      <section className="program-grid">
        {sustainabilityPrograms.map((program) => (
          <article className="panel program-card" key={program.title}>
            <div className="program-title">
              <div>
                <p className="eyebrow">Stewardship area</p>
                <h3>{program.title}</h3>
              </div>
              <span className="pill ok">Tracked</span>
            </div>
            <dl className="program-facts">
              <div>
                <dt>Focus</dt>
                <dd>{program.focus}</dd>
              </div>
              <div>
                <dt>Current signal</dt>
                <dd>{program.metric}</dd>
              </div>
              <div>
                <dt>Platform linkage</dt>
                <dd>{program.link}</dd>
              </div>
            </dl>
          </article>
        ))}
      </section>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Disclosure alignment</p>
            <h3>Reporting frameworks and standards</h3>
          </div>
          <span className="badge">Board and investor grade</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Framework</th>
                <th>Scope</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {disclosureAlignment.map((item) => (
                <tr key={item.framework}>
                  <td><strong>{item.framework}</strong></td>
                  <td>{item.scope}</td>
                  <td>
                    <span className={`pill ${item.status === "Cross-linked" || item.status === "Mapped" ? "ok" : "warn"}`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
