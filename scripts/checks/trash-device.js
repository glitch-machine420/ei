(async () => {
  const out = {};
  const ws = window.__eiWorkspace;
  await ws.writeText({ path: "ei-trash-proof.txt", content: "trash me\n" });
  const before = await ws.list({ path: "" });
  out.createdVisible = before.entries.some((e) => e.name === "ei-trash-proof.txt");
  const res = await ws.trash({ path: "ei-trash-proof.txt" });
  out.trashed = res.trashed;
  out.movedTo = res.to;
  const after = await ws.list({ path: "" });
  out.stillVisible = after.entries.some((e) => e.name === "ei-trash-proof.txt");
  const trash = await ws.list({ path: "ei-home/trash" });
  out.inTrash = trash.entries.some((e) => e.name.endsWith("ei-trash-proof.txt"));
  out.trashCount = trash.entries.length;
  return JSON.stringify(out, null, 1);
})()
