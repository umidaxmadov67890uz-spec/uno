// Server muhit o'zgaruvchilaridan Firebase service account'ni o'qish (api/command.js ishlatadi).
// FIREBASE_SERVICE_ACCOUNT: serviceAccountKey.json faylining MATNI (JSON) yoki shu matnning base64 ko'rinishi.

/** @param {string | undefined} raw */
export function parseServiceAccount(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT muhit o'zgaruvchisi o'rnatilmagan");
  }
  let text = raw.trim();
  if (!text.startsWith('{')) {
    try {
      text = Buffer.from(text, 'base64').toString('utf8').trim();
    } catch {
      /* quyida JSON.parse xato beradi */
    }
  }
  let sa;
  try {
    sa = JSON.parse(text);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT yaroqsiz: JSON yoki base64(JSON) bo'lishi kerak");
  }
  if (sa && typeof sa.private_key === 'string') sa.private_key = sa.private_key.replace(/\\n/g, '\n'); // \n belgisi matn bo'lib qolgan bo'lsa tuzatamiz
  for (const key of ['project_id', 'client_email', 'private_key']) {
    if (!sa || typeof sa[key] !== 'string' || !sa[key]) throw new Error(`FIREBASE_SERVICE_ACCOUNT ichida "${key}" maydoni yo'q`);
  }
  return sa;
}
