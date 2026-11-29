export async function fetchJson(url, options) {
  const res = await fetch(url, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchList(url) {
  const data = await fetchJson(url);
  if (!Array.isArray(data)) {
    throw new Error("Could not load data");
  }
  return data;
}
