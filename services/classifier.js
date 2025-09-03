// Update this to your backend endpoint
export const CLASSIFIER_URL = "http://192.168.1.170:5001/classify";

export async function scanImageWithBackend(uri) {
  const form = new FormData();
  form.append("file", {
    uri,
    name: "card.jpg",
    type: "image/jpeg",
  });
  const res = await fetch(CLASSIFIER_URL, {
    method: "POST",
    body: form,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Classifier error: ${res.status} ${t}`);
  }
  return await res.json(); // { name }
}
