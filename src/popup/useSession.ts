import { useEffect, useState } from "react";
import { User } from "@supabase/auth-js";
import { AUTH_STORAGE_KEY } from "../config";
import { syncPopup } from "../gate";
import { readStoredUser, signOut } from "../lib/supabase";

/** 저장소의 세션을 따라갑니다. 네트워크를 기다리지 않습니다. */
export function useSession() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = () =>
      readStoredUser()
        .then(setUser)
        .catch((error) => console.error("Error reading session:", error))
        .finally(() => setLoading(false));
    const onChanged = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === "local" && AUTH_STORAGE_KEY in changes) void loadUser();
    };

    void loadUser();
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  const logout = async () => {
    try {
      await signOut();
      await syncPopup();
    } finally {
      // 창을 닫지 않고 로그인 화면의 계정 전환 안내를 보여 줍니다.
      setUser(null);
    }
  };

  return { user, loading, logout: () => void logout() };
}
