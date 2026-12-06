// Wearable Integration Studio: one module per manufacturer. Code samples are architectural references: they use
// the public APIs named in each vendor's documentation, but have not been compiled against a device or account here.

export interface DeviceModule {
  id: string; name: string; integration: string; chain: string[];
  steps: { title: string; detail: string }[];
  data: { name: string; note?: string }[];
  limitations: string[];
  code: { title: string; lang: string; body: string }[];
  fees: string;
}

const SWIFT_AUTH = `import HealthKit

enum HealthError: Error { case unavailable }

final class HealthKitService {
    private let store = HKHealthStore()

    // Request only what FEMORA uses. Each type is a separate permission she can refuse.
    private let readTypes: Set<HKObjectType> = [
        HKQuantityType(.heartRate),
        HKQuantityType(.restingHeartRate),
        HKQuantityType(.heartRateVariabilitySDNN),
        HKCategoryType(.sleepAnalysis),
        HKCategoryType(.menstrualFlow),
        HKQuantityType(.stepCount),
    ]

    func requestAuthorization() async throws {
        guard HKHealthStore.isHealthDataAvailable() else { throw HealthError.unavailable }
        // Info.plist must contain NSHealthShareUsageDescription explaining why.
        // HealthKit never reveals whether READ access was denied: denied types simply return no samples.
        try await store.requestAuthorization(toShare: [], read: readTypes)
    }
}`;

const SWIFT_READ = `extension HealthKitService {
    /// Heart rate samples since a date, oldest first.
    func heartRate(since start: Date) async throws -> [HKQuantitySample] {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: Date())
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(.heartRate), predicate: predicate)],
            sortDescriptors: [SortDescriptor(\\.startDate)])
        return try await descriptor.result(for: store)
    }

    /// HRV (SDNN) in milliseconds, as Apple Watch records it.
    func hrv(since start: Date) async throws -> [(Date, Double)] {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: Date())
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(.heartRateVariabilitySDNN), predicate: predicate)],
            sortDescriptors: [SortDescriptor(\\.startDate)])
        let ms = HKUnit.secondUnit(with: .milli)
        return try await descriptor.result(for: store).map { ($0.startDate, $0.quantity.doubleValue(for: ms)) }
    }

    /// Sleep analysis samples (in bed, core, deep, REM, awake) for the last night.
    func sleep(since start: Date) async throws -> [HKCategorySample] {
        let predicate = HKQuery.predicateForSamples(withStart: start, end: Date())
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: HKCategoryType(.sleepAnalysis), predicate: predicate)],
            sortDescriptors: [SortDescriptor(\\.startDate)])
        return try await descriptor.result(for: store)
    }

    /// Incremental sync: only what changed since the stored anchor (persist newAnchor after upload succeeds).
    func heartRateChanges(anchor: HKQueryAnchor?) async throws -> (added: [HKQuantitySample], deleted: [HKDeletedObject], newAnchor: HKQueryAnchor) {
        let descriptor = HKAnchoredObjectQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(.heartRate))], anchor: anchor)
        let r = try await descriptor.result(for: store)
        return (r.addedSamples, r.deletedObjects, r.newAnchor)
    }
}`;

const SWIFT_SEND = `struct CanonicalRecord: Encodable {
    let source = "apple_health"
    let source_record_id: String      // HealthKit sample UUID, for de-duplication
    let metric: String                // "heart_rate", "hrv_sdnn", ...
    let value: Double
    let unit: String                  // UCUM: "/min", "ms"
    let recorded_at: String           // ISO 8601 UTC
    let timezone: String              // her device time zone
    let measurement_type: String      // "observed" or "device_estimate"
    let device: String?
}

func upload(_ records: [CanonicalRecord], token: String) async throws {
    var req = URLRequest(url: URL(string: "https://api.femora.example/v1/ingest/apple_health")!)
    req.httpMethod = "POST"
    req.setValue("Bearer \\(token)", forHTTPHeaderField: "Authorization")  // short-lived OIDC token from Keychain
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try JSONEncoder().encode(records)
    let (_, resp) = try await URLSession.shared.data(for: req)
    guard (resp as? HTTPURLResponse)?.statusCode == 202 else { throw URLError(.badServerResponse) }
}

let iso = ISO8601DateFormatter()
func normalize(_ s: HKQuantitySample) -> CanonicalRecord {
    CanonicalRecord(source_record_id: s.uuid.uuidString, metric: "heart_rate",
                    value: s.quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute())),
                    unit: "/min", recorded_at: iso.string(from: s.startDate),
                    timezone: TimeZone.current.identifier, measurement_type: "observed",
                    device: s.device?.model)
}`;

const FASTAPI = `from datetime import datetime
from typing import Literal
from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="FEMORA ingestion")

class CanonicalRecord(BaseModel):
    source: Literal["apple_health", "health_connect", "google_health", "garmin", "oura", "whoop"]
    source_record_id: str = Field(min_length=1)
    metric: str
    value: float
    unit: str = Field(min_length=1)          # never accept a number without a unit
    recorded_at: datetime                     # must include an offset; validated below
    timezone: str
    measurement_type: Literal["observed", "device_estimate", "patient_reported"]
    device: str | None = None

@app.post("/v1/ingest/{adapter}", status_code=202)
async def ingest(adapter: str, batch: list[CanonicalRecord], user=Depends(current_user)):
    if len(batch) > 5000:
        raise HTTPException(413, "Batch too large")
    allowed = consent_scopes(user.id)                       # what she has permitted, right now
    accepted, rejected = [], []
    for r in batch:
        if r.source != adapter or r.metric not in allowed or r.recorded_at.tzinfo is None:
            rejected.append((r.source_record_id, "scope, source or timestamp"))
            continue
        accepted.append(r)
    await store_raw_and_canonical(user.id, accepted)        # idempotent on (source, source_record_id)
    await audit(user.id, "ingest", adapter, accepted=len(accepted), rejected=len(rejected))
    return {"accepted": len(accepted), "rejected": len(rejected)}`;

const KOTLIN_HC = `// build.gradle: implementation("androidx.health.connect:connect-client:<latest>")
// AndroidManifest: declare each android.permission.health.READ_* permission you request,
// plus the permissions-rationale activity required by Health Connect.

val client = HealthConnectClient.getOrCreate(context)

val permissions = setOf(
    HealthPermission.getReadPermission(HeartRateRecord::class),
    HealthPermission.getReadPermission(RestingHeartRateRecord::class),
    HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class),
    HealthPermission.getReadPermission(SleepSessionRecord::class),
    HealthPermission.getReadPermission(MenstruationFlowRecord::class),
)

val requestPermissions = registerForActivityResult(
    PermissionController.createRequestPermissionResultContract()
) { granted -> if (granted.containsAll(permissions)) startSync() else showWhatIsMissing(granted) }

suspend fun ensurePermissions() {
    if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) return showInstallPrompt()
    val granted = client.permissionController.getGrantedPermissions()
    if (!granted.containsAll(permissions)) requestPermissions.launch(permissions)
}

suspend fun readHeartRate(start: Instant, end: Instant): List<HeartRateRecord> =
    client.readRecords(ReadRecordsRequest(HeartRateRecord::class, TimeRangeFilter.between(start, end))).records

// Incremental sync with a changes token (store it; tokens expire if unused for a long time).
suspend fun syncChanges(savedToken: String?): String {
    var token = savedToken ?: client.getChangesToken(ChangesTokenRequest(setOf(HeartRateRecord::class)))
    do {
        val response = client.getChanges(token)
        if (response.changesTokenExpired) return client.getChangesToken(ChangesTokenRequest(setOf(HeartRateRecord::class)))
        response.changes.filterIsInstance<UpsertionChange>().forEach { enqueueForUpload(normalize(it.record)) }
        token = response.nextChangesToken
    } while (response.hasMore)
    return token
}`;

const OAUTH_SERVER = (name: string, authorize: string, tokenUrl: string, scopes: string) => `# ${name}: server-side OAuth 2.0 authorization code flow with PKCE (FastAPI + httpx).
# Client secret and refresh tokens live in a secrets vault on the backend, never in the browser or the app.
import secrets, hashlib, base64, httpx
from fastapi import APIRouter
from fastapi.responses import RedirectResponse

router = APIRouter(prefix="/v1/connect/${name.toLowerCase()}")
AUTHORIZE_URL = "${authorize}"
TOKEN_URL = "${tokenUrl}"

@router.get("/start")
async def start(user=Depends(current_user)):
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    state = await save_pending(user.id, verifier)            # binds the callback to this user
    return RedirectResponse(f"{AUTHORIZE_URL}?response_type=code&client_id={CLIENT_ID}"
        f"&redirect_uri={REDIRECT_URI}&scope=${scopes}&state={state}"
        f"&code_challenge={challenge}&code_challenge_method=S256")

@router.get("/callback")
async def callback(code: str, state: str):
    user_id, verifier = await pop_pending(state)              # rejects unknown or replayed state
    async with httpx.AsyncClient(timeout=15) as http:
        r = await http.post(TOKEN_URL, data={"grant_type": "authorization_code", "code": code,
            "redirect_uri": REDIRECT_URI, "client_id": CLIENT_ID, "client_secret": vault.get("${name.toLowerCase()}_secret"),
            "code_verifier": verifier})
    r.raise_for_status()
    await vault.store_tokens(user_id, "${name.toLowerCase()}", r.json())    # encrypted; refresh before expiry
    await record_consent(user_id, "${name.toLowerCase()}", scopes="${scopes}")
    return RedirectResponse("/app/connections?connected=${name.toLowerCase()}")`;

const ADAPTER = `from typing import Protocol
from datetime import datetime

class WearableAdapter(Protocol):
    """Every manufacturer implements this. The intelligence engine only ever sees CanonicalRecord."""
    source: str                                   # "apple_health", "health_connect", "oura", ...
    data_types: set[str]                          # metrics this adapter can provide

    async def connect(self, user_id: str) -> "ConnectResult": ...           # OAuth or app-side permission
    async def fetch_since(self, user_id: str, cursor: str | None) -> tuple[list[dict], str]: ...
    def normalize(self, raw: dict) -> "CanonicalRecord": ...                # units, codes, provenance
    async def revoke(self, user_id: str) -> None: ...                       # delete tokens, stop sync

# AppleHealthAdapter and HealthConnectAdapter receive pushes from the FEMORA mobile apps;
# GoogleHealthAdapter, GarminAdapter, OuraAdapter and WhoopAdapter pull or receive webhooks server-side.
REGISTRY: dict[str, WearableAdapter] = {}

def register(adapter: WearableAdapter) -> None:
    REGISTRY[adapter.source] = adapter          # a new device = a new adapter; no core changes`;

export const DEVICES: DeviceModule[] = [
  { id: "apple", name: "Apple ecosystem", integration: "apple-health", chain: ["Apple Watch", "watchOS", "Apple Health", "HealthKit framework", "FEMORA iOS app", "FEMORA integration gateway"],
    steps: [
      { title: "Apple Developer account", detail: "Enrol in the Apple Developer Program (USD 99/year per Apple's enrollment page) to distribute the iOS app." },
      { title: "iOS app in Swift and SwiftUI", detail: "A native app is required: HealthKit has no web API, and data is read on the iPhone." },
      { title: "Enable the HealthKit capability", detail: "In Xcode, Signing & Capabilities → HealthKit. Enable Clinical Health Records only if FEMORA will read FHIR records." },
      { title: "Privacy descriptions", detail: "NSHealthShareUsageDescription (and NSHealthUpdateUsageDescription only if writing). Explain plainly why each type is needed." },
      { title: "Request permissions", detail: "Request read access per type, after FEMORA's own consent screen. Ask only for what the feature needs." },
      { title: "Read supported types", detail: "Heart rate, resting HR, HRV (SDNN), sleep analysis, steps, workouts, menstrual flow and cycle-tracking types, wrist temperature where supported." },
      { title: "Query history", detail: "Backfill in date-bounded pages so the first sync is reliable on large histories." },
      { title: "Incremental sync", detail: "HKAnchoredObjectQuery returns additions and deletions since a stored anchor; background delivery wakes the app for new data within iOS limits." },
      { title: "Revoked permissions", detail: "She can switch types off in Settings at any time. Denied reads return no data, so the app shows 'no data shared' rather than an error." },
      { title: "Missing data", detail: "Gaps (watch not worn, charging) are recorded as gaps, never filled with estimates." },
      { title: "Duplicates", detail: "Samples carry UUIDs; the backend upserts on (source, source_record_id). Overlapping sources (Watch and iPhone steps) are resolved by source priority." },
      { title: "Timestamps and units", detail: "Store UTC plus her time zone; convert to UCUM units and keep the original unit." },
      { title: "Secure transmission", detail: "TLS to the FEMORA API with a short-lived OIDC token kept in the Keychain; only permitted types are sent." },
    ],
    data: [{ name: "Heart rate" }, { name: "Resting heart rate" }, { name: "Heart-rate variability", note: "SDNN, in ms" }, { name: "Sleep", note: "stages on supported watchOS versions" }, { name: "Steps" }, { name: "Activity and exercise" }, { name: "Menstrual flow" }, { name: "Body temperature / wrist temperature", note: "where the device supports it" }, { name: "Other reproductive-health records", note: "e.g. ovulation test results she logs" }],
    limitations: ["HealthKit exposes defined sample types, not raw sensor streams (no raw PPG or accelerometer data).", "Some metrics depend on the watch model and watchOS version.", "Apps can't tell if read access was denied.", "Background delivery is not guaranteed to be immediate.", "Data is only available while she uses the FEMORA iOS app on her iPhone."],
    code: [{ title: "HealthKit authorization", lang: "swift", body: SWIFT_AUTH }, { title: "Reading heart rate, HRV and sleep (+ incremental)", lang: "swift", body: SWIFT_READ }, { title: "Normalize and send to FastAPI", lang: "swift", body: SWIFT_SEND }, { title: "FastAPI ingestion endpoint", lang: "python", body: FASTAPI }],
    fees: "Apple Developer Program: USD 99 per year (verified on Apple's enrollment page). No per-call HealthKit fee." },
  { id: "samsung", name: "Samsung ecosystem", integration: "samsung", chain: ["Samsung Galaxy Watch", "Samsung Health", "Android Health Connect", "FEMORA Android app", "FEMORA integration gateway"],
    steps: [
      { title: "Android Studio setup", detail: "Kotlin project targeting a current Android SDK; add the Health Connect client dependency." },
      { title: "Kotlin implementation", detail: "Coroutines for reads; a WorkManager job for periodic sync." },
      { title: "Health Connect SDK", detail: "Check SDK status, prompt to install or update Health Connect if needed." },
      { title: "Runtime permissions", detail: "Declare each READ permission in the manifest, provide the rationale activity, request with the permission contract." },
      { title: "Supported queries", detail: "Heart rate, resting HR, HRV (RMSSD), sleep sessions, steps, exercise, menstruation flow and periods, temperature types." },
      { title: "Historical data", detail: "Read within the history window Health Connect allows (check current policy, which may require an extra permission for older data)." },
      { title: "Incremental sync", detail: "Changes tokens return upserts and deletions since the last sync." },
      { title: "Normalization", detail: "Map record types to canonical metrics; keep the data origin (which app wrote it)." },
      { title: "Secure backend communication", detail: "TLS with short-lived tokens; keys in Android Keystore." },
      { title: "Optional future: Samsung Health Data SDK", detail: "Direct access to more Samsung data requires a partnership request; after approval the app's package name and signature are registered before distribution." },
    ],
    data: [{ name: "Heart rate" }, { name: "Resting heart rate" }, { name: "HRV", note: "RMSSD in Health Connect" }, { name: "Sleep sessions" }, { name: "Steps and exercise" }, { name: "Menstruation flow and periods" }, { name: "Basal body and skin temperature", note: "if the source app writes them" }],
    limitations: ["Only what Samsung Health shares to Health Connect is visible.", "Galaxy Watch metrics vary by model; test on real devices.", "HRV is RMSSD here and SDNN on Apple: not directly comparable.", "Google Play requires a health apps declaration."],
    code: [{ title: "Health Connect permissions, reads and incremental sync", lang: "kotlin", body: KOTLIN_HC }, { title: "FastAPI ingestion endpoint", lang: "python", body: FASTAPI }],
    fees: "Google Play: USD 25 one-time registration (verified). Health Connect: no fee found. Samsung Health Data SDK partnership: contact vendor." },
  { id: "fitbit", name: "Fitbit / Pixel (Google Health API)", integration: "fitbit", chain: ["Fitbit or Pixel Watch", "Google / Fitbit cloud", "Google Health API", "Google OAuth 2.0", "FEMORA backend"],
    steps: [
      { title: "Don't build on the legacy Fitbit Web API", detail: "Google turned it off on 30 October 2026. Use the Google Health API, its successor." },
      { title: "Google Cloud project", detail: "Create a project, configure the OAuth consent screen and request the health scopes the Google Health API documents." },
      { title: "OAuth authorization", detail: "Authorization code flow with PKCE, server-side. Health scopes may require Google's app verification." },
      { title: "Token storage", detail: "Encrypt refresh tokens in a secrets vault; never store them in the browser." },
      { title: "Refresh", detail: "Refresh access tokens before expiry; handle revoked grants by marking the connection disconnected." },
      { title: "API limits", detail: "Respect quotas in the Google Health API documentation; back off on 429 responses." },
      { title: "Synchronization", detail: "Scheduled pulls per user with a stored cursor; Android users can alternatively share via Health Connect." },
    ],
    data: [{ name: "Health and fitness metrics from Fitbit, Pixel Watch and connected apps", note: "check the Google Health API data types before building" }],
    limitations: ["New API: confirm data types, quotas and verification requirements.", "Server-side only: needs the FEMORA backend.", "Legacy integrations stopped working in October 2026."],
    code: [{ title: "Server-side OAuth (Google)", lang: "python", body: OAUTH_SERVER("Google", "https://accounts.google.com/o/oauth2/v2/auth", "https://oauth2.googleapis.com/token", "<scopes listed in the Google Health API docs>") }],
    fees: "No fee stated on the pages read. OAuth app verification for sensitive scopes may involve a review; cost: contact vendor / check Google's current policy." },
  { id: "garmin", name: "Garmin", integration: "garmin", chain: ["Garmin device", "Garmin Connect", "Garmin Connect Developer Program APIs", "FEMORA backend"],
    steps: [
      { title: "Apply to the Garmin Connect Developer Program", detail: "Organizations apply and create an app with Starter Access." },
      { title: "Integration approval", detail: "Access depends on Garmin's acceptance. Enterprise Access is requested separately, with commercial terms tailored to the business." },
      { title: "Choose APIs", detail: "Garmin lists Activity, Courses, Health, Training and Women's Health APIs. FEMORA needs Health and Women's Health." },
      { title: "Receive data server-side", detail: "Follow Garmin's documented delivery model after acceptance; normalize to the canonical schema." },
    ],
    data: [{ name: "Health API data", note: "fields per Garmin docs after approval" }, { name: "Women's Health API data", note: "fields per Garmin docs after approval" }, { name: "Activity" }],
    limitations: ["Approval required; timeline unknown.", "Starter Access fee not stated publicly; Enterprise terms by negotiation."],
    code: [{ title: "Adapter skeleton (Garmin)", lang: "python", body: `class GarminAdapter:\n    source = "garmin"\n    data_types = {"daily_summary", "sleep", "womens_health"}   # confirm against Garmin docs after approval\n\n    async def connect(self, user_id):\n        # Use the authorization flow Garmin documents for approved programme members.\n        raise NotImplementedError("Available after Garmin programme acceptance")\n\n    def normalize(self, raw: dict) -> CanonicalRecord:\n        ...  # map Garmin fields to canonical metrics; keep raw payload for provenance` }],
    fees: "Starter Access: fee not stated on the program page. Enterprise Access: commercial terms tailored per business (contact vendor)." },
  { id: "oura", name: "Oura", integration: "oura", chain: ["Oura Ring", "Oura app", "Oura Cloud", "Oura API v2", "FEMORA backend"],
    steps: [
      { title: "Developer registration", detail: "Create an API application in the Oura developer portal." },
      { title: "OAuth 2.0", detail: "Authorization code flow (PKCE supported) with the scopes FEMORA needs: daily, heartrate, workout. Personal access tokens are deprecated." },
      { title: "API access", detail: "Server-side calls to Oura API v2 with her access token; refresh with the refresh token." },
      { title: "Historical data", detail: "Request date ranges and page through results on first connection." },
      { title: "Sleep, readiness, activity", detail: "The daily scope covers daily summaries of sleep, activity and readiness." },
      { title: "Temperature trends", detail: "Readiness data includes temperature deviation (verify field names in v2 docs)." },
      { title: "Membership consideration", detail: "Gen3 and later users without an active Oura Membership can't share data through the API, including with partners." },
    ],
    data: [{ name: "Sleep" }, { name: "Readiness" }, { name: "Activity" }, { name: "Temperature deviation", note: "verify field names" }, { name: "Heart rate", note: "heartrate scope" }, { name: "Workouts", note: "workout scope" }],
    limitations: ["Active membership required for Gen3+ users.", "Daily summaries, not raw sensor streams."],
    code: [{ title: "Server-side OAuth (Oura)", lang: "python", body: OAUTH_SERVER("Oura", "https://cloud.ouraring.com/oauth/authorize", "https://api.ouraring.com/oauth/token", "daily heartrate workout") }],
    fees: "No API fee stated by Oura; the user needs an active Oura Membership (Gen3+)." },
  { id: "other", name: "Other devices", integration: "whoop", chain: ["Any compatible device", "Vendor cloud or device store", "WearableAdapter", "Canonical schema", "FEMORA intelligence"],
    steps: [
      { title: "One adapter per source", detail: "Implement connect, fetch_since, normalize and revoke. Nothing else changes." },
      { title: "Register", detail: "Add the adapter to the registry; capabilities are declared, not assumed." },
      { title: "Contract tests", detail: "Each adapter must pass the same normalization tests (units, timestamps, provenance, duplicates)." },
      { title: "Examples", detail: "WHOOP (OAuth 2.0 and webhooks, publicly documented), future rings, CGMs, smart scales." },
    ],
    data: [{ name: "Declared per adapter" }],
    limitations: ["Each vendor has its own terms and approvals."],
    code: [{ title: "WearableAdapter interface", lang: "python", body: ADAPTER }],
    fees: "Varies by vendor; verify before committing." },
];
