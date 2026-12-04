// How patients can access their own records, by region. Only facts read from official pages are stated.
import type { Status } from "./status";
import { VERIFIED_ON } from "./status";

export interface Region { id: string; name: string; status: Status; summary: string; facts: { text: string; url: string }[]; femoraRoute: string; verified: string; unverified?: string[] }

export const REGIONS: Region[] = [
  { id: "us", name: "United States", status: "approval", verified: VERIFIED_ON,
    summary: "A national exchange framework with an individual-access purpose, and a voluntary CMS framework for patient apps.",
    facts: [
      { text: "TEFCA is the ONC framework for nationwide exchange; QHINs are its backbone, first designated in December 2023. Exchange purposes include Individual Access Services.", url: "https://healthit.gov/policy/tefca/" },
      { text: "Individual Access Services providers need the individual's express consent; the IAS SOP v3.0 takes effect 3 Aug 2026.", url: "https://rce.sequoiaproject.org/rce/faqs/" },
      { text: "The CMS Interoperability Framework is a \"voluntary blueprint\" for CMS-Aligned Networks so patients can use apps of their choice; it does not replace HIPAA.", url: "https://www.cms.gov/initiatives/health-technology-ecosystem/overview/interoperability-framework" },
      { text: "Information blocking rules (21st Century Cures Act, 45 CFR Part 171) apply to providers, certified health IT developers and HIEs/HINs.", url: "https://www.healthit.gov/topic/information-blocking" },
      { text: "US Core 9.0.0 (on FHIR R4) is the current US implementation guide.", url: "https://www.hl7.org/fhir/us/core/" },
    ],
    femoraRoute: "Partner with an IAS provider or CMS-Aligned Network rather than connecting to each portal. On iPhone, Apple Health Records is a patient-controlled alternative." },
  { id: "ca", name: "Canada", status: "research", verified: VERIFIED_ON,
    summary: "Provincial systems; patient online access is limited and fragmented.",
    facts: [
      { text: "The Competition Bureau (2022) found EMR vendors act as gatekeepers and that \"only 5%\" allow patients to view their information online; it recommends FHIR-aligned standards.", url: "https://competition-bureau.canada.ca/en/unlocking-power-health-data" },
      { text: "Ontario Health runs Health811 and a Patient Access to Digital Health Services programme; ConnectingOntario ClinicalViewer is for providers.", url: "https://www.ontariohealth.ca/digital/programs-services.html" },
    ],
    femoraRoute: "Start with documents she uploads herself (Clinical Lens). Assess provincial programmes one by one." },
  { id: "qc", name: "Québec", status: "research", verified: VERIFIED_ON,
    summary: "A patient-facing Health Booklet, separate from the professional Québec Health Record.",
    facts: [
      { text: "The Québec Health Booklet (Carnet santé) shows medications dispensed by community pharmacies, lab results, imaging reports and services received; ages 14+, via the Government Authentication Service.", url: "https://www.quebec.ca/en/health/your-health-information/quebec-health-booklet" },
      { text: "The Québec Health Record (DSQ) is for authorised organisations and professionals, with access by profession and workplace.", url: "https://www.quebec.ca/en/health/your-health-information/quebec-health-record" },
    ],
    femoraRoute: "She can download from the Health Booklet and upload to Clinical Lens. FEMORA must never ask for her government login.",
    unverified: ["Law 25 implementation dates"] },
  { id: "uk", name: "United Kingdom", status: "approval", verified: VERIFIED_ON,
    summary: "The NHS App gives patients in England access to test results.",
    facts: [{ text: "The NHS App is for people aged 13+ registered with a GP surgery in England, and can show test results.", url: "https://www.nhs.uk/nhs-app/" }],
    femoraRoute: "Upload exported results. Any direct integration would go through NHS programmes and their approval.",
    unverified: ["NHS login partner requirements (page not reachable)"] },
  { id: "eu", name: "European Union", status: "research", verified: VERIFIED_ON,
    summary: "The European Health Data Space will give patients rights to access and share their records, in stages.",
    facts: [
      { text: "The EHDS entered into force on 26 Mar 2025. Patient summaries and ePrescriptions follow from Mar 2029; images, lab results and discharge reports from Mar 2031.", url: "https://health.ec.europa.eu/ehealth-digital-health-and-care/european-health-data-space-regulation-ehds_en" },
      { text: "Under GDPR Article 9, health data is a special category; processing is prohibited unless an exception such as explicit consent applies.", url: "https://gdpr-info.eu/art-9-gdpr/" },
    ],
    femoraRoute: "Explicit consent, EU data residency, and the EHDS European format (EEHRxF) as it becomes available." },
  { id: "au", name: "Australia", status: "research", verified: VERIFIED_ON,
    summary: "My Health Record exists; FEMORA has not verified its developer access terms.",
    facts: [], femoraRoute: "Document upload only until access terms are verified.", unverified: ["My Health Record developer and conformance requirements (page not reachable)"] },
  { id: "in", name: "India", status: "research", verified: VERIFIED_ON,
    summary: "ABDM is the national digital health programme; FEMORA has not verified integration terms.",
    facts: [], femoraRoute: "Document upload only until ABDM terms are verified.", unverified: ["ABDM integration requirements (page not reachable)"] },
];
