import { updateProfile } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase";

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const MAX_USERNAME_LENGTH = 20;

export function normalizeUsername(value) {
  return value.trim().toLowerCase();
}

export function validateUsername(value) {
  const username = normalizeUsername(value);

  if (!username) return "Username is required.";
  if (username.length < 3) return "Username must be at least 3 characters.";
  if (username.length > MAX_USERNAME_LENGTH) return "Username must be 20 characters or less.";
  if (/\s/.test(username)) return "Username cannot contain spaces.";
  if (!USERNAME_REGEX.test(username)) {
    return "Username can only contain letters, numbers, and underscores.";
  }

  return "";
}

function getDisplayName(authUser, preferredDisplayName, existingProfile = {}) {
  return (
    preferredDisplayName?.trim() ||
    existingProfile.displayName ||
    existingProfile.name ||
    authUser.displayName ||
    authUser.email?.split("@")[0] ||
    "User"
  );
}

function sanitizeUsernameBase(displayName, uid) {
  const fallbackId = uid.replace(/[^a-z0-9_]/gi, "").toLowerCase().slice(0, 12);
  const fallback = `user_${fallbackId || Date.now()}`;
  const base = displayName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (base.length < 3) return fallback.slice(0, MAX_USERNAME_LENGTH);

  return base.slice(0, MAX_USERNAME_LENGTH);
}

function buildUsernameCandidate(base, suffix) {
  if (!suffix) return base.slice(0, MAX_USERNAME_LENGTH);

  const suffixText = String(suffix);
  const stem = base.slice(0, MAX_USERNAME_LENGTH - suffixText.length);

  return `${stem}${suffixText}`;
}

export async function isUsernameAvailable(username, currentUid) {
  const cleanUsername = normalizeUsername(username);
  const usersQuery = query(
    collection(db, "users"),
    where("username", "==", cleanUsername),
    limit(1)
  );
  const snapshot = await getDocs(usersQuery);

  return snapshot.docs.every((userDoc) => {
    const data = userDoc.data();

    return userDoc.id === currentUid || data.uid === currentUid;
  });
}

export async function generateUniqueUsername(displayName, uid) {
  const base = sanitizeUsernameBase(displayName, uid);

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const suffix = attempt === 0 ? "" : attempt + 1;
    const candidate = buildUsernameCandidate(base, suffix);

    if (await isUsernameAvailable(candidate, uid)) return candidate;
  }

  return sanitizeUsernameBase(`user_${uid}`, uid);
}

export async function ensureUserProfile(authUser, preferredDisplayName) {
  if (!authUser?.uid) throw new Error("Missing authenticated user.");

  const userRef = doc(db, "users", authUser.uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    const displayName = getDisplayName(authUser, preferredDisplayName);
    const username = await generateUniqueUsername(displayName, authUser.uid);

    await setDoc(userRef, {
      uid: authUser.uid,
      displayName,
      email: authUser.email || "",
      photoURL: authUser.photoURL || "",
      createdAt: serverTimestamp(),
      online: true,
      lastSeen: serverTimestamp(),
      username,
    });

    const createdSnapshot = await getDoc(userRef);

    return { id: createdSnapshot.id, ...createdSnapshot.data() };
  }

  const existingProfile = snapshot.data();
  const displayName = getDisplayName(authUser, preferredDisplayName, existingProfile);
  const updates = {
    online: true,
    lastSeen: serverTimestamp(),
  };

  if (!existingProfile.uid) updates.uid = authUser.uid;
  if (!existingProfile.displayName) updates.displayName = displayName;
  if (existingProfile.email === undefined) updates.email = authUser.email || "";
  if (existingProfile.photoURL === undefined) {
    updates.photoURL = existingProfile.avatar || authUser.photoURL || "";
  }
  if (!existingProfile.createdAt) updates.createdAt = serverTimestamp();
  if (!existingProfile.username) {
    updates.username = await generateUniqueUsername(displayName, authUser.uid);
  }

  await setDoc(userRef, updates, { merge: true });

  const updatedSnapshot = await getDoc(userRef);

  return { id: updatedSnapshot.id, ...updatedSnapshot.data() };
}

export async function updateUserProfile(uid, values) {
  const displayName = values.displayName.trim();
  const username = normalizeUsername(values.username);
  const usernameError = validateUsername(username);

  if (!displayName) throw new Error("Display name is required.");
  if (usernameError) throw new Error(usernameError);
  if (!(await isUsernameAvailable(username, uid))) {
    throw new Error("That username is already taken.");
  }

  const userRef = doc(db, "users", uid);

  await updateDoc(userRef, {
    displayName,
    username,
  });

  if (auth.currentUser?.uid === uid && auth.currentUser.displayName !== displayName) {
    await updateProfile(auth.currentUser, { displayName });
  }

  const updatedSnapshot = await getDoc(userRef);

  return { id: updatedSnapshot.id, ...updatedSnapshot.data() };
}
