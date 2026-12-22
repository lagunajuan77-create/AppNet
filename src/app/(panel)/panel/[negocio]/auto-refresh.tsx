"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const INTERVAL = 60_000;

/** Mantiene al día el punto rojo y la bandeja sin recargar la página. */
export function AutoRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const lastPathname = useRef(pathname);

  // El menú no se vuelve a pedir solo al cambiar de pantalla.
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    router.refresh();
  }, [pathname, router]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, INTERVAL);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  return null;
}
