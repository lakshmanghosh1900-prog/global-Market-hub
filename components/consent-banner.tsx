"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CONSENT_KEY, setStorageConsent } from "@/lib/storage-consent";
export function ConsentBanner() {
  const [open, setOpen] = useState(true);
  useEffect(() => { try { setOpen(!localStorage.getItem(CONSENT_KEY)); } catch { setOpen(true); } }, []);
  const choose = (accepted: boolean) => { setStorageConsent(accepted); setOpen(false); };
  return <aside aria-label="Browser storage and affiliate tracking choices" className="shell consent-notice">
    {open ? <><h2>Storage and affiliate links</h2><p>Cart and wishlist use browser storage when you save items; guest session cookies support those features. Optional chat history stays on this device only if you allow it. Chat messages you send are processed to answer your request; avoid sensitive personal information. Outbound affiliate links can pass referral identifiers to merchants or networks, which apply their own privacy policies. Allowing chat storage does not authorize unrelated tracking.</p><p>You can decline optional history and continue browsing. Withdraw permission here at any time; withdrawal removes saved chat history. Clear cart and wishlist using their controls or your browser settings.</p><Link href="/in/privacy">Read the privacy notice</Link><div><button type="button" onClick={() => choose(false)}>Decline optional history</button> <button type="button" onClick={() => choose(true)}>Allow chat history on this device</button></div></> : <button type="button" onClick={() => setOpen(true)}>Privacy and storage choices</button>}
  </aside>;
}
