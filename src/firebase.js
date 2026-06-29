import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAE6wv0WphYmhYbmnqCK5MPxLfTd_Khm4Y",
  authDomain: "chatting-app-96b0b.firebaseapp.com",
  projectId: "chatting-app-96b0b",
  storageBucket: "chatting-app-96b0b.firebasestorage.app",
  messagingSenderId: "557863823319",
  appId: "1:557863823319:web:0153c541ed769cda118d92"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const rtdb = getDatabase(app);
export const googleProvider = new GoogleAuthProvider();