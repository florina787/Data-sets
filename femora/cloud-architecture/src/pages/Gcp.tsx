import { ProviderPage } from "../components/ProviderPage";
export default function Gcp() {
  return <ProviderPage provider="gcp" eyebrow="Google Cloud reference" title="FEMORA on Google Cloud" lead="Cloud Run for the API, Cloud Storage for objects, Cloud SQL for PostgreSQL, BigQuery for de-identified analytics, Pub/Sub for events, Secret Manager and Cloud Logging. Containers stay portable."
    path={["Browser / app (HTTPS)", "Identity Platform token", "Cloud Run (FastAPI)", "Secret Manager (credentials)", "Cloud SQL PostgreSQL (private IP)", "Cloud Storage (documents, raw device data)", "Pub/Sub → worker (Cloud Run job)", "BigQuery (de-identified aggregates only)", "Cloud Logging (no health text in logs)"]}
    billing={["A billing account is required even to use the free tier.", "Cloud SQL has no Always Free tier: it bills from the first hour after any trial.", "Toronto and Montréal are Tier 2 for Cloud Run, so the free allowance is used up faster.", "Cloud Storage's free 5 GB is only for us-east1, us-west1 and us-central1: a Toronto bucket is billed from the first GB.", "Set budgets and alerts before deploying anything; budgets alert, they don't cap spend."]} />;
}
