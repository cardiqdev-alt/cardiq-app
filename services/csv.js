
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";

function escapeCSV(x) {
  const s = String(x ?? "");
  if (/[",\n]/.test(s)) return '"' + s.replaceAll('"', '""') + '"';
  return s;
}

export async function exportCollectionCSV(collection = [], path = FileSystem.documentDirectory + "cardiq-collection.csv") {
  const header = ["id","scryfall_id","name","set","set_name","collector_number","rarity","chosen_finish","qty","notes"].join(",");
  const rows = collection.map(c => [
    c.id, c.scryfall_id, c.name, c.set, c.set_name, c.collector_number, c.rarity, c.chosen_finish, c.qty ?? 1, c.notes ?? ""
  ].map(escapeCSV).join(","));
  const csv = [header, ...rows].join("\n");
  await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
  return path;
}

export async function importCollectionCSV() {
  const res = await DocumentPicker.getDocumentAsync({ type: "text/csv" });
  if (res.canceled || !res.assets?.length) return null;
  const file = res.assets[0];
  const data = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.UTF8 });
  const lines = data.split(/\r?\n/).filter(Boolean);
  const cols = lines.shift().split(",");
  const index = (name) => cols.indexOf(name);
  const out = [];
  for (const line of lines) {
    const cells = line.split(/,(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)/).map(s => s.replace(/^\"|\"$/g, "").replace(/\"\"/g, "\""));
    const obj = {
      id: cells[index("id")] || undefined,
      scryfall_id: cells[index("scryfall_id")] || undefined,
      name: cells[index("name")] || "",
      set: cells[index("set")] || "",
      set_name: cells[index("set_name")] || "",
      collector_number: cells[index("collector_number")] || "",
      rarity: cells[index("rarity")] || "",
      chosen_finish: cells[index("chosen_finish")] || "nonfoil",
      qty: Number(cells[index("qty")] || 1),
      notes: cells[index("notes")] || "",
    };
    out.push(obj);
  }
  return out;
}
