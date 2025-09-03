
import { CLASSIFIER_URL } from "./classifier";

export async function classifierReachable(timeoutMs = 4000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const url = CLASSIFIER_URL.split("?")[0];
    await fetch(url, { method: "GET", signal: ctrl.signal });
    clearTimeout(t);
    return true;
  } catch (e) {
    clearTimeout(t);
    return false;
  }
}
