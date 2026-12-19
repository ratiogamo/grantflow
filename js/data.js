/* GrantFlow — seed data for the clickable prototype.
 * Opportunities marked source:"grants_gov" are real records pulled live from the
 * Grants.gov public API on 2026-12-19. Others are representative SBIR/STTR-style
 * entries shaped like real solicitations so the demo is coherent. */
window.GF_DATA = (function () {
  const company = {
    id: "c1",
    legalName: "CyberBio Defense, Inc.",
    dba: "Quantum-AI Biosecurity Platform",
    entityType: "C-Corporation",
    state: "Delaware",
    yearFounded: 2025,
    employeeBand: "11-50",
    naics: ["541511", "541715", "621330"],
    ownershipUsPct: 100,
    ownershipVcFlag: false,
    socio: { hubzone: false, wosb: false, sdvob: false, eight_a: false },
    rdFocus: [
      "post-quantum cryptography", "lattice-based encryption", "genomic data security",
      "federated learning", "capsule networks", "biomedical AI", "PQC key management",
      "HIPAA", "bioinformatics pipelines"
    ],
    capabilities:
      "Post-quantum cryptography platform securing genomic data, biomedical AI, and national " +
      "medical security. Phase 1 ships a NIST-standardized PQC genomic vault (Kyber/ML-KEM, " +
      "Dilithium/ML-DSA) with HSM-backed key management and revocable access tokens. Phase 2 " +
      "adds capsule-network diagnostics and federated post-quantum machine learning.",
    uei: null,
    ein: null,
  };

  const readiness = {
    sam_gov: { status: "action_needed", label: "SAM.gov / UEI", detail: "No UEI on file. Register at sam.gov (1–4 weeks)." },
    cmmc: { status: "unknown", label: "CMMC posture", detail: "Not assessed. Required for DoD topics (Level 2 self)." },
    itar: { status: "unknown", label: "ITAR / EAR", detail: "Defense topics may restrict foreign nationals. Review before DoD bids." },
    dms: { status: "inapplicable", label: "DMS / Genomic Sharing", detail: "Applies only if NIH human-genomic data is generated." },
  };

  // Fit score breakdown weights (see spec §8.3)
  const opportunities = [
    {
      id: "o1",
      source: "grants_gov",
      number: "DAF27BZ03-DV046",
      title: "PATRIOT — Post-Quantum Cryptography for Trusted Embedded & Mission Systems",
      agency: "Department of the Air Force — AFRL",
      agencyCode: "DAF",
      status: "posted",
      phase: "SBIR Direct-to-Phase II",
      fundingCategory: "Advanced Computing & Software / Quantum Science",
      award: { floor: 1000000, ceiling: 2000000 },
      postingDate: "2026-12-02",
      deadline: "2027-02-03",
      eligibility: "US small business <500 employees; >50% US ownership; ITAR/EAR disclosure required; CMMC Level 2 (self).",
      eligibilityCodes: ["for_profit", "us_small_business"],
      summary:
        "Integrate NIST-standardized PQC (CNSA 2.0) into FPGA/ASIC/SoC and embedded platforms with " +
        "crypto-agile architectures, secure boot, Root-of-Trust, and trusted key management. TRL 6–7 prototypes.",
      fitScore: 91,
      fitFactors: [
        { label: "Semantic match to PQC + key management", weight: 0.45, points: 41 },
        { label: "Agency affinity (DoD / Quantum Science)", weight: 0.15, points: 14 },
        { label: "Eligibility gate passed", weight: 0, points: 0 },
        { label: "Award size fits stage", weight: 0.10, points: 9 },
        { label: "Deadline feasibility", weight: 0.10, points: 7 },
      ],
      requirements: [
        { key: "tech", label: "Technical Volume (objective, approach, metrics)", done: false },
        { key: "cost", label: "Cost Volume / budget justification", done: false },
        { key: "past", label: "Past performance & TRL 3–4 feasibility evidence", done: false },
        { key: "itar", label: "ITAR/EAR + foreign-national disclosure", done: false },
        { key: "cmmc", label: "CMMC Level 2 self-assessment", done: false },
        { key: "transition", label: "Transition plan to programs of record", done: false },
      ],
      milestones: [
        { name: "Read solicitation + topic-author Q&A", due: "2026-12-20", done: true },
        { name: "Confirm TRL evidence (non-SBIR feasibility)", due: "2027-01-05", done: false },
        { name: "Draft technical + cost volumes", due: "2027-01-19", done: false },
        { name: "Internal review + submit", due: "2027-01-27", done: false },
      ],
      inPipeline: true,
      pipelineStatus: "evaluating",
    },
    {
      id: "o2",
      source: "grants_gov",
      number: "N00173-24-S-BA01",
      title: "Naval Research Laboratory — Long Range Broad Agency Announcement (Basic & Applied Research)",
      agency: "Department of the Navy — Naval Research Laboratory",
      agencyCode: "DOD-ONR-NRL",
      status: "posted",
      phase: "BAA",
      fundingCategory: "Science & Technology / R&D",
      award: { floor: null, ceiling: null },
      postingDate: "2024-03-01",
      deadline: "2026-12-30",
      eligibility: "Open BAA; US entities; see synopsis for restrictions.",
      eligibilityCodes: ["open"],
      summary:
        "Long-range BAA soliciting basic and applied research proposals across NRL's technical areas, " +
        "including information sciences, cybersecurity, and quantum technologies.",
      fitScore: 74,
      fitFactors: [
        { label: "Semantic match (cybersecurity / quantum)", weight: 0.45, points: 33 },
        { label: "Agency affinity (Navy research)", weight: 0.15, points: 11 },
        { label: "Award size flexibility", weight: 0.10, points: 8 },
        { label: "Deadline feasibility (closing soon)", weight: 0.10, points: 4 },
      ],
      requirements: [
        { key: "white", label: "White paper / proposal per BAA format", done: false },
        { key: "tech", label: "Technical approach", done: false },
        { key: "past", label: "Past performance", done: false },
      ],
      milestones: [
        { name: "Review BAA areas of interest", due: "2026-12-20", done: true },
        { name: "Prepare proposal", due: "2026-12-28", done: false },
      ],
      inPipeline: true,
      pipelineStatus: "discovered",
    },
    {
      id: "o3",
      source: "sbir_nih",
      number: "NIH-SBIR-PARENT",
      title: "NIH SBIR — Genomic Data Security, Privacy & Secure Biomedical AI (Parent)",
      agency: "National Institutes of Health (NIMHD / NLM / NHGRI)",
      agencyCode: "HHS-NIH",
      status: "forecasted",
      phase: "SBIR Phase I → Phase II",
      fundingCategory: "Science & Technology / R&D",
      award: { floor: 250000, ceiling: 2250000 },
      postingDate: "2026-12-15",
      deadline: "2027-02-15",
      eligibility: "US for-profit small business <500 employees; >50% US citizen/PR ownership; PI resides in US.",
      eligibilityCodes: ["for_profit", "us_small_business"],
      summary:
        "Fund R&D with commercialization potential in genomic data protection, privacy-preserving " +
        "analysis, and secure health-AI. Strong fit for PQC-encrypted genomic vaults and federated learning.",
      fitScore: 88,
      fitFactors: [
        { label: "Semantic match (genomic security + health AI)", weight: 0.45, points: 40 },
        { label: "Agency affinity (NIH genomic programs)", weight: 0.15, points: 15 },
        { label: "Award size fits stage (Phase I+II)", weight: 0.10, points: 10 },
        { label: "Deadline feasibility", weight: 0.10, points: 8 },
      ],
      requirements: [
        { key: "sig", label: "Significance", done: false },
        { key: "inn", label: "Innovation", done: false },
        { key: "app", label: "Approach", done: false },
        { key: "comm", label: "Commercialization Plan", done: false },
        { key: "dms", label: "Data Management & Sharing Plan", done: false },
        { key: "bios", label: "Biosketches", done: false },
      ],
      milestones: [
        { name: "Pick awarding component (NLM/NHGRI)", due: "2026-12-22", done: false },
        { name: "Line up NIH All of Us LOI", due: "2027-01-10", done: false },
        { name: "Draft research strategy", due: "2027-01-25", done: false },
        { name: "Submit via Grants.gov", due: "2027-02-08", done: false },
      ],
      inPipeline: true,
      pipelineStatus: "drafting",
    },
    {
      id: "o4",
      source: "sbir_nsf",
      number: "NSF-SBIR-CYBER-PQC",
      title: "NSF SBIR — Cybersecurity & Authentication: Post-Quantum Cryptography",
      agency: "National Science Foundation",
      agencyCode: "NSF",
      status: "posted",
      phase: "SBIR Phase I / Fast-Track",
      fundingCategory: "Cryptography & Cybersecurity",
      award: { floor: 225000, ceiling: 305000 },
      postingDate: "2026-11-20",
      deadline: "2027-01-31",
      eligibility: "US small business <500 employees; >50% US citizen/PR equity; not majority VC/PE-owned; PI ≥20 hrs/wk.",
      eligibilityCodes: ["for_profit", "us_small_business"],
      summary:
        "Deep-tech commercialization in cryptography including post-quantum algorithms, crypto-agile " +
        "libraries, and secure key management. Ideal for the PQC library + PQ authentication-token stack.",
      fitScore: 85,
      fitFactors: [
        { label: "Semantic match (PQC algorithms / crypto-agility)", weight: 0.45, points: 39 },
        { label: "Agency affinity (NSF cyber topic)", weight: 0.15, points: 13 },
        { label: "Award size fits stage", weight: 0.10, points: 9 },
        { label: "Broader impacts (national security)", weight: 0.20, points: 16 },
      ],
      requirements: [
        { key: "sum", label: "Project Summary", done: false },
        { key: "desc", label: "Project Description (Intellectual Merit + Broader Impacts)", done: false },
        { key: "comm", label: "Commercialization Potential", done: false },
        { key: "budget", label: "Budget Justification", done: false },
      ],
      milestones: [
        { name: "Register on seedfund.nsf.gov", due: "2026-12-21", done: true },
        { name: "Draft intellectual merit + broader impacts", due: "2027-01-12", done: false },
        { name: "Submit", due: "2027-01-24", done: false },
      ],
      inPipeline: true,
      pipelineStatus: "evaluating",
    },
    {
      id: "o5",
      source: "barda",
      number: "BARDA-EZBAA-HS",
      title: "BARDA EZ-BAA — Health Security Innovation (Enabling Technologies)",
      agency: "HHS — BARDA / ASPR (DRIVe)",
      agencyCode: "HHS-BARDA",
      status: "posted",
      phase: "EZ-BAA (rolling)",
      fundingCategory: "Health Security / Biodefense",
      award: { floor: 250000, ceiling: 750000 },
      postingDate: "2026-10-01",
      deadline: null,
      eligibility: "Small businesses encouraged; for-profit, nonprofit, universities. No cost-share historically.",
      eligibilityCodes: ["open", "for_profit"],
      summary:
        "Advanced development of health-security technologies. Angle: secure pharma pipelines, " +
        "pandemic-forecasting AI integrity, and tamper-proof genomic surveillance as enabling tech.",
      fitScore: 68,
      fitFactors: [
        { label: "Semantic match (secure pharma / bio-surveillance)", weight: 0.45, points: 30 },
        { label: "Agency affinity (biodefense)", weight: 0.15, points: 10 },
        { label: "Award size fits stage", weight: 0.10, points: 8 },
        { label: "Product-fit caveat (enabling tech framing needed)", weight: 0.20, points: 12 },
      ],
      requirements: [
        { key: "concept", label: "Concept paper / white paper", done: false },
        { key: "tech", label: "Technical approach + health-security linkage", done: false },
        { key: "commercial", label: "Commercialization & scale plan", done: false },
      ],
      milestones: [
        { name: "Frame as health-security enabler", due: "2027-01-05", done: false },
        { name: "Submit via EZ-BAA", due: "2027-01-20", done: false },
      ],
      inPipeline: false,
      pipelineStatus: "discovered",
    },
    {
      id: "o6",
      source: "grants_gov",
      number: "W911NF-20-S-0008",
      title: "United States Military Academy — Broad Agency Announcement",
      agency: "Department of the Army — Materiel Command / West Point",
      agencyCode: "DOD-AMC",
      status: "posted",
      phase: "BAA",
      fundingCategory: "Science & Technology / R&D",
      award: { floor: null, ceiling: null },
      postingDate: "2020-04-01",
      deadline: "2029-03-31",
      eligibility: "Institutions of higher education, industry, others per synopsis.",
      eligibilityCodes: ["open"],
      summary:
        "USMA BAA soliciting basic and applied research proposals across Army-relevant technical " +
        "areas, including cyber, quantum, and secure systems.",
      fitScore: 62,
      fitFactors: [
        { label: "Semantic match (secure systems / cyber)", weight: 0.45, points: 27 },
        { label: "Agency affinity (Army research)", weight: 0.15, points: 9 },
        { label: "Long runway (low urgency)", weight: 0.10, points: 5 },
      ],
      requirements: [
        { key: "proposal", label: "Proposal per BAA format", done: false },
        { key: "past", label: "Past performance", done: false },
      ],
      milestones: [{ name: "Evaluate fit vs priorities", due: "2027-03-01", done: false }],
      inPipeline: false,
      pipelineStatus: "discovered",
    },
  ];

  // Draft for the NIH opportunity (o3) — demonstrates guardrailed AI + placeholders
  const draft = {
    id: "d1",
    opportunityId: "o3",
    status: "in-review",
    acceptedVersion: 0,
    sections: [
      {
        key: "sig", label: "Significance",
        content:
          "Whole-genome sequencing is scaling at population level through NIH All of Us, UK BioBank, " +
          "and federal DOD/VA programs [NEEDS INPUT: cite specific program volumes]. Genomes are " +
          "immutable identifiers: once exfiltrated under classical encryption, they remain decryptable " +
          "by future quantum adversaries. NIST has finalized post-quantum standards (FIPS 203/204/205) " +
          "and federal migration is mandated, yet genomic data pipelines remain largely unprotected. " +
          "[NEEDS INPUT: quantified breach/incident statistics or market loss figure].",
        placeholders: ["cite specific program volumes", "quantified breach/incident statistics"],
        guardrailStatus: "pass",
        inputsCited: ["capabilities", "rdFocus:genomic data security"],
      },
      {
        key: "inn", label: "Innovation",
        content:
          "We introduce a post-quantum genomic vault that pairs lattice-based key encapsulation " +
          "(ML-KEM) and digital signatures (ML-DSA) with revocable, time-bound access tokens and " +
          "HSM-backed key management — a combination not offered by general-purpose cloud KMS. " +
          "A planned federated post-quantum machine-learning layer lets institutions co-train " +
          "diagnostic models without moving patient data.",
        placeholders: [],
        guardrailStatus: "pass",
        inputsCited: ["capabilities:PQC vault", "rdFocus:federated learning"],
      },
      {
        key: "app", label: "Approach",
        content:
          "Aim 1 — Build and benchmark the PQC genomic vault (encryption at rest/in transit, key " +
          "management, audit logging). Aim 2 — Validate access-control and revocation semantics with " +
          "a partner genomics program [NEEDS INPUT: named pilot partner + data volume]. Aim 3 — " +
          "Evaluate performance overhead against baseline to confirm clinical practicality. " +
          "[NEEDS INPUT: milestones, success metrics, and go/no-go criteria per aim].",
        placeholders: ["named pilot partner + data volume", "milestones, success metrics, and go/no-go criteria per aim"],
        guardrailStatus: "warn",
        inputsCited: ["capabilities:Phase 1 vault"],
      },
      {
        key: "comm", label: "Commercialization Plan",
        content:
          "Revenue streams: platform licenses ($75K–$250K/yr per vault instance), per-genome " +
          "transaction fees, and integration services. Early adopters are federal genomics programs " +
          "and academic medical centers migrating under NIST PQC mandates. [NEEDS INPUT: confirmed " +
          "LOIs or pipeline value to substantiate early-revenue claims].",
        placeholders: ["confirmed LOIs or pipeline value"],
        guardrailStatus: "warn",
        inputsCited: ["capabilities:revenue model"],
      },
    ],
  };

  const pipelineColumns = [
    { key: "discovered", label: "Discovered" },
    { key: "evaluating", label: "Evaluating" },
    { key: "drafting", label: "Drafting" },
    { key: "internal-review", label: "Internal Review" },
    { key: "submitted", label: "Submitted" },
  ];

  return { company, readiness, opportunities, draft, pipelineColumns };
})();
