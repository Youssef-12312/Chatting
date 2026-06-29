import { useState } from "react";
import toast from "react-hot-toast";
import useAuthStore from "../store/useAuthStore";
import {
  normalizeUsername,
  updateUserProfile,
  validateUsername,
} from "../services/userProfile";

export default function ProfileModal({ onClose }) {
  const { user, profile, setProfile } = useAuthStore();
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || "");
  const [username, setUsername] = useState(profile?.username || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const usernameError = validateUsername(username);
  const isInvalid = !displayName.trim() || !!usernameError;

  async function handleSubmit(e) {
    e.preventDefault();

    if (!displayName.trim()) {
      setError("Display name is required.");
      return;
    }

    if (usernameError) {
      setError(usernameError);
      return;
    }

    setSaving(true);
    setError("");

    try {
      const updatedProfile = await updateUserProfile(user.uid, {
        displayName,
        username,
      });

      setProfile(updatedProfile);
      toast.success("Profile updated");
      setSaving(false);
      onClose();
    } catch (err) {
      setError(err.message || "Could not update your profile.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4">
      <button
        type="button"
        aria-label="Close profile modal"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">Profile</h2>
            <p className="text-xs text-gray-400">@{profile?.username || normalizeUsername(username) || "username"}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            ×
          </button>
        </div>

        <div className="mb-4 flex flex-col gap-2">
          <label className="text-xs font-medium text-gray-500 dark:text-slate-400" htmlFor="displayName">
            Display name
          </label>
          <input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
          />
        </div>

        <div className="mb-4 flex flex-col gap-2">
          <label className="text-xs font-medium text-gray-500 dark:text-slate-400" htmlFor="username">
            Username
          </label>
          <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 focus-within:ring-2 focus-within:ring-blue-500 dark:border-slate-600 dark:bg-slate-700">
            <span className="text-sm text-gray-400">@</span>
            <input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              className="min-w-0 flex-1 bg-transparent pl-1 text-sm text-gray-900 outline-none dark:text-white"
            />
          </div>
          <p className="text-xs text-gray-400">3-20 characters. Letters, numbers, and underscores only.</p>
        </div>

        {(error || usernameError) && (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-950/30 dark:text-red-300">
            {error || usernameError}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-medium text-gray-500 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || isInvalid}
            className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
