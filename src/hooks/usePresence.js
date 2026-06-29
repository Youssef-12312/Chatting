import { useEffect } from "react";
import { ref, set, onDisconnect, serverTimestamp } from "firebase/database";
import {
  doc,
  serverTimestamp as firestoreServerTimestamp,
  setDoc,
} from "firebase/firestore";
import { db, rtdb } from "../firebase";

export default function usePresence(userId) {
  useEffect(() => {
    if (!userId) return;

    const presenceRef = ref(rtdb, `presence/${userId}`);
    const userRef = doc(db, "users", userId);
    const syncFirestorePresence = (online) => {
      setDoc(userRef, {
        online,
        lastSeen: firestoreServerTimestamp(),
      }, { merge: true }).catch(() => undefined);
    };

    set(presenceRef, { online: true, lastSeen: serverTimestamp() });
    syncFirestorePresence(true);

    onDisconnect(presenceRef).set({
      online: false,
      lastSeen: serverTimestamp(),
    });

    return () => {
      set(presenceRef, { online: false, lastSeen: serverTimestamp() });
      syncFirestorePresence(false);
    };
  }, [userId]);
}
