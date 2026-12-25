"use client";
import { useEffect } from "react";
import { setUiMode } from "./UiMode";

/** /parent is always the Easy Mode home, whatever this device was set to before. */
export function ForceSenior() {
  useEffect(() => {
    if (document.documentElement.dataset.uiMode !== "senior") setUiMode("senior");
  }, []);
  return null;
}
