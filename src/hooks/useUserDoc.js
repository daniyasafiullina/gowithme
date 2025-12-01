
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, onSnapshot } from "firebase/firestore";

export function useUserDoc() {
  const [profile, setProfile] = useState(undefined); 

  useEffect(() => {

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      if (!u) {
        setProfile(null);
        return;
      }
      const ref = doc(db, "users", u.uid);
      const unsubDoc = onSnapshot(
        ref,
        (snap) => setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null),
        (err) => {
          console.error("useUserDoc error:", err);
          setProfile(null);
        }
      );
    
      return () => unsubDoc();
    });

    return () => unsubAuth();
  }, []);

  return profile; 
}