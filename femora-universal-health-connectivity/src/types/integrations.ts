// Integration availability, as verified from each provider's own public pages. Nothing here is a live connection.

/** GREEN publicly documented and technically accessible; AMBER needs validation, commercial access or partnership;
 *  GREY conceptual or not verified. */
export type Availability = "green" | "amber" | "grey";

export type AccessMethod =
  | "public-api"          // publicly documented API
  | "native-device"       // on-device framework (HealthKit, Health Connect)
  | "commercial-partner"  // commercial partnership API
  | "patient-portal"      // patient-authorized portal / SMART on FHIR
  | "contract"            // requires a contractual agreement
  | "conceptual";         // not implemented and not verified

export type Category = "clinical" | "wearable" | "laboratory" | "womens-health" | "platform";

export interface Source { label: string; url: string }

export interface Integration {
  id: string;
  name: string;
  vendor: string;
  category: Category;
  availability: Availability;
  methods: AccessMethod[];
  summary: string;
  integration: string;           // how FEMORA would connect
  data: string[];                // data categories (only those the vendor documents, or marked "to verify")
  auth: string;
  apiAvailability: string;
  canada: string;                // never claimed without evidence
  commercial: string;
  priority: 1 | 2 | 3;           // FEMORA integration priority (1 = first)
  status: string;                // implementation status in this demo
  dependencies: string[];
  limitations: string[];
  sources: Source[];
  checked: string;               // ISO date the sources were read
}
