import admin from "firebase-admin";
import { ConfigError } from "./config";

function initFirebaseAdmin(): admin.app.App {
  if (admin.apps.length > 0 && admin.apps[0]) {
    return admin.apps[0];
  }

  const jsonStr = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      return admin.initializeApp({
        credential: admin.credential.cert(parsed),
      });
    } catch {
      throw new ConfigError("Firebase Admin", [
        "valid FIREBASE_SERVICE_ACCOUNT_JSON",
      ]);
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();

  const missing: string[] = [];
  if (!projectId) missing.push("FIREBASE_PROJECT_ID");
  if (!clientEmail) missing.push("FIREBASE_CLIENT_EMAIL");
  if (!privateKey) missing.push("FIREBASE_PRIVATE_KEY");

  if (missing.length > 0) {
    throw new ConfigError("Firebase Admin", missing);
  }

  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: projectId!,
      clientEmail: clientEmail!,
      privateKey: privateKey!,
    }),
  });
}

export async function verifyFirebaseToken(idToken: string) {
  const app = initFirebaseAdmin();
  return admin.auth(app).verifyIdToken(idToken);
}
