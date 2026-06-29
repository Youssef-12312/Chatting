import { useMemo, useState, useEffect } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { ref, onValue } from "firebase/database";
import { db, auth, rtdb } from "../firebase";
import useAuthStore from "../store/useAuthStore";
import useThemeStore from "../store/useThemeStore";
import ProfileModal from "./ProfileModal";
import toast from "react-hot-toast";

function getUserDisplayName(user) {
  return user?.displayName || user?.name || user?.email || "User";
}

function getUserPhotoURL(user) {
  return user?.photoURL || user?.avatar || "";
}

function getUserInitial(user) {
  return getUserDisplayName(user).charAt(0).toUpperCase();
}

function Avatar({ person, size = "md" }) {
  const photoURL = getUserPhotoURL(person);
  const sizeClass = size === "sm" ? "h-6 w-6 text-xs" : "h-8 w-8 text-sm";

  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt=""
        className={`${sizeClass} rounded-full object-cover`}
      />
    );
  }

  return (
    <div className={`${sizeClass} flex items-center justify-center rounded-full bg-gray-200 font-medium text-gray-600 dark:bg-slate-600 dark:text-slate-300`}>
      {getUserInitial(person)}
    </div>
  );
}

export default function Sidebar({ activeRoom, setActiveRoom, activeDM, setActiveDM }) {
  const { user, profile } = useAuthStore();
  const { dark, toggle } = useThemeStore();
  const [rooms, setRooms] = useState([]);
  const [users, setUsers] = useState([]);
  const [presence, setPresence] = useState({});
  const [newRoom, setNewRoom] = useState("");
  const [showInput, setShowInput] = useState(false);
  const [search, setSearch] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);

  const currentProfile = useMemo(() => ({
    uid: user?.uid,
    displayName: profile?.displayName || user?.displayName || "User",
    username: profile?.username || "",
    email: profile?.email || user?.email || "",
    photoURL: profile?.photoURL || user?.photoURL || "",
  }), [profile, user]);

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return users
      .filter((u) => {
        if (!term) return true;

        const displayName = getUserDisplayName(u).toLowerCase();
        const username = (u.username || "").toLowerCase();

        return displayName.includes(term) || username.includes(term);
      })
      .sort((a, b) => getUserDisplayName(a).localeCompare(getUserDisplayName(b)));
  }, [search, users]);

  useEffect(() => {
    const roomsQuery = query(collection(db, "rooms"), orderBy("createdAt", "asc"));

    return onSnapshot(roomsQuery, (snap) => {
      setRooms(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, []);

  useEffect(() => {
    return onSnapshot(collection(db, "users"), (snap) => {
      setUsers(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((u) => u.uid !== user.uid)
      );
    });
  }, [user.uid]);

  useEffect(() => {
    const presRef = ref(rtdb, "presence");

    return onValue(presRef, (snap) => {
      setPresence(snap.val() || {});
    });
  }, []);

  async function createRoom() {
    if (!newRoom.trim()) return;
    try {
      await addDoc(collection(db, "rooms"), {
        name: newRoom.trim().toLowerCase().replace(/\s+/g, "-"),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setNewRoom("");
      setShowInput(false);
    } catch {
      toast.error("Couldn't create the room");
    }
  }

  function openDirectMessage(selectedUser) {
    setActiveDM({
      ...selectedUser,
      name: getUserDisplayName(selectedUser),
    });
    setActiveRoom(null);
  }

  return (
    <>
      <div className="flex h-full w-64 flex-col border-r border-gray-200 bg-gray-50 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-3 dark:border-slate-700">
          <span className="text-sm font-semibold text-gray-900 dark:text-white">ChatFlow</span>
          <button
            onClick={toggle}
            className="ml-auto text-base text-gray-400 hover:text-gray-600 dark:hover:text-slate-300"
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {dark ? "☀️" : "🌙"}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          <div className="mb-2 px-3">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Rooms</span>
              <button
                onClick={() => setShowInput(!showInput)}
                className="flex h-5 w-5 items-center justify-center rounded text-sm text-gray-400 hover:text-blue-500"
              >
                +
              </button>
            </div>

            {showInput && (
              <div className="mb-2 mt-1 flex gap-1">
                <input
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createRoom()}
                  placeholder="Room name"
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                />
                <button onClick={createRoom} className="rounded-lg bg-blue-500 px-2 py-1.5 text-xs text-white hover:bg-blue-600">+</button>
              </div>
            )}

            {rooms.map((room) => (
              <button
                key={room.id}
                onClick={() => { setActiveRoom(room); setActiveDM(null); }}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                  activeRoom?.id === room.id
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                    : "text-gray-600 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                <span className="text-gray-400">#</span>
                {room.name}
              </button>
            ))}
          </div>

          <div className="px-3">
            <div className="px-2 py-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">
                {search.trim() ? "Search Results" : "Direct Messages"}
              </span>
            </div>

            <div className="mb-2 px-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search people"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
              />
            </div>

            {visibleUsers.map((u) => {
              const isOnline = presence[u.uid]?.online ?? u.online;

              return (
                <button
                  key={u.uid}
                  onClick={() => openDirectMessage(u)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                    activeDM?.uid === u.uid
                      ? "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                      : "text-gray-600 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <Avatar person={u} size="sm" />
                    <div className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-gray-50 dark:border-slate-900 ${isOnline ? "bg-green-400" : "bg-gray-300"}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate">{getUserDisplayName(u)}</p>
                    <p className="truncate text-xs text-gray-400">@{u.username || "username"}</p>
                  </div>
                </button>
              );
            })}

            {visibleUsers.length === 0 && (
              <p className="px-2 py-3 text-xs text-gray-400">
                {search.trim() ? "No users found." : "No direct messages yet."}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-gray-200 px-3 py-3 dark:border-slate-700">
          <button
            onClick={() => setProfileOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-gray-100 dark:hover:bg-slate-800"
          >
            <div className="relative flex-shrink-0">
              <Avatar person={currentProfile} />
              <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-gray-50 bg-green-400 dark:border-slate-900" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-gray-900 dark:text-white">{currentProfile.displayName}</p>
              <p className="truncate text-xs text-gray-400">@{currentProfile.username || "username"}</p>
            </div>
          </button>
          <button onClick={() => signOut(auth)} className="text-sm text-gray-400 hover:text-red-500" title="Sign out">↪</button>
        </div>
      </div>

      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} />}
    </>
  );
}
