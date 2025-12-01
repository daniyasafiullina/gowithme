 import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDNfokBHS5qfgpKH5fq11ynFZAehMwiJK8",
  authDomain: "gowithme-d5663.firebaseapp.com",
  projectId: "gowithme-d5663",
  storageBucket: "gowithme-d5663.firebasestorage.app", 
  messagingSenderId: "20066068783",
  appId: "1:20066068783:web:d7d25fad194c55d67a99da",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
