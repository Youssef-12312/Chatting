import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import toast, { Toaster } from "react-hot-toast";
import { auth } from "./firebase";
import { ensureUserProfile } from "./services/userProfile";
import useAuthStore from "./store/useAuthStore";
import useThemeStore from "./store/useThemeStore";
import usePresence from "./hooks/usePresence";
import AuthPage from "./components/AuthPage";
import Sidebar from "./components/Sidebar";
import ChatWindow from "./components/ChatWindow";

function ChatApp() {
  const { user } = useAuthStore();
  const [activeRoom, setActiveRoom] = useState(null);
  const [activeDM, setActiveDM]     = useState(null);
  usePresence(user?.uid);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        activeRoom={activeRoom}
        setActiveRoom={setActiveRoom}
        activeDM={activeDM}
        setActiveDM={setActiveDM}
      />
      <ChatWindow room={activeRoom} dmUser={activeDM} />
    </div>
  );
}

export default function App() {
  const { user, loading, setUser, setProfile, setLoading } = useAuthStore();
  const { init } = useThemeStore();

  useEffect(() => {
    let isMounted = true;

    init();
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      if (!isMounted) return;

      if (!authUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(authUser);

      try {
        const profile = await ensureUserProfile(authUser);

        if (isMounted) setProfile(profile);
      } catch {
        if (isMounted) {
          setProfile(null);
          toast.error("Could not load your profile.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [init, setLoading, setProfile, setUser]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-900">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-center" />
      {user ? <ChatApp /> : <AuthPage />}
    </>
  );
}
