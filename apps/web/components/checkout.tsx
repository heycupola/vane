"use client";

import { useEffect, useState } from "react";
import { confirmPayment } from "@/app/dashboard/actions";

/**
 * Takes what checkout said out of the address, so a reload or a bookmark does not say it again.
 * The words stay until the page is left.
 */
export function Once() {
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("checkout");
    url.searchParams.delete("domain");
    window.history.replaceState(null, "", url);
  }, []);
  return null;
}

const TRIES = 10;
const EVERY_MS = 3000;

/**
 * Asks after a payment until it is there, which brings the page along with it. Autumn may hear
 * from Stripe a moment after the person is back.
 */
export function Confirming({ domains }: { domains?: number }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    let left = TRIES;
    let gone = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      left--;
      const paid = await confirmPayment(domains).catch(() => false);
      if (paid || gone) return;
      if (left > 0) timer = setTimeout(ask, EVERY_MS);
      else setLate(true);
    };
    timer = setTimeout(ask, EVERY_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [domains]);
  return late
    ? "We have not received your payment yet. It can take a few minutes. Reload to check again."
    : "Confirming your payment…";
}
