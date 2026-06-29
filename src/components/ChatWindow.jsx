import { useState, useEffect, useRef } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy,
  doc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";
import { format } from "date-fns";
import { db } from "../firebase";
import useAuthStore from "../store/useAuthStore";

function getDMId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function getUserDisplayName(user) {
  return user?.displayName || user?.name || user?.email || "User";
}

function getUserPhotoURL(user) {
  return user?.photoURL || user?.avatar || "";
}

function Avatar({ person, className = "mt-1 h-7 w-7 flex-shrink-0" }) {
  const photoURL = getUserPhotoURL(person);
  const displayName = getUserDisplayName(person);

  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt=""
        className={`${className} rounded-full object-cover`}
      />
    );
  }

  return (
    <div className={`${className} flex items-center justify-center rounded-full bg-gray-200 text-xs font-medium text-gray-600 dark:bg-slate-600 dark:text-slate-300`}>
      {displayName.charAt(0).toUpperCase()}
    </div>
  );
}

export default function ChatWindow({ room, dmUser }) {
  const { user, profile } = useAuthStore();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState({});
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);
  const isRoom = !!room;
  const dmId = dmUser ? getDMId(user.uid, dmUser.uid) : null;
  const senderName = profile?.displayName || user.displayName || "User";
  const collectionPath = isRoom
    ? `rooms/${room.id}/messages`
    : dmId
      ? `directMessages/${dmId}/messages`
      : null;
  const typingPath = isRoom
    ? `rooms/${room.id}/typing`
    : dmId
      ? `directMessages/${dmId}/typing`
      : null;

  useEffect(() => {
    if (!collectionPath) return;

    const messagesQuery = query(
      collection(db, collectionPath),
      orderBy("createdAt", "asc")
    );

    return onSnapshot(messagesQuery, (snap) => {
      setMessages(snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })));
    });
  }, [collectionPath]);

  useEffect(() => {
    if (!typingPath) return;

    return onSnapshot(collection(db, typingPath), (snap) => {
      const typingUsers = {};

      snap.docs.forEach((d) => {
        if (d.id !== user.uid) typingUsers[d.id] = d.data();
      });
      setTyping(typingUsers);
    });
  }, [typingPath, user.uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!text.trim() || !collectionPath) return;

    const content = text.trim();

    setText("");
    await stopTyping();
    await addDoc(collection(db, collectionPath), {
      text: content,
      senderId: user.uid,
      senderName,
      createdAt: serverTimestamp(),
    });
  }

  async function startTyping() {
    if (!typingPath) return;

    try {
      await setDoc(doc(db, typingPath, user.uid), {
        name: senderName,
        timestamp: serverTimestamp(),
      });
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(stopTyping, 3000);
    } catch {
      return;
    }
  }

  async function stopTyping() {
    if (!typingPath) return;

    clearTimeout(typingTimer.current);
    try {
      await deleteDoc(doc(db, typingPath, user.uid));
    } catch {
      return;
    }
  }

  const typingNames = Object.values(typing).map((t) => t.name);

  if (!room && !dmUser) {
    return (
      <div className="flex flex-1 items-center justify-center bg-white dark:bg-slate-800">
        <div className="text-center text-gray-400 dark:text-slate-500">
          <div className="mb-4 text-5xl">💬</div>
          <p className="text-lg font-medium">Choose Room Or A Person To Chat With</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-slate-800">
      <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-slate-700">
        {isRoom ? (
          <>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 font-bold text-blue-500 dark:bg-blue-900/30">#</div>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{room.name}</p>
              <p className="text-xs text-gray-400">Room</p>
            </div>
          </>
        ) : (
          <>
            <Avatar person={dmUser} className="h-8 w-8" />
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{getUserDisplayName(dmUser)}</p>
              <p className="text-xs text-gray-400">@{dmUser.username || "username"}</p>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {messages.map((msg, i) => {
          const isOwn = msg.senderId === user.uid;
          const showName = !isOwn && (i === 0 || messages[i - 1].senderId !== msg.senderId);
          const time = msg.createdAt?.toDate
            ? format(msg.createdAt.toDate(), "hh:mm a")
            : "";

          return (
            <div key={msg.id} className={`flex gap-2 ${isOwn ? "flex-row-reverse" : ""}`}>
              {!isOwn && <Avatar person={{ displayName: msg.senderName }} />}
              <div className={`flex max-w-xs flex-col gap-1 lg:max-w-md ${isOwn ? "items-end" : ""}`}>
                {showName && (
                  <span className="px-1 text-xs text-gray-400">{msg.senderName}</span>
                )}
                <div className={`rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  isOwn
                    ? "rounded-tr-sm bg-blue-500 text-white"
                    : "rounded-tl-sm bg-gray-100 text-gray-900 dark:bg-slate-700 dark:text-white"
                }`}>
                  {msg.text}
                </div>
                <span className="px-1 text-xs text-gray-300 dark:text-slate-600">{time}</span>
              </div>
            </div>
          );
        })}

        {typingNames.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <div className="flex gap-0.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
            <span>{typingNames.join(", ")} {typingNames.length === 1 ? "is typing" : "are typing"}...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="border-t border-gray-200 px-4 py-3 dark:border-slate-700">
        <form onSubmit={sendMessage} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 focus-within:border-transparent focus-within:ring-2 focus-within:ring-blue-500 dark:border-slate-600 dark:bg-slate-700">
          <input
            value={text}
            onChange={(e) => { setText(e.target.value); startTyping(); }}
            onBlur={stopTyping}
            placeholder={isRoom ? `Message in #${room.name}` : `Message to ${getUserDisplayName(dmUser)}`}
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none dark:text-white"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-blue-500 text-white transition-colors hover:bg-blue-600 disabled:opacity-30"
          >
            ↑
          </button>
        </form>
      </div>
    </div>
  );
}
