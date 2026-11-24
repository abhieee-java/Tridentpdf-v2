/** Browser privacy preferences and local privacy records. Not a certification of legal compliance. */

export interface DpdpConsentPreferences {
  essentialLocalProcessing: boolean; // Always true for application to function client-side in RAM
  localSessionPreferences: boolean;  // Remembering recent tool choices, theme, and UI state
  clientCrashTelemetry: boolean;     // Local diagnostics (default: false)
  clarityAnalytics?: boolean;
  webpageRemoteRendering: boolean;   // Permission for server-side Chromium snapshot when requested
  childSafetyConsent: boolean;       // Affirmation regarding users under 18 years
  consentTimestamp: string;
  consentVersion: string;
  dataPrincipalId: string;
  hasGivenAffirmativeConsent: boolean;
}

export interface DataPrincipalNominee {
  nomineeName: string;
  relationship: string;
  contactEmail: string;
  contactPhone?: string;
  dateRecorded: string;
  notes?: string;
}

export interface ChildProtectionRecord {
  isMinor: boolean;
  parentGuardianName?: string;
  parentGuardianEmail?: string;
  parentalConsentGiven: boolean;
  verificationTimestamp?: string;
}

export interface DpdpGrievanceTicket {
  ticketId: string;
  category: 'access' | 'erasure' | 'correction' | 'nomination' | 'breach_inquiry' | 'child_data' | 'general';
  description: string;
  contactEmail: string;
  timestamp: string;
  status: 'logged' | 'in_review' | 'resolved';
  slaDeadline: string; // 72 hours from filing
  dpoResponse?: string;
}

const STORAGE_KEYS = {
  CONSENT: 'dpdp_consent_preferences_v2',
  NOMINEE: 'dpdp_data_principal_nominee_v2',
  GRIEVANCES: 'dpdp_grievance_tickets_v2',
  USER_ID: 'dpdp_data_principal_uuid_v2',
  CHILD_PROTECTION: 'dpdp_child_protection_v2',
};

export const DPDP_CONSTANTS = {
  ACT_NAME: 'Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023)',
  JURISDICTION: 'Republic of India',
  DATA_FIDUCIARY: 'TridentPDF',
  FIDUCIARY_REGISTRATION: 'Not verified',
  DPO_NAME: 'Abhijit Kalita',
  DPO_DESIGNATION: 'Privacy support contact',
  DPO_EMAIL: 'ad4064773@gmail.com',
  DPO_ADDRESS: 'Contact by email',
  SLA_HOURS: 72,
  BOARD_NAME: 'Data Protection Board of India (DPBI)',
  BOARD_URL: 'https://meity.gov.in/data-protection',
  MINISTRY: 'Ministry of Electronics and Information Technology (MeitY), Government of India',
  VERSION: '2023.2.0',
};

/**
 * Generates or retrieves pseudonymous client-side Data Principal ID
 */
export function getOrCreateDataPrincipalId(): string {
  try {
    let id = localStorage.getItem(STORAGE_KEYS.USER_ID);
    if (!id) {
      id = 'DP-IN-' + Math.random().toString(36).substring(2, 9).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
      localStorage.setItem(STORAGE_KEYS.USER_ID, id);
    }
    return id;
  } catch {
    return 'DP-IN-TRANSIENT-SESSION';
  }
}

/**
 * Retrieves current consent preferences
 */
export function getDpdpConsentPreferences(): DpdpConsentPreferences {
  const defaultPrefs: DpdpConsentPreferences = {
    essentialLocalProcessing: true,
    localSessionPreferences: true,
    clientCrashTelemetry: false,
    webpageRemoteRendering: true,
    childSafetyConsent: true,
    consentTimestamp: new Date().toISOString(),
    consentVersion: DPDP_CONSTANTS.VERSION,
    dataPrincipalId: getOrCreateDataPrincipalId(),
    hasGivenAffirmativeConsent: false,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONSENT);
    if (!raw) return defaultPrefs;
    const parsed = JSON.parse(raw);
    return {
      ...defaultPrefs,
      ...parsed,
      essentialLocalProcessing: true, // Non-negotiable technical prerequisite for in-browser PDF manipulation
    };
  } catch {
    return defaultPrefs;
  }
}

/**
 * Saves updated consent preferences (Section 6 DPDP Act 2023)
 */
export function saveDpdpConsentPreferences(prefs: Partial<DpdpConsentPreferences>): DpdpConsentPreferences {
  const current = getDpdpConsentPreferences();
  const updated: DpdpConsentPreferences = {
    ...current,
    ...prefs,
    essentialLocalProcessing: true,
    consentTimestamp: new Date().toISOString(),
    hasGivenAffirmativeConsent: true,
  };

  try {
    localStorage.setItem(STORAGE_KEYS.CONSENT, JSON.stringify(updated));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('trident-consent-changed'));
  } catch (err) {
    console.warn('Unable to persist DPDP consent to localStorage:', err);
  }

  return updated;
}

/**
 * Checks whether user has already given affirmative consent
 */
export function hasRecordedDpdpConsent(): boolean {
  try {
    const prefs = getDpdpConsentPreferences();
    return prefs.hasGivenAffirmativeConsent === true;
  } catch {
    return false;
  }
}

/**
 * Withdraws all consent and erases all stored personal data (Section 6(4) & Section 12)
 * Right to Erasure / Right to be Forgotten
 */
export async function executeDpdpErasureAndRevocation(): Promise<{ itemsCleared: number; message: string }> {
  let clearedCount = 0;

  try {
    // 1. Count localStorage items
    clearedCount += localStorage.length;
    localStorage.clear();
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('trident-consent-changed'));

    // 2. Clear sessionStorage
    clearedCount += sessionStorage.length;
    sessionStorage.clear();

    // 3. Clear IndexedDB if used
    if (typeof window !== 'undefined' && 'indexedDB' in window) {
      try {
        const dbs = await window.indexedDB.databases?.();
        if (dbs) {
          for (const db of dbs) {
            if (db.name) {
              window.indexedDB.deleteDatabase(db.name);
              clearedCount++;
            }
          }
        }
      } catch {
        // Fallback for browsers without indexedDB.databases()
      }
    }

    return {
      itemsCleared: clearedCount,
      message: 'Browser storage cleanup requested. Some stores may require closing other tabs or clearing site data manually. This does not erase downloaded copies or remote records.',
    };
  } catch (err: any) {
    return {
      itemsCleared: clearedCount,
      message: 'Error during data erasure: ' + err.message,
    };
  }
}

/**
 * Exports full Data Principal record summary (Section 11 Right to Information)
 */
export function generateDataPrincipalExport(): Record<string, any> {
  const prefs = getDpdpConsentPreferences();
  const nominee = getNomineeRecord();
  const grievances = getGrievanceTickets();
  const childRecord = getChildProtectionRecord();

  const allLocalStorage: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        allLocalStorage[key] = localStorage.getItem(key) || '';
      }
    }
  } catch {
    // ignore
  }

  return {
    statutoryRegime: DPDP_CONSTANTS.ACT_NAME,
    jurisdiction: DPDP_CONSTANTS.JURISDICTION,
    exportTimestamp: new Date().toISOString(),
    dataPrincipal: {
      id: prefs.dataPrincipalId,
      consentStatus: prefs.hasGivenAffirmativeConsent ? 'AFFIRMATIVE_GIVEN' : 'PENDING_OR_TRANSIENT',
      consentTimestamp: prefs.consentTimestamp,
      preferences: {
        essentialLocalProcessing: prefs.essentialLocalProcessing,
        localSessionPreferences: prefs.localSessionPreferences,
        clientCrashTelemetry: prefs.clientCrashTelemetry,
        clarityAnalytics: prefs.clarityAnalytics === true,
        webpageRemoteRendering: prefs.webpageRemoteRendering,
        childSafetyConsent: prefs.childSafetyConsent,
      },
    },
    processingArchitecture: {
      type: 'Browser processing with optional remote AI, OCR and webpage rendering',
      remoteServerStorage: 'Remote retention has not been independently verified',
      thirdPartyTrackers: prefs.clarityAnalytics ? 'Microsoft Clarity enabled' : 'Microsoft Clarity disabled',
      crossBorderTransfer: 'Remote AI, OCR, rendering, authentication, analytics and support services may process data in other regions.',
    },
    childProtectionStatus: childRecord || null,
    nomination: nominee || 'No nominee designated under Section 14',
    grievanceHistory: grievances,
    browserStorageDump: allLocalStorage,
    dataFiduciaryDetails: {
      name: DPDP_CONSTANTS.DATA_FIDUCIARY,
      registration: DPDP_CONSTANTS.FIDUCIARY_REGISTRATION,
      dpo: DPDP_CONSTANTS.DPO_NAME,
      email: DPDP_CONSTANTS.DPO_EMAIL,
      address: DPDP_CONSTANTS.DPO_ADDRESS,
      responseTime: 'No guaranteed response deadline',
      appellateAuthority: `${DPDP_CONSTANTS.BOARD_NAME} (${DPDP_CONSTANTS.BOARD_URL})`,
    },
  };
}

/**
 * Records or updates a nominee under Section 14
 */
export function saveNomineeRecord(nominee: DataPrincipalNominee): void {
  try {
    localStorage.setItem(STORAGE_KEYS.NOMINEE, JSON.stringify(nominee));
  } catch (err) {
    console.warn('Failed to save nominee record:', err);
  }
}

/**
 * Retrieves the nominee record under Section 14
 */
export function getNomineeRecord(): DataPrincipalNominee | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOMINEE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Removes the nominee record under Section 14
 */
export function removeNomineeRecord(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.NOMINEE);
  } catch (err) {
    console.warn('Failed to remove nominee record:', err);
  }
}

/**
 * Saves child protection and parental verification record under Section 9
 */
export function saveChildProtectionRecord(record: ChildProtectionRecord): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CHILD_PROTECTION, JSON.stringify(record));
  } catch (err) {
    console.warn('Failed to save child protection record:', err);
  }
}

/**
 * Retrieves child protection record under Section 9
 */
export function getChildProtectionRecord(): ChildProtectionRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CHILD_PROTECTION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Files a formal grievance ticket under Section 8(9) & Section 13
 */
export function fileGrievanceTicket(
  category: DpdpGrievanceTicket['category'],
  description: string,
  contactEmail: string
): DpdpGrievanceTicket {
  const now = new Date();
  const deadline = new Date(now.getTime() + DPDP_CONSTANTS.SLA_HOURS * 60 * 60 * 1000);

  const ticket: DpdpGrievanceTicket = {
    ticketId: 'DPDP-IN-' + Math.floor(100000 + Math.random() * 900000),
    category,
    description,
    contactEmail,
    timestamp: now.toISOString(),
    status: 'logged',
    slaDeadline: deadline.toISOString(),
    dpoResponse: 'Saved in this browser. Remote delivery is not confirmed; contact support by email if needed.',
  };

  try {
    const tickets = getGrievanceTickets();
    tickets.unshift(ticket);
    localStorage.setItem(STORAGE_KEYS.GRIEVANCES, JSON.stringify(tickets));
  } catch (err) {
    console.warn('Failed to store grievance ticket:', err);
  }

  return ticket;
}

/**
 * Retrieves all filed grievance tickets
 */
export function getGrievanceTickets(): DpdpGrievanceTicket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GRIEVANCES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Generates an official printable Certificate of Data Principal Rights under DPDP Act 2023
 */
export function openPrintableDataPrincipalCertificate(): void {
  const prefs = getDpdpConsentPreferences();
  const nominee = getNomineeRecord();
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>TridentPDF local privacy summary</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 40px; color: #111827; background: #fff; }
    .cert-border { border: 2px solid #059669; padding: 32px; border-radius: 12px; max-width: 800px; margin: 0 auto; }
    .header { text-align: center; border-bottom: 2px solid #E5E7EB; padding-bottom: 20px; margin-bottom: 24px; }
    h1 { font-size: 22px; color: #065F46; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.5px; }
    h2 { font-size: 14px; color: #4B5563; font-weight: normal; margin: 0; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 20px 0; }
    .item { background: #F9FAFB; padding: 12px 16px; border-radius: 8px; border: 1px solid #E5E7EB; }
    .label { font-size: 11px; text-transform: uppercase; color: #6B7280; font-weight: bold; margin-bottom: 4px; }
    .val { font-size: 13px; font-weight: 600; color: #111827; }
    .statement { margin: 20px 0; padding: 16px; background: #ECFDF5; border-left: 4px solid #059669; border-radius: 4px; font-size: 13px; line-height: 1.6; color: #065F46; }
    .footer { margin-top: 32px; pt: 20px; border-top: 1px solid #E5E7EB; display: flex; justify-content: space-between; font-size: 11px; color: #6B7280; }
  </style>
</head>
<body>
  <div class="cert-border">
    <div class="header">
      <h1>Local privacy summary</h1>
      <h2>Self-generated browser record; not an official certificate</h2>
    </div>

    <div class="statement">
      <strong>Scope of this record:</strong><br>
      This is a summary of locally recorded preferences for <code>${prefs.dataPrincipalId}</code>. It does not certify legal compliance, identity, remote deletion or security.
    </div>

    <div class="grid">
      <div class="item">
        <div class="label">Data Principal ID</div>
        <div class="val">${prefs.dataPrincipalId}</div>
      </div>
      <div class="item">
        <div class="label">Affirmative Consent Status</div>
        <div class="val">${prefs.hasGivenAffirmativeConsent ? 'Affirmatively Granted (Sec. 6)' : 'Transient Session'}</div>
      </div>
      <div class="item">
        <div class="label">Privacy support</div>
        <div class="val">${DPDP_CONSTANTS.DPO_EMAIL}</div>
      </div>
      <div class="item">
        <div class="label">Designated Nominee (Sec. 14)</div>
        <div class="val">${nominee ? `${nominee.nomineeName} (${nominee.relationship})` : 'None designated'}</div>
      </div>
      <div class="item">
        <div class="label">Support response</div>
        <div class="val">No guaranteed response deadline</div>
      </div>
      <div class="item">
        <div class="label">Appellate Oversight</div>
        <div class="val">Data Protection Board of India (DPBI)</div>
      </div>
    </div>

    <div class="footer">
      <div>Generated locally by TridentPDF</div>
      <div>Date: ${dateStr}</div>
    </div>
  </div>
  <script>window.onload = function() { window.print(); }</script>
</body>
</html>`;

  printWindow.document.write(html);
  printWindow.document.close();
}

export type DpdpLanguageCode = 'en' | 'hi' | 'bn' | 'ta' | 'te' | 'mr' | 'gu' | 'kn';

export interface DpdpLanguageOption {
  code: DpdpLanguageCode;
  label: string;
  nativeLabel: string;
}

export const DPDP_SUPPORTED_LANGUAGES: DpdpLanguageOption[] = [{ code: 'en', label: 'English', nativeLabel: 'English' }];

const currentPrivacyNotice = {
  title: 'Privacy and processing notice',
  subtitle: 'How TridentPDF handles data; not a certification of legal compliance.',
  items: [
    { title: '1. Browser processing', desc: 'Many PDF operations run locally. The active document may be saved to IndexedDB with a one-hour expiry; cleanup occurs while the app runs or when it reloads. Downloaded files are outside this cleanup.' },
    { title: '2. Optional remote processing', desc: 'AI requests send extracted document text and questions to our server and configured Groq or Google Gemini models. Optional remote OCR sends rendered page images to an inference endpoint. Webpage rendering sends the URL and settings to Browserless on Vercel. Avoid sensitive content and private URLs.' },
    { title: '3. Other services', desc: 'Authentication, visit analytics, optional Microsoft Clarity analytics, error reports, advertising and support may contact remote services. Feedback and grievances may be forwarded by email. Provider handling and retention may vary; remote deletion or zero retention is not guaranteed.' },
    { title: '4. Your browser records', desc: 'Use the privacy controls to view or clear supported local records. This does not delete downloaded files or records held remotely. Contact support for other privacy requests.' },
    { title: '5. Privacy support', desc: 'Email ad4064773@gmail.com. A locally saved request is not proof of delivery. No guaranteed resolution deadline or verified official designation is claimed.' },
    { title: '6. Further information', desc: 'Read the processing and verification page for technical details. The Digital Personal Data Protection Act, 2023 may apply; this site does not claim independent legal certification.' },
  ],
};
export const DPDP_NOTICE_TEXT: Record<DpdpLanguageCode, typeof currentPrivacyNotice> = {
  en: currentPrivacyNotice, hi: currentPrivacyNotice, bn: currentPrivacyNotice, ta: currentPrivacyNotice,
  te: currentPrivacyNotice, mr: currentPrivacyNotice, gu: currentPrivacyNotice, kn: currentPrivacyNotice,
};
