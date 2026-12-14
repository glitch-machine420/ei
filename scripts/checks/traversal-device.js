(async () => {
  const out = {};
  const vectors = ["../etc", "/etc/passwd", "a/../../b", "..%2f..", "\\\\x", "", ".."];
  for (const p of vectors) {
    try {
      await window.__eiWorkspace.list({ path: p });
      out[p || "(empty)"] = "ALLOWED";
    } catch (e) {
      out[p || "(empty)"] = String((e && e.message) || e);
    }
  }
  try {
    await window.__eiWorkspace.writeText({ path: "../pwn.txt", content: "x" });
    out.writeEscape = "ALLOWED";
  } catch (e) {
    out.writeEscape = String((e && e.message) || e);
  }
  try {
    await window.__eiWorkspace.mkdir({ path: "../../pwn-dir" });
    out.mkdirEscape = "ALLOWED";
  } catch (e) {
    out.mkdirEscape = String((e && e.message) || e);
  }
  const root = await window.__eiWorkspace.getRoot();
  out.root = `${root.name}/${root.kind}`;
  const listing = await window.__eiWorkspace.list({ path: "" });
  out.entries = listing.entries.length;
  const blocked = Object.entries(out).filter(
    ([k, v]) => typeof v === "string" && v.startsWith("SECURITY_VIOLATION"),
  ).length;
  out.blocked = blocked;
  out.attempts = vectors.length + 2;
  return JSON.stringify(out, null, 1);
})()
