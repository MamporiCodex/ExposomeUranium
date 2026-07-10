"use client";

import {
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  BiologicalMonitoringTool,
  CommunityExposureTool,
  StatisticalAnalysisTool,
} from "./tools";
import ReportsModule from "./reports";
import { ChemicalManagementModule, SustainabilityModule } from "./modules";
import { AccountBadge, AuthPanel, useCloud } from "./cloud";
import EvidenceModule from "./evidence-module";
import DoseRecords from "./dose-records";

type Status = "Compliant" | "Watch" | "Exceedance";
type Severity = "Critical" | "High" | "Medium" | "Closed";

type ExposureRecord = {
  id: string;
  cohort: string;
  area: string;
  agent: string;
  result: string;
  limit: string;
  status: Status;
  owner: string;
  basis: string;
};

type ActionItem = {
  id: string;
  title: string;
  owner: string;
  due: string;
  severity: Severity;
  linkedArea: string;
};

type ChecklistState = Record<string, boolean>;

const tabs = [
  "Command",
  "Exposure Register",
  "Dose Records",
  "Personal Sampling",
  "Area Monitoring",
  "Medical Surveillance",
  "Exposure Modelling",
  "Statistical Analysis",
  "Biological Monitoring",
  "Community Exposure",
  "Uranium Programs",
  "OEL Library",
  "Chemical Management",
  "Compliance Matrix",
  "Reports",
  "Evidence Integrity",
  "Sustainability",
  "Action Control",
];

const storageKey = "exposome-uranium-v3";

const legalFramework = [
  {
    id: "namibia-act",
    source: "Namibia Atomic Energy and Radiation Protection Act, 2005",
    focus: "Licence conditions, radiation source control, worker and public protection",
    evidence: "NRPA submissions, authorised radiation management plan, inspection register",
    status: "Current",
  },
  {
    id: "nrpa",
    source: "Namibian National Radiation Protection Authority",
    focus: "Mine radiation management plan, occupational dose records, controlled areas",
    evidence: "Dose ledger, area survey map, calibration and badge-return records",
    status: "Audit ready",
  },
  {
    id: "iaea-bss",
    source: "IAEA GSR Part 3 Basic Safety Standards",
    focus: "Justification, optimisation, dose limitation, emergency preparedness",
    evidence: "ALARA reviews, dose constraints, incident classification, worker training",
    status: "Mapped",
  },
  {
    id: "iaea-norm",
    source: "IAEA occupational and NORM guidance",
    focus: "Uranium ore dust, radon progeny, tailings, NORM residue and waste pathways",
    evidence: "NORM inventory, radon/thoron plan, waste route survey, clearance log",
    status: "Mapped",
  },
];

const exposureSciencePrinciples = [
  {
    step: "Source",
    title: "Ore body, process and NORM inventory",
    detail: "Map uranium series radionuclides, silica, acid mist, diesel particulates, noise and heat by process step.",
  },
  {
    step: "Pathway",
    title: "Air, surface, water and biological routes",
    detail: "Connect inhalation, ingestion, dermal contamination and external gamma pathways to controls and evidence.",
  },
  {
    step: "Receptor",
    title: "Similar exposure groups and individual susceptibility",
    detail: "Group workers by task, location and exposure determinants, then flag vulnerable or medically restricted workers.",
  },
  {
    step: "Dose",
    title: "External, internal and chemical dose reconstruction",
    detail: "Combine TLD, air sampling, radon progeny, bioassay, work history and time-location data into defensible dose narratives.",
  },
  {
    step: "Health",
    title: "Effect surveillance and early intervention",
    detail: "Tie respiratory, renal, dermatological, audiometry, heat strain and fitness-to-work programs to exposure evidence.",
  },
];

const uraniumPrograms = [
  {
    name: "Radiation Worker Dose Program",
    exposure: "External gamma, long-lived alpha emitters, uranium ore dust",
    health: "Annual dose review, pregnancy declaration pathway, ALARA investigation",
    metrics: "618 TLD badges / 98% returned / 0.82 mSv avg YTD",
    principle: "Dose",
    status: "Operational",
  },
  {
    name: "Radon and Progeny Control Program",
    exposure: "Rn-222, short-lived progeny, confined spaces and low ventilation zones",
    health: "Lung cancer risk control, smoker-risk communication, respiratory follow-up",
    metrics: "7 campaigns / 3 overdue / TSF and pit services priority",
    principle: "Pathway",
    status: "Watch",
  },
  {
    name: "Uranium Bioassay and Renal Health Program",
    exposure: "Soluble and insoluble uranium intake from inhalation or ingestion",
    health: "Uranium-in-urine trend, kidney markers, repeat sampling protocol",
    metrics: "142 workers / 11 follow-ups / 48-hour repeat trigger",
    principle: "Health",
    status: "Operational",
  },
  {
    name: "Ore Dust, Silica and Respiratory Program",
    exposure: "Respirable crystalline silica, radionuclide-bearing dust, diesel particulate",
    health: "Spirometry, chest review triggers, RPE fit-testing, cab filtration verification",
    metrics: "34 dust samples / 6 due this week / 1 open exceedance",
    principle: "Receptor",
    status: "High",
  },
  {
    name: "NORM Residue and Tailings Exposure Program",
    exposure: "Tailings, scale, contaminated scrap, process residues and clearance items",
    health: "Contamination control, waste route survey, worker decontamination evidence",
    metrics: "4 residue streams / 2 clearance surveys pending",
    principle: "Source",
    status: "Mapped",
  },
  {
    name: "Exposome Reconstruction and Case Review",
    exposure: "Lifetime work history across radiation, hygiene, heat, noise and chemical stressors",
    health: "Cumulative risk narrative for medical review, claims support and return-to-work decisions",
    metrics: "29 priority worker histories / 8 ready for physician review",
    principle: "Dose",
    status: "New",
  },
];

const masterMedicalPrograms = [
  {
    program: "Radiation Worker Medical Surveillance",
    trigger: "Classified radiation worker, controlled-area access, TLD or EPD issue",
    schedule: "Pre-placement, annual physician review, post-incident and exit review",
    tests: "Dose history, pregnancy declaration pathway, skin/eye review, counselling",
    riskBasis: "External gamma plus internal uranium/radon intake potential",
    due: 38,
  },
  {
    program: "Uranium Bioassay and Renal Surveillance",
    trigger: "Uranium-in-air work, spill response, dusty maintenance or high DAC trend",
    schedule: "Baseline, routine quarterly or risk-triggered 48-hour repeat",
    tests: "Uranium in urine, creatinine-normalised trend, renal markers, work-history review",
    riskBasis: "Chemical nephrotoxicity plus internal alpha dose reconstruction",
    due: 11,
  },
  {
    program: "Silica and Radionuclide Dust Respiratory Program",
    trigger: "SEG above action level, RPE wearer, crusher/open-pit dusty task",
    schedule: "Baseline, 3-yearly or accelerated after exceedance",
    tests: "Respiratory questionnaire, spirometry, chest review trigger, RPE fit test",
    riskBasis: "Respirable crystalline silica, radionuclide-bearing dust and DPM co-exposure",
    due: 71,
  },
  {
    program: "Noise and Vibration Health Program",
    trigger: "Personal noise dose at or above hearing-conservation action level",
    schedule: "Baseline audiogram, annual audiometry, standard threshold shift review",
    tests: "Audiometry, otoscopy, HPD fit validation, noisy-task placement review",
    riskBasis: "Mobile fleet, crusher, drill rigs, workshops and fixed plant",
    due: 124,
  },
  {
    program: "Heat Stress and Fitness for Duty",
    trigger: "Hot-work classification, pit operations, acid leach, PPE burden",
    schedule: "Seasonal pre-start, return-to-work, event-based clinical review",
    tests: "Heat risk questionnaire, hydration plan, medication review, work-rest controls",
    riskBasis: "Thermal strain amplified by PPE, desert climate and metabolic workload",
    due: 19,
  },
];

const exposureModels = [
  {
    model: "SEG Bayesian Exposure Rating",
    inputs: "Task, area, agent, sample history, controls, season, material grade",
    output: "P50/P95 exposure band and next-sample priority",
    status: "Live",
  },
  {
    model: "Internal Dose Reconstruction",
    inputs: "DAC, bioassay, solubility class, task duration, RPE assigned protection",
    output: "Committed effective dose narrative for physician and RPO review",
    status: "Prototype",
  },
  {
    model: "Radon Progeny Working-Level Model",
    inputs: "Radon progeny measurements, occupancy, ventilation status, location",
    output: "Working level month trend and lung-risk review flag",
    status: "Watch",
  },
  {
    model: "Control Effectiveness Model",
    inputs: "Before/after samples, LEV checks, cab pressure, water suppression, alarms",
    output: "Control confidence score and ALARA action recommendation",
    status: "Live",
  },
];

const personalSamplingTools = [
  {
    maker: "Electronic Personal Dosimeter",
    instrument: "Active gamma/beta personal dosimetry",
    use: "Real-time dose, dose-rate alarm, task dose investigation, controlled-area access",
    signal: "43 alarm-enabled assignments this week",
  },
  {
    maker: "SKC",
    instrument: "AirChek TOUCH personal sampling pump",
    use: "Respirable dust, silica, uranium in air, acid mist cassette sampling",
    signal: "34 personal pumps scheduled",
  },
  {
    maker: "Svantek",
    instrument: "SV 104A personal noise dosimeter",
    use: "Personal noise dose for mobile fleet, crusher and maintenance SEGs",
    signal: "21 dosimeters on route",
  },
  {
    maker: "Passive Dosimetry",
    instrument: "TLD/OSL badge program",
    use: "Legal dose record, monthly/quarterly exchange, lost badge controls",
    signal: "618 badges, 98% returned",
  },
];

const areaMonitoringTools = [
  {
    maker: "TSI",
    instrument: "DustTrak DRX Aerosol Monitor 8533",
    use: "Real-time PM1, PM2.5, respirable, PM10 and total dust trending with gravimetric reference",
    area: "Crusher, dry plant, open pit ramps",
  },
  {
    maker: "Trolex",
    instrument: "Air XD / TX8005 dust monitor",
    use: "Continuous high-dust area monitoring with PM fractions, alarms and MODBUS integration",
    area: "Primary crusher and conveyor transfer points",
  },
  {
    maker: "Svantek",
    instrument: "Class 1 sound level meter and vibration monitors",
    use: "Fixed noise maps, octave-band diagnostics, vibration exposure screening",
    area: "Workshops, crusher, drill fleet parking",
  },
  {
    maker: "Radiation Protection",
    instrument: "Gamma area monitors, contamination probes and radon progeny monitors",
    use: "Controlled-area posting, spill response, waste route surveys and radon-risk zoning",
    area: "TSF, leach, labs, waste and product handling",
  },
];

const oelLibrary = [
  {
    agent: "Uranium, insoluble compounds as U",
    limit: "NIOSH REL TWA 0.2 mg/m3; ST 0.6 mg/m3; OSHA PEL TWA 0.25 mg/m3",
    program: "Uranium bioassay, renal surveillance, internal dose reconstruction",
  },
  {
    agent: "Respirable crystalline silica",
    limit: "OSHA PEL 50 ug/m3 as an 8-hour TWA; site action level should be lower",
    program: "Respiratory surveillance, spirometry, RPE fit testing, dust controls",
  },
  {
    agent: "Sulfuric acid mist",
    limit: "NIOSH REL and OSHA PEL TWA 1 mg/m3",
    program: "Acid mist medical review, respiratory/skin/eye surveillance",
  },
  {
    agent: "Occupational noise",
    limit: "OSHA action level 85 dBA TWA; PEL 90 dBA TWA; NIOSH recommends 85 dBA",
    program: "Audiometry, HPD fit validation, noise-control engineering",
  },
  {
    agent: "Occupational radiation dose",
    limit: "IAEA/ICRP principle: 20 mSv/y averaged over 5 years; no single year above 50 mSv",
    program: "TLD/OSL, EPD alarms, ALARA investigation and physician review",
  },
  {
    agent: "Radon progeny",
    limit: "Site-specific WLM/action levels set in radiation management plan",
    program: "Radon progeny monitoring, ventilation control, lung-risk review",
  },
];

const statisticalTools = [
  {
    tool: "AIHA Decision Framework",
    method: "SEG rating with X95 confidence logic and exposure-category assignment",
    output: "Category 0-4 decision, confidence statement, next sampling interval",
    application: "Respirable silica, uranium-in-air, acid mist and noise SEGs",
  },
  {
    tool: "Monte Carlo Simulation",
    method: "Generate thousands of exposure scenarios from distributions and uncertainty ranges",
    output: "Probability of OEL exceedance, P50/P95/P99, sensitivity drivers",
    application: "Internal dose, radon progeny, community dust and task-based exposure",
  },
  {
    tool: "Bayesian Updating",
    method: "Prior SEG judgement updated with new sample results and expert knowledge",
    output: "Posterior exposure band, credible interval, probability above action level",
    application: "Sparse data SEGs, abnormal campaigns and early control verification",
  },
  {
    tool: "JASP Analysis Pack",
    method: "Classical and Bayesian statistical workflow for descriptive, regression and mixed models",
    output: "Analysis-ready export, APA-style tables, reproducible model notes",
    application: "Medical surveillance trends, bioassay cohorts, hearing and spirometry outcomes",
  },
  {
    tool: "ExpoStats / IH Bayesian Tools",
    method: "Occupational exposure statistics with lognormal assumptions and decision analytics",
    output: "GM, GSD, exceedance fraction, tolerance intervals and judgement category",
    application: "Routine occupational hygiene campaigns and SEG reassessment",
  },
  {
    tool: "Control Charting and Time-Series",
    method: "EWMA, CUSUM, Shewhart and seasonal trend detection",
    output: "Early warning for control drift, maintenance triggers and campaign alerts",
    application: "Crusher dust, radon zones, area gamma and tailings dust alarms",
  },
];

const communityModels = [
  {
    model: "Fence-line Dust and Radionuclide Model",
    pathway: "Ore dust, PM10/PM2.5, radionuclide-bearing particulate transport",
    receptors: "Nearby communities, schools, grazing areas and sensitive households",
    evidence: "Meteorology, wind roses, area monitors, deposition gauges, laboratory isotopes",
  },
  {
    model: "Radon and Gamma Public Exposure Model",
    pathway: "Radon migration, gamma shine, tailings and waste storage pathways",
    receptors: "Public boundary, contractors, visitors and community receptors",
    evidence: "Boundary TLDs, radon detectors, occupancy assumptions, land-use mapping",
  },
  {
    model: "Water and Food Chain Screening",
    pathway: "Surface water, groundwater, livestock, crops and dust ingestion",
    receptors: "Households, pastoral users, children and high-consumption groups",
    evidence: "Water chemistry, uranium isotopes, food-chain screening and intake factors",
  },
  {
    model: "Cumulative Community Exposome",
    pathway: "Combined mine dust, traffic, water, noise, heat and social vulnerability",
    receptors: "Community cohorts segmented by location, age, health and livelihood",
    evidence: "Monitoring network, survey data, complaints, health indicators and uncertainty analysis",
  },
];

const biologicalMonitoringPrograms = [
  {
    program: "Uranium in Urine Bioassay",
    analyte: "Total uranium, isotope ratio where needed, creatinine-normalised result",
    trigger: "Dusty uranium task, intake suspicion, high DAC trend, spill or abnormal sample",
    decision: "Repeat within 48 hours, reconstruct intake, review RPE and renal markers",
  },
  {
    program: "Renal Function Surveillance",
    analyte: "Creatinine, eGFR, urine protein/albumin, blood pressure and clinical review",
    trigger: "Uranium bioassay trend, soluble uranium exposure or medical vulnerability",
    decision: "Occupational physician review, task restriction and exposure reduction plan",
  },
  {
    program: "Radiation Dose Integration",
    analyte: "TLD/OSL, EPD alarms, DAC-hour estimate, bioassay and work history",
    trigger: "ALARA trigger, abnormal dose, internal intake potential or lost badge",
    decision: "Committed dose reconstruction and RPO/physician sign-off",
  },
  {
    program: "Respiratory Effect Monitoring",
    analyte: "Spirometry, symptom questionnaire, RPE fit result and silica/radon history",
    trigger: "Dust SEG, radon progeny zone, RPE wearer or respiratory symptoms",
    decision: "Fitness-to-work recommendation and control effectiveness review",
  },
  {
    program: "Multi-Stressor Health Signals",
    analyte: "Audiometry, heat strain events, skin/eye findings and fatigue indicators",
    trigger: "Noise, acid mist, heat stress, PPE burden or combined exposure score",
    decision: "Integrated medical surveillance panel and return-to-work controls",
  },
];

const areas = [
  {
    name: "Open Pit",
    cohort: "Drill, blast, load and haul",
    risk: "High",
    score: 86,
    controls: "Wet drilling, cab filtration, blast exclusion, RPE standby",
    trend: "+7%",
    agent: "Silica, radionuclide dust",
  },
  {
    name: "Primary Crusher",
    cohort: "Crusher operators and fitters",
    risk: "Critical",
    score: 94,
    controls: "Enclosed transfer points, LEV, access zoning, real-time dust",
    trend: "+12%",
    agent: "Uranium ore dust, noise",
  },
  {
    name: "Acid Leach",
    cohort: "Process technicians",
    risk: "High",
    score: 79,
    controls: "Mist suppression, fume extraction, acid PPE matrix",
    trend: "-4%",
    agent: "Sulfuric acid mist, heat",
  },
  {
    name: "Tailings Storage",
    cohort: "TSF operators and contractors",
    risk: "Medium",
    score: 62,
    controls: "Dust crusting, traffic controls, gamma survey route",
    trend: "-9%",
    agent: "Radon progeny, respirable dust",
  },
];

const initialExposureRows: ExposureRecord[] = [
  {
    id: "exp-001",
    cohort: "Haul Truck Cohort A",
    area: "Open Pit",
    agent: "Respirable crystalline silica",
    result: "0.071 mg/m3",
    limit: "0.05 mg/m3",
    status: "Exceedance",
    owner: "OH Hygienist",
    basis: "OHS hygiene limit",
  },
  {
    id: "exp-002",
    cohort: "Crusher Maintenance",
    area: "Primary Crusher",
    agent: "Uranium in air",
    result: "0.42 DAC",
    limit: "1 DAC",
    status: "Watch",
    owner: "Radiation Officer",
    basis: "IAEA/Namibia RMP",
  },
  {
    id: "exp-003",
    cohort: "Leach Operators",
    area: "Acid Leach",
    agent: "Acid mist",
    result: "0.31 mg/m3",
    limit: "1 mg/m3",
    status: "Compliant",
    owner: "Process OHH",
    basis: "OHS hygiene limit",
  },
  {
    id: "exp-004",
    cohort: "TSF Contractors",
    area: "Tailings Storage",
    agent: "Gamma dose rate",
    result: "1.9 uSv/h",
    limit: "2.5 uSv/h",
    status: "Watch",
    owner: "RPO",
    basis: "IAEA/Namibia RMP",
  },
];

const samplingPlan = [
  ["Radon progeny", "Underground services / TSF", "7 campaigns", "3 overdue"],
  ["Respirable dust", "Crusher, pit, dry plant", "34 samples", "6 due this week"],
  ["Noise dosimetry", "Mobile fleet, plant maintenance", "21 dosimeters", "On track"],
  ["Whole-body dose", "Radiation workers", "618 TLD badges", "98% returned"],
  ["Biological monitoring", "Uranium in urine", "142 workers", "11 follow-ups"],
];

const healthCohorts = [
  { label: "Radiation workers", value: 618, due: 38, color: "#0f766e" },
  { label: "Silica exposed", value: 944, due: 71, color: "#b45309" },
  { label: "Noise exposed", value: 1320, due: 124, color: "#2563eb" },
  { label: "Heat stress cohort", value: 486, due: 19, color: "#be123c" },
];

const initialActions: ActionItem[] = [
  {
    id: "act-001",
    title: "Crusher baghouse differential pressure out of range",
    owner: "Engineering Maintenance",
    due: "Today",
    severity: "Critical",
    linkedArea: "Primary Crusher",
  },
  {
    id: "act-002",
    title: "Repeat silica exceedance investigation for blast crew",
    owner: "Occupational Hygiene",
    due: "Tomorrow",
    severity: "High",
    linkedArea: "Open Pit",
  },
  {
    id: "act-003",
    title: "Fit-test renewals for 43 shutdown contractors",
    owner: "Occupational Health",
    due: "19 Jul",
    severity: "Medium",
    linkedArea: "Tailings Storage",
  },
  {
    id: "act-004",
    title: "Radiation controlled-area signage audit",
    owner: "Radiation Protection",
    due: "22 Jul",
    severity: "Medium",
    linkedArea: "Acid Leach",
  },
];

const initialChecklist: ChecklistState = {
  "namibia-act": true,
  nrpa: true,
  "iaea-bss": true,
  "iaea-norm": false,
  "program-dose": true,
  "program-radon": false,
  "program-bioassay": true,
  "program-respiratory": true,
  "program-norm": false,
};

const blankExposure: Omit<ExposureRecord, "id"> = {
  cohort: "",
  area: "Open Pit",
  agent: "Uranium in air",
  result: "",
  limit: "",
  status: "Watch",
  owner: "Radiation Officer",
  basis: "IAEA/Namibia RMP",
};

const blankAction: Omit<ActionItem, "id"> = {
  title: "",
  owner: "Radiation Protection",
  due: "This week",
  severity: "Medium",
  linkedArea: "Open Pit",
};

function statusClass(status: string) {
  if (status === "Exceedance" || status === "Critical") return "danger";
  if (status === "Watch" || status === "High") return "warn";
  return "ok";
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function Home() {
  const [activeTab, setActiveTab] = useState(tabs[0]);
  const [selectedArea, setSelectedArea] = useState("All Areas");
  const [exposureRecords, setExposureRecords] =
    useState<ExposureRecord[]>(initialExposureRows);
  const [actions, setActions] = useState<ActionItem[]>(initialActions);
  const [checklist, setChecklist] = useState<ChecklistState>(initialChecklist);
  const [newExposure, setNewExposure] = useState(blankExposure);
  const [newAction, setNewAction] = useState(blankAction);
  const [hydrated, setHydrated] = useState(false);
  const cloud = useCloud();
  const cloudMode = cloud.mode;
  const cloudSessionId = cloud.session?.user.id ?? null;

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved) as {
        exposureRecords?: ExposureRecord[];
        actions?: ActionItem[];
        checklist?: ChecklistState;
      };
      setExposureRecords(parsed.exposureRecords ?? initialExposureRows);
      setActions(parsed.actions ?? initialActions);
      setChecklist(parsed.checklist ?? initialChecklist);
    }
    setHydrated(true);
  }, []);

  // On cloud sign-in, hydrate actions/checklist from the workspace blob and
  // exposure records from the normalized eu_exposure_records table (authoritative).
  useEffect(() => {
    if (cloudMode !== "cloud" || !cloudSessionId) return;
    let active = true;
    (async () => {
      const state = await cloud.loadState();
      if (active && state) {
        if (Array.isArray(state.actions)) setActions(state.actions as ActionItem[]);
        if (state.checklist && typeof state.checklist === "object") {
          setChecklist(state.checklist as ChecklistState);
        }
      }
      const rows = await cloud.listExposure();
      if (!active) return;
      if (rows) {
        setExposureRecords(rows as ExposureRecord[]);
      } else if (state && Array.isArray(state.exposureRecords)) {
        setExposureRecords(state.exposureRecords as ExposureRecord[]);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudMode, cloudSessionId]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ exposureRecords, actions, checklist }),
    );
    if (cloudMode === "cloud" && cloudSessionId) {
      // Exposure records are authoritative in eu_exposure_records; they are also
      // mirrored into the workspace blob as a safe fallback for sessions where
      // the phase-2 schema is not yet installed (load prefers the table).
      const handle = setTimeout(() => {
        void cloud.saveState({ exposureRecords, actions, checklist });
      }, 800);
      return () => clearTimeout(handle);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions, checklist, exposureRecords, hydrated, cloudMode, cloudSessionId]);

  const filteredRows = useMemo(() => {
    if (selectedArea === "All Areas") return exposureRecords;
    return exposureRecords.filter((row) => row.area === selectedArea);
  }, [exposureRecords, selectedArea]);

  const visibleActions = useMemo(() => {
    if (selectedArea === "All Areas") return actions;
    return actions.filter((action) => action.linkedArea === selectedArea);
  }, [actions, selectedArea]);

  const openActions = actions.filter((action) => action.severity !== "Closed");
  const exceedances = exposureRecords.filter(
    (record) => record.status === "Exceedance",
  ).length;
  const checklistComplete = Object.values(checklist).filter(Boolean).length;
  const exposureIndex = Math.min(
    99,
    Math.round(
      areas.reduce((total, area) => total + area.score, 0) / areas.length +
        exceedances * 3 +
        openActions.filter((action) => action.severity === "Critical").length * 4,
    ),
  );

  async function addExposure() {
    if (!newExposure.cohort.trim() || !newExposure.result.trim()) return;
    const clean = {
      ...newExposure,
      cohort: newExposure.cohort.trim(),
      result: newExposure.result.trim(),
    };
    let inserted: ExposureRecord | null = null;
    if (cloudMode === "cloud" && cloudSessionId) {
      const remote = await cloud.addExposureRemote(clean);
      if (remote) inserted = remote as ExposureRecord;
    }
    const record = inserted ?? { ...clean, id: makeId("exp") };
    setExposureRecords((records) => [record, ...records]);
    if (clean.status === "Exceedance") {
      setActions((items) => [
        {
          id: makeId("act"),
          title: `Investigate ${clean.agent} result for ${clean.cohort}`,
          owner: clean.owner,
          due: "48 hours",
          severity: "High",
          linkedArea: clean.area,
        },
        ...items,
      ]);
    }
    setNewExposure(blankExposure);
  }

  function addAction() {
    if (!newAction.title.trim()) return;
    setActions((items) => [
      { ...newAction, id: makeId("act"), title: newAction.title.trim() },
      ...items,
    ]);
    setNewAction(blankAction);
  }

  function closeAction(id: string) {
    setActions((items) =>
      items.map((item) =>
        item.id === id ? { ...item, severity: "Closed", due: "Closed" } : item,
      ),
    );
  }

  function resetWorkspace() {
    setExposureRecords(initialExposureRows);
    setActions(initialActions);
    setChecklist(initialChecklist);
    setSelectedArea("All Areas");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand-block">
          <div className="brand-mark">EU</div>
          <div>
            <p className="eyebrow">Exposure Science</p>
            <h1>ExposomeUranium</h1>
          </div>
        </div>
        <nav className="nav-stack">
          {tabs.map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "nav-item active" : "nav-item"}
              onClick={() => setActiveTab(tab)}
              type="button"
            >
              <span>{tab}</span>
            </button>
          ))}
        </nav>
        <div className="shift-card">
          <p className="eyebrow">Current Shift</p>
          <strong>Day shift: Mining, processing and TSF active</strong>
          <span>
            {openActions.length} open actions and {exceedances} exceedance
            investigations require control-owner review.
          </span>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">IAEA-aligned uranium mine operating system</p>
            <h2>Occupational health, hygiene, radiation and exposome control</h2>
          </div>
          <div className="toolbar" aria-label="Dashboard controls">
            <AccountBadge cloud={cloud} />
            <select
              aria-label="Filter by mine area"
              value={selectedArea}
              onChange={(event) => setSelectedArea(event.target.value)}
            >
              <option>All Areas</option>
              {areas.map((area) => (
                <option key={area.name}>{area.name}</option>
              ))}
            </select>
            <button type="button" onClick={() => setActiveTab("Exposure Register")}>
              New Assessment
            </button>
            <button className="primary" type="button" onClick={() => setActiveTab("Action Control")}>
              Escalate Risk
            </button>
          </div>
        </header>

        <section className="hero-grid" aria-label="Executive indicators">
          <button
            className="metric-panel dominant metric-button"
            onClick={() => setActiveTab("Command")}
            type="button"
          >
            <p className="eyebrow">Exposure risk index</p>
            <div className="index-row">
              <strong>{exposureIndex}</strong>
              <span>{exposureIndex > 88 ? "Critical" : "High"}</span>
            </div>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${exposureIndex}%` }} />
            </div>
            <p>
              Integrated score from airborne contaminants, radiation dose,
              medical surveillance status, legal obligations, and overdue controls.
            </p>
          </button>
          <button className="metric-panel metric-button" onClick={() => setActiveTab("Exposure Register")} type="button">
            <p className="eyebrow">Radiation dose</p>
            <strong>0.82 mSv</strong>
            <span>Average YTD monitored worker dose against ALARA triggers</span>
          </button>
          <button className="metric-panel metric-button" onClick={() => setActiveTab("Exposure Register")} type="button">
            <p className="eyebrow">Exceedances</p>
            <strong>{exceedances}</strong>
            <span>Open investigations across hygiene and radiological agents</span>
          </button>
          <button className="metric-panel metric-button" onClick={() => setActiveTab("Medical Surveillance")} type="button">
            <p className="eyebrow">Medical due</p>
            <strong>252</strong>
            <span>Appointments due in the next 30 days</span>
          </button>
        </section>

        {activeTab === "Command" && (
          <>
            <section className="content-grid">
              <AreaRiskRegister
                selectedArea={selectedArea}
                setSelectedArea={setSelectedArea}
              />
              <ExposureTable rows={filteredRows} title="Latest personal and area monitoring" />
            </section>
            <ComplianceSummary
              checklist={checklist}
              setChecklist={setChecklist}
              checklistComplete={checklistComplete}
            />
            <ExposureScienceModel />
            <MasterMedicalSurveillance />
            <ExposureModelling />
            <StatisticalAnalysis />
            <BiologicalMonitoring />
            <CommunityExposure />
            <MonitoringEquipment />
            <OelLibrary />
            <section className="detail-grid">
              <SamplingPlan />
              <HealthSurveillance />
              <ActionPanel actions={visibleActions} closeAction={closeAction} />
            </section>
          </>
        )}

        {activeTab === "Exposure Register" && (
          <section className="workspace-grid">
            <article className="panel form-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Record exposure result</p>
                  <h3>New monitoring entry</h3>
                </div>
                <span className="badge">
                  {cloud.mode === "cloud" ? "Cloud - eu_exposure_records" : "Demo - saved locally"}
                </span>
              </div>
              <div className="form-grid">
                <label>
                  Cohort or worker group
                  <input
                    value={newExposure.cohort}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, cohort: event.target.value })
                    }
                    placeholder="e.g. Crusher night shift"
                  />
                </label>
                <label>
                  Mine area
                  <select
                    value={newExposure.area}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, area: event.target.value })
                    }
                  >
                    {areas.map((area) => (
                      <option key={area.name}>{area.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Agent
                  <select
                    value={newExposure.agent}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, agent: event.target.value })
                    }
                  >
                    <option>Uranium in air</option>
                    <option>Radon progeny</option>
                    <option>Gamma dose rate</option>
                    <option>Respirable crystalline silica</option>
                    <option>Acid mist</option>
                    <option>Noise dose</option>
                    <option>Uranium in urine</option>
                  </select>
                </label>
                <label>
                  Result
                  <input
                    value={newExposure.result}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, result: event.target.value })
                    }
                    placeholder="e.g. 0.62 DAC"
                  />
                </label>
                <label>
                  Limit or trigger
                  <input
                    value={newExposure.limit}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, limit: event.target.value })
                    }
                    placeholder="e.g. 1 DAC"
                  />
                </label>
                <label>
                  Status
                  <select
                    value={newExposure.status}
                    onChange={(event) =>
                      setNewExposure({
                        ...newExposure,
                        status: event.target.value as Status,
                      })
                    }
                  >
                    <option>Compliant</option>
                    <option>Watch</option>
                    <option>Exceedance</option>
                  </select>
                </label>
                <label>
                  Owner
                  <input
                    value={newExposure.owner}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, owner: event.target.value })
                    }
                  />
                </label>
                <label>
                  Compliance basis
                  <select
                    value={newExposure.basis}
                    onChange={(event) =>
                      setNewExposure({ ...newExposure, basis: event.target.value })
                    }
                  >
                    <option>IAEA/Namibia RMP</option>
                    <option>OHS hygiene limit</option>
                    <option>ALARA investigation level</option>
                    <option>Medical surveillance protocol</option>
                  </select>
                </label>
              </div>
              <button className="primary wide" type="button" onClick={addExposure}>
                Add Monitoring Record
              </button>
            </article>
            <ExposureTable rows={filteredRows} title="Exposure register" />
          </section>
        )}

        {activeTab === "Dose Records" && <DoseRecords cloud={cloud} />}

        {activeTab === "Personal Sampling" && (
          <section className="workspace-grid">
            <SamplingPlan />
            <PersonalSampling />
          </section>
        )}

        {activeTab === "Area Monitoring" && (
          <section className="program-workspace">
            <MonitoringEquipment />
            <OelLibrary />
          </section>
        )}

        {activeTab === "Medical Surveillance" && (
          <section className="program-workspace">
            <article className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Integrated occupational medicine</p>
                  <h3>Portable lifetime medical profile</h3>
                </div>
                <span className="badge">Connected app</span>
              </div>
              <p className="program-intro-text">
                Medical surveillance gains rigour when each worker carries a
                continuous, portable medical history. OccuPass provides a lifetime
                Occupational Medicine Profile that travels with the worker across
                employers - defeating the re-baselining trap and giving every
                fitness, exposure and health record a defensible longitudinal
                baseline.
              </p>
              <a
                className="integration-card"
                href="https://occupass.riskexposome360.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <h4>OccuPass</h4>
                <span>
                  Portable lifetime Occupational Medicine Profile for mine workers.
                  Continuous history across employers, medical fitness continuity
                  and worker-consented record portability.
                </span>
                <b>Open OccuPass -&gt;</b>
              </a>
            </article>
            <MasterMedicalSurveillance />
            <article className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Clinic queue</p>
                  <h3>Risk-based occupational medicine execution</h3>
                </div>
                <span className="badge">252 due</span>
              </div>
              <div className="followup-grid">
                <div>
                  <strong>High priority</strong>
                  <span>11 uranium-in-urine repeat samples</span>
                </div>
                <div>
                  <strong>Respiratory</strong>
                  <span>36 spirometry appointments for silica cohort</span>
                </div>
                <div>
                  <strong>Hearing</strong>
                  <span>124 audiometry renewals from mobile fleet</span>
                </div>
                <div>
                  <strong>Fitness to work</strong>
                  <span>43 RPE fit-test renewals for contractors</span>
                </div>
              </div>
            </article>
          </section>
        )}

        {activeTab === "Exposure Modelling" && (
          <section className="program-workspace">
            <ExposureModelling />
            <ExposureScienceModel />
          </section>
        )}

        {activeTab === "Statistical Analysis" && (
          <section className="program-workspace">
            <StatisticalAnalysisTool />
            <StatisticalAnalysis />
            <ExposureModelling />
          </section>
        )}

        {activeTab === "Biological Monitoring" && (
          <section className="program-workspace">
            <BiologicalMonitoringTool />
            <BiologicalMonitoring />
            <MasterMedicalSurveillance />
          </section>
        )}

        {activeTab === "Community Exposure" && (
          <section className="program-workspace">
            <CommunityExposureTool />
            <CommunityExposure />
            <ExposureScienceModel />
          </section>
        )}

        {activeTab === "Uranium Programs" && (
          <section className="program-workspace">
            <UraniumPrograms checklist={checklist} setChecklist={setChecklist} />
            <ExposureScienceModel />
          </section>
        )}

        {activeTab === "OEL Library" && (
          <section className="program-workspace">
            <OelLibrary />
            <MonitoringEquipment />
          </section>
        )}

        {activeTab === "Compliance Matrix" && (
          <ComplianceSummary
            checklist={checklist}
            setChecklist={setChecklist}
            checklistComplete={checklistComplete}
          />
        )}

        {activeTab === "Chemical Management" && <ChemicalManagementModule />}

        {activeTab === "Evidence Integrity" && (
          <EvidenceModule records={exposureRecords} cloud={cloud} />
        )}

        {activeTab === "Sustainability" && <SustainabilityModule />}

        {activeTab === "Reports" && (
          <ReportsModule
            data={{
              exposureRecords,
              actions,
              checklist,
              areas,
              legalFramework,
              healthCohorts,
              masterMedicalPrograms,
              exposureIndex,
              exceedances,
            }}
          />
        )}

        {activeTab === "Action Control" && (
          <section className="workspace-grid">
            <article className="panel form-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Corrective action</p>
                  <h3>Create and assign control</h3>
                </div>
                <button className="quiet-button" type="button" onClick={resetWorkspace}>
                  Reset Demo
                </button>
              </div>
              <div className="form-grid">
                <label className="span-2">
                  Action title
                  <input
                    value={newAction.title}
                    onChange={(event) =>
                      setNewAction({ ...newAction, title: event.target.value })
                    }
                    placeholder="e.g. Replace failed radon monitor pump"
                  />
                </label>
                <label>
                  Owner
                  <input
                    value={newAction.owner}
                    onChange={(event) =>
                      setNewAction({ ...newAction, owner: event.target.value })
                    }
                  />
                </label>
                <label>
                  Due
                  <input
                    value={newAction.due}
                    onChange={(event) =>
                      setNewAction({ ...newAction, due: event.target.value })
                    }
                  />
                </label>
                <label>
                  Severity
                  <select
                    value={newAction.severity}
                    onChange={(event) =>
                      setNewAction({
                        ...newAction,
                        severity: event.target.value as Severity,
                      })
                    }
                  >
                    <option>Critical</option>
                    <option>High</option>
                    <option>Medium</option>
                  </select>
                </label>
                <label>
                  Linked area
                  <select
                    value={newAction.linkedArea}
                    onChange={(event) =>
                      setNewAction({ ...newAction, linkedArea: event.target.value })
                    }
                  >
                    {areas.map((area) => (
                      <option key={area.name}>{area.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button className="primary wide" type="button" onClick={addAction}>
                Add Corrective Action
              </button>
            </article>
            <ActionPanel actions={visibleActions} closeAction={closeAction} />
          </section>
        )}

        <footer className="app-credit">
          <p>
            developed based on Exposure Science by <strong>Mpho Packer Motlhabane</strong>{" "}
            (MSc Occ Hygiene, MAIOH, BOHS AFOH)
          </p>
          <span>
            {cloud.mode === "cloud"
              ? `Cloud workspace - signed in as ${cloud.email}`
              : cloud.configured
                ? "Demo mode - sign in to sync securely to the cloud"
                : "Demo mode - local workspace"}
          </span>
        </footer>
      </section>
      <AuthPanel cloud={cloud} />
    </main>
  );
}

function AreaRiskRegister({
  selectedArea,
  setSelectedArea,
}: {
  selectedArea: string;
  setSelectedArea: (area: string) => void;
}) {
  return (
    <article className="panel risk-map">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Area risk register</p>
          <h3>Mine exposure profile</h3>
        </div>
        <span className="badge">ALARA control view</span>
      </div>
      <div className="area-list">
        {areas.map((area) => (
          <button
            type="button"
            key={area.name}
            className={selectedArea === area.name ? "area-row selected" : "area-row"}
            onClick={() => setSelectedArea(area.name)}
          >
            <span>
              <strong>{area.name}</strong>
              <small>{area.cohort}</small>
            </span>
            <span className={`pill ${statusClass(area.risk)}`}>{area.risk}</span>
            <span className="score-line">
              <i style={{ width: `${area.score}%` }} />
            </span>
            <span className="agent-text">{area.agent}</span>
            <span className="trend">{area.trend}</span>
          </button>
        ))}
      </div>
    </article>
  );
}

function ExposureTable({
  rows,
  title,
}: {
  rows: ExposureRecord[];
  title: string;
}) {
  return (
    <article className="panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Exposure register</p>
          <h3>{title}</h3>
        </div>
        <span className="badge">{rows.length} records</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Cohort</th>
              <th>Agent</th>
              <th>Result</th>
              <th>Limit</th>
              <th>Status</th>
              <th>Basis</th>
              <th>Owner</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.cohort}</strong>
                  <small>{row.area}</small>
                </td>
                <td>{row.agent}</td>
                <td>{row.result}</td>
                <td>{row.limit}</td>
                <td>
                  <span className={`pill ${statusClass(row.status)}`}>
                    {row.status}
                  </span>
                </td>
                <td>{row.basis}</td>
                <td>{row.owner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function ComplianceSummary({
  checklist,
  setChecklist,
  checklistComplete,
}: {
  checklist: ChecklistState;
  setChecklist: Dispatch<SetStateAction<ChecklistState>>;
  checklistComplete: number;
}) {
  return (
    <section className="compliance-grid" aria-label="Legal compliance basis">
      <article className="panel legal-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Legal and standards basis</p>
            <h3>IAEA and Namibian radiation compliance matrix</h3>
          </div>
          <span className="badge">{checklistComplete}/4 controls ready</span>
        </div>
        <div className="legal-list">
          {legalFramework.map((item) => (
            <label className="legal-item checkable" key={item.source}>
              <input
                type="checkbox"
                checked={Boolean(checklist[item.id])}
                onChange={(event) =>
                  setChecklist((current) => ({
                    ...current,
                    [item.id]: event.target.checked,
                  }))
                }
              />
              <div>
                <strong>{item.source}</strong>
                <small>{item.focus}</small>
              </div>
              <span>{item.evidence}</span>
              <b>{checklist[item.id] ? item.status : "Needs evidence"}</b>
            </label>
          ))}
        </div>
      </article>

      <article className="panel duty-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Radiation protection duties</p>
            <h3>Control objectives</h3>
          </div>
        </div>
        <div className="duty-list">
          <span>Classify exposed workers and controlled/supervised areas</span>
          <span>Track TLD, internal dose, radon progeny and uranium-in-urine trends</span>
          <span>Trigger ALARA review before statutory dose limits are approached</span>
          <span>Retain exposure, calibration, incident and training evidence</span>
        </div>
      </article>
    </section>
  );
}

function MasterMedicalSurveillance() {
  const totalDue = masterMedicalPrograms.reduce((total, item) => total + item.due, 0);

  return (
    <section className="program-grid" aria-label="Master occupational medical surveillance program">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Master occupational medical surveillance</p>
            <h3>Risk-based occupational medicine execution program</h3>
          </div>
          <span className="badge">{totalDue} clinical actions due</span>
        </div>
        <p>
          Surveillance is scheduled from exposure science evidence: similar exposure
          groups, occupational hygiene results, radiation dose records, bioassay,
          task history, controls, and individual medical restrictions.
        </p>
      </article>
      {masterMedicalPrograms.map((item) => (
        <article className="panel program-card" key={item.program}>
          <div className="program-title">
            <div>
              <p className="eyebrow">{item.due} due</p>
              <h3>{item.program}</h3>
            </div>
            <span className="pill warn">Risk based</span>
          </div>
          <dl className="program-facts">
            <div>
              <dt>Entry trigger</dt>
              <dd>{item.trigger}</dd>
            </div>
            <div>
              <dt>Schedule</dt>
              <dd>{item.schedule}</dd>
            </div>
            <div>
              <dt>Clinical execution</dt>
              <dd>{item.tests}</dd>
            </div>
            <div>
              <dt>Exposure science basis</dt>
              <dd>{item.riskBasis}</dd>
            </div>
          </dl>
        </article>
      ))}
    </section>
  );
}

function ExposureModelling() {
  return (
    <section className="program-grid" aria-label="Exposure modelling software">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Exposure modelling software</p>
            <h3>Predict, prioritise and reconstruct exposure</h3>
          </div>
          <span className="badge">SEG + dose engine</span>
        </div>
        <p>
          The modelling layer links occupational hygiene measurements, radiation
          science, control performance, time-location history and medical triggers
          into one defensible exposure narrative.
        </p>
      </article>
      {exposureModels.map((model) => (
        <article className="panel model-card" key={model.model}>
          <div className="program-title">
            <div>
              <p className="eyebrow">Model</p>
              <h3>{model.model}</h3>
            </div>
            <span className={`pill ${statusClass(model.status)}`}>{model.status}</span>
          </div>
          <div className="model-flow">
            <div>
              <b>Inputs</b>
              <span>{model.inputs}</span>
            </div>
            <div>
              <b>Output</b>
              <span>{model.output}</span>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}

function StatisticalAnalysis() {
  return (
    <section className="program-grid" aria-label="Statistical exposure analysis module">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Statistical analysis</p>
            <h3>Exposure decision analytics engine</h3>
          </div>
          <span className="badge">AIHA / Bayesian / Monte Carlo</span>
        </div>
        <p>
          This module turns sample results into decisions: SEG acceptability,
          probability of exceedance, posterior exposure bands, uncertainty
          intervals, control drift alerts and defensible recommendations for
          medical surveillance and ALARA action.
        </p>
      </article>
      {statisticalTools.map((tool) => (
        <article className="panel model-card" key={tool.tool}>
          <div className="program-title">
            <div>
              <p className="eyebrow">Method</p>
              <h3>{tool.tool}</h3>
            </div>
            <span className="pill ok">Analysis-ready</span>
          </div>
          <div className="model-flow">
            <div>
              <b>Statistical method</b>
              <span>{tool.method}</span>
            </div>
            <div>
              <b>Decision output</b>
              <span>{tool.output}</span>
            </div>
            <div>
              <b>Exposure use case</b>
              <span>{tool.application}</span>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}

function CommunityExposure() {
  return (
    <section className="program-grid" aria-label="Community exposure modelling">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Community exposure modelling</p>
            <h3>Mine-to-community exposure science model</h3>
          </div>
          <span className="badge">Public receptor model</span>
        </div>
        <p>
          Community modelling follows the same source-pathway-receptor-dose-health
          logic, but adds public receptors, land use, meteorology, food and water
          pathways, sensitive groups and uncertainty communication.
        </p>
      </article>
      {communityModels.map((model) => (
        <article className="panel model-card" key={model.model}>
          <div className="program-title">
            <div>
              <p className="eyebrow">Community pathway</p>
              <h3>{model.model}</h3>
            </div>
            <span className="pill ok">Mapped</span>
          </div>
          <dl className="program-facts">
            <div>
              <dt>Pathway</dt>
              <dd>{model.pathway}</dd>
            </div>
            <div>
              <dt>Receptors</dt>
              <dd>{model.receptors}</dd>
            </div>
            <div>
              <dt>Evidence</dt>
              <dd>{model.evidence}</dd>
            </div>
          </dl>
        </article>
      ))}
    </section>
  );
}

function BiologicalMonitoring() {
  return (
    <section className="program-grid" aria-label="Integrated biological monitoring">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Integrated biological monitoring</p>
            <h3>Uranium mining bio-monitoring and health signal program</h3>
          </div>
          <span className="badge">Bioassay + dose + medicine</span>
        </div>
        <p>
          Biological monitoring connects uranium intake evidence with external
          dose, occupational hygiene results, task history, renal health,
          respiratory surveillance and occupational physician decisions.
        </p>
      </article>
      {biologicalMonitoringPrograms.map((program) => (
        <article className="panel program-card" key={program.program}>
          <div className="program-title">
            <div>
              <p className="eyebrow">Bio-monitoring program</p>
              <h3>{program.program}</h3>
            </div>
            <span className="pill warn">Clinical link</span>
          </div>
          <dl className="program-facts">
            <div>
              <dt>Analyte / signal</dt>
              <dd>{program.analyte}</dd>
            </div>
            <div>
              <dt>Trigger</dt>
              <dd>{program.trigger}</dd>
            </div>
            <div>
              <dt>Decision rule</dt>
              <dd>{program.decision}</dd>
            </div>
          </dl>
        </article>
      ))}
    </section>
  );
}

function PersonalSampling() {
  return (
    <article className="panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Personal sampling and dosimetry</p>
          <h3>Worker-worn monitoring plan</h3>
        </div>
        <span className="badge">EPD + pump + noise</span>
      </div>
      <div className="equipment-list">
        {personalSamplingTools.map((tool) => (
          <div className="equipment-item" key={tool.instrument}>
            <b>{tool.maker}</b>
            <div>
              <strong>{tool.instrument}</strong>
              <small>{tool.use}</small>
            </div>
            <span>{tool.signal}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

function MonitoringEquipment() {
  return (
    <section className="program-grid" aria-label="Area monitoring equipment">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Area monitoring</p>
            <h3>Fixed and mobile monitoring equipment library</h3>
          </div>
          <span className="badge">TSI / SKC / Svantek / Trolex</span>
        </div>
        <p>
          Equipment is selected by exposure pathway: real-time particulate trends,
          gravimetric reference sampling, personal noise dose, gamma/contamination
          surveys, radon progeny and controlled-area alarms.
        </p>
      </article>
      {areaMonitoringTools.map((tool) => (
        <article className="panel equipment-card" key={`${tool.maker}-${tool.instrument}`}>
          <p className="eyebrow">{tool.maker}</p>
          <h3>{tool.instrument}</h3>
          <span>{tool.use}</span>
          <b>{tool.area}</b>
        </article>
      ))}
    </section>
  );
}

function OelLibrary() {
  return (
    <article className="panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">OEL and radiation reference library</p>
          <h3>Exposure limits linked to medical and control programs</h3>
        </div>
        <span className="badge">Review before legal use</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Agent</th>
              <th>OEL / Reference value</th>
              <th>Program response</th>
            </tr>
          </thead>
          <tbody>
            {oelLibrary.map((item) => (
              <tr key={item.agent}>
                <td>
                  <strong>{item.agent}</strong>
                </td>
                <td>{item.limit}</td>
                <td>{item.program}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function UraniumPrograms({
  checklist,
  setChecklist,
}: {
  checklist: ChecklistState;
  setChecklist: Dispatch<SetStateAction<ChecklistState>>;
}) {
  const programKeys = [
    "program-dose",
    "program-radon",
    "program-bioassay",
    "program-respiratory",
    "program-norm",
  ];
  const complete = programKeys.filter((key) => checklist[key]).length;

  return (
    <section className="program-grid" aria-label="Uranium exposure and health programs">
      <article className="panel program-intro">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Uranium-specific health programs</p>
            <h3>Exposure science operating model</h3>
          </div>
          <span className="badge">{complete}/{programKeys.length} programs verified</span>
        </div>
        <p>
          Each program starts with the exposure source, follows the pathway to a
          similar exposure group or worker, reconstructs dose, then connects the
          evidence to medical surveillance and control decisions.
        </p>
      </article>

      {uraniumPrograms.map((program, index) => {
        const key = programKeys[index] ?? `program-${index}`;
        return (
          <article className="panel program-card" key={program.name}>
            <div className="program-title">
              <div>
                <p className="eyebrow">{program.principle} principle</p>
                <h3>{program.name}</h3>
              </div>
              <span className={`pill ${statusClass(program.status)}`}>
                {program.status}
              </span>
            </div>
            <dl className="program-facts">
              <div>
                <dt>Exposure focus</dt>
                <dd>{program.exposure}</dd>
              </div>
              <div>
                <dt>Health program</dt>
                <dd>{program.health}</dd>
              </div>
              <div>
                <dt>Current signal</dt>
                <dd>{program.metrics}</dd>
              </div>
            </dl>
            <label className="program-check">
              <input
                type="checkbox"
                checked={Boolean(checklist[key])}
                onChange={(event) =>
                  setChecklist((current) => ({
                    ...current,
                    [key]: event.target.checked,
                  }))
                }
              />
              Evidence pack reviewed by program owner
            </label>
          </article>
        );
      })}
    </section>
  );
}

function ExposureScienceModel() {
  return (
    <section className="science-panel" aria-label="Exposure science principles">
      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Exposure science principles</p>
            <h3>Source-to-health traceability</h3>
          </div>
          <span className="badge">Exposome logic</span>
        </div>
        <div className="science-steps">
          {exposureSciencePrinciples.map((principle) => (
            <div className="science-step" key={principle.step}>
              <b>{principle.step}</b>
              <strong>{principle.title}</strong>
              <span>{principle.detail}</span>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}

function SamplingPlan() {
  return (
    <article className="panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Sampling plan</p>
          <h3>Campaign control</h3>
        </div>
      </div>
      <div className="campaign-list">
        {samplingPlan.map(([agent, scope, count, status]) => (
          <div className="campaign" key={agent}>
            <span>
              <strong>{agent}</strong>
              <small>{scope}</small>
            </span>
            <b>{count}</b>
            <em>{status}</em>
          </div>
        ))}
      </div>
    </article>
  );
}

function HealthSurveillance() {
  return (
    <article className="panel health-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Health surveillance</p>
          <h3>Cohort compliance</h3>
        </div>
      </div>
      <div className="health-stack">
        {healthCohorts.map((cohort) => (
          <div className="health-row" key={cohort.label}>
            <div>
              <strong>{cohort.label}</strong>
              <span>{cohort.value.toLocaleString()} workers enrolled</span>
            </div>
            <div
              className="donut"
              style={{ "--accent": cohort.color } as CSSProperties}
            >
              {cohort.due}
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

function ActionPanel({
  actions,
  closeAction,
}: {
  actions: ActionItem[];
  closeAction: (id: string) => void;
}) {
  return (
    <article className="panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Action control</p>
          <h3>Critical follow-up</h3>
        </div>
        <span className="badge">{actions.length} shown</span>
      </div>
      <div className="action-list">
        {actions.map((action) => (
          <div className="action-item" key={action.id}>
            <span className={`rail ${statusClass(action.severity)}`} />
            <div>
              <strong>{action.title}</strong>
              <small>
                {action.owner} / {action.linkedArea}
              </small>
            </div>
            <span>
              <b>{action.due}</b>
              <i>{action.severity}</i>
            </span>
            <button
              className="close-button"
              disabled={action.severity === "Closed"}
              type="button"
              onClick={() => closeAction(action.id)}
            >
              Close
            </button>
          </div>
        ))}
      </div>
    </article>
  );
}
