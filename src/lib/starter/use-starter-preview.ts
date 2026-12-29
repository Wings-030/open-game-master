"use client";

import { useEffect, useState } from "react";
import { odmLocaleHeaders, useLocale } from "@/lib/locale";
import type { Locale } from "@/lib/i18n/translate";

type Starter = {
  oneShot: { id: string; title: string; tagline: string; description: string };
  pregens: Array<{ id: string; name: string; tagline: string; blurb: string }>;
};

// The dashboard stays mounted when its dialog closes. Don't reuse a
// previous language's cards, even if that request finishes last.
export function useStarterPreview(open = true) {
  const locale = useLocale();
  const [result, setResult] = useState<{ locale: Locale; data: Starter | null } | null>(null);
  const cached = result?.locale === locale ? result.data : undefined;
  const loaded = !!cached;
  useEffect(() => {
    if (!open || loaded) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/starter", { headers: odmLocaleHeaders(), signal })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((data: Starter | null) => {
        if (!signal.aborted) setResult({ locale, data });
      });
    return () => controller.abort();
  }, [open, locale, loaded]);
  return cached;
}
