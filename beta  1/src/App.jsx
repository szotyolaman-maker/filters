import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Factory,
  LogIn,
  Moon,
  Pencil,
  Settings,
  Sun,
  Sunset,
  CheckCircle2,
  PackageCheck,
} from "lucide-react";

const MACHINE_OPTIONS = ["DF6 No. 1", "DF6 No. 2"];
const SHIFT_OPTIONS = [
  { id: "de", label: "Délelőtt", icon: Sun },
  { id: "du", label: "Délután", icon: Sunset },
  { id: "ej", label: "Éjszaka", icon: Moon },
];

const initialItems = [
  {
    id: "1",
    product: "Mono filter 7.72 x 108 mm",
    lot: "LOT-2026-001",
    po: "PO-45001",
    palletsTarget: 76,
    machineLogs: ["DF6 No. 1", "DF6 No. 2"],
    closed: false,
  },
  {
    id: "2",
    product: "Mono filter 7.72 x 120 mm",
    lot: "LOT-2026-002",
    po: "PO-45002",
    palletsTarget: 40,
    machineLogs: ["DF6 No. 1"],
    closed: false,
  },
];

const initialPallets = [
  { id: "p1", itemId: "1", palletNumber: 1, status: "done", boxes: 30, machine: "DF6 No. 1", createdAt: "2026. 03. 27. 08:15" },
  { id: "p2", itemId: "1", palletNumber: 2, status: "done", boxes: 30, machine: "DF6 No. 2", createdAt: "2026. 03. 27. 09:10" },
  { id: "p3", itemId: "1", palletNumber: 3, status: "done", boxes: 30, machine: "DF6 No. 1", createdAt: "2026. 03. 27. 10:05" },
  { id: "p4", itemId: "1", palletNumber: 4, status: "partial", boxes: 12, machine: "DF6 No. 1", createdAt: "2026. 03. 27. 11:20" },
];

function nowText() {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function todayText() {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function parseWholeNumber(value) {
  if (String(value).trim() === "") return 0;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  return parsed;
}

function Panel({ children, className = "" }) {
  return <div className={`rounded-3xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}

function FieldLabel({ children }) {
  return <label className="text-sm font-semibold text-slate-700">{children}</label>;
}

export default function ProfilterRaklapApp() {
  const [loggedInShift, setLoggedInShift] = useState("");
  const [loggedInMachine, setLoggedInMachine] = useState(MACHINE_OPTIONS[0]);
  const [operatorName, setOperatorName] = useState("");
  const [boxesPerPallet, setBoxesPerPallet] = useState(30);
  const [activeTab, setActiveTab] = useState("packing");
  const [items, setItems] = useState(initialItems);
  const [pallets, setPallets] = useState(initialPallets);
  const [activeItemId, setActiveItemId] = useState(initialItems[0]?.id || "");
  const [partialInput, setPartialInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [reportMachineFilter, setReportMachineFilter] = useState("all");
  const [newItem, setNewItem] = useState({
    product: "",
    lot: "",
    po: "",
    palletsTarget: 76,
  });
  const [selectedCorrectionItemId, setSelectedCorrectionItemId] = useState(initialItems[0]?.id || "");
  const [selectedCorrectionPalletId, setSelectedCorrectionPalletId] = useState("");
  const [correctionMode, setCorrectionMode] = useState("delete");
  const [correctionBoxes, setCorrectionBoxes] = useState("");
  const [correctionNote, setCorrectionNote] = useState("");
  const [auditLog, setAuditLog] = useState([]);

  const resetMessages = () => {
    setErrorMessage("");
    setSuccessMessage("");
  };

  const activeItem = useMemo(() => items.find((item) => item.id === activeItemId) || null, [items, activeItemId]);
  const correctionItem = useMemo(() => items.find((item) => item.id === selectedCorrectionItemId) || null, [items, selectedCorrectionItemId]);

  const openItems = useMemo(() => items.filter((item) => !item.closed), [items]);
  const visibleReports = useMemo(() => {
    if (reportMachineFilter === "all") return pallets;
    return pallets.filter((pallet) => pallet.machine === reportMachineFilter);
  }, [pallets, reportMachineFilter]);

  const palletsForActiveItem = useMemo(() => pallets.filter((p) => p.itemId === activeItemId), [pallets, activeItemId]);
  const correctionPallets = useMemo(
    () => pallets.filter((p) => p.itemId === selectedCorrectionItemId).sort((a, b) => a.palletNumber - b.palletNumber),
    [pallets, selectedCorrectionItemId]
  );
  const selectedCorrectionPallet = useMemo(
    () => correctionPallets.find((p) => p.id === selectedCorrectionPalletId) || null,
    [correctionPallets, selectedCorrectionPalletId]
  );

  const completedPallets = palletsForActiveItem.filter((p) => p.status === "done").length;
  const partialPallet = palletsForActiveItem.find((p) => p.status === "partial") || null;
  const partialBoxes = partialPallet?.boxes || 0;
  const remainingBoxes = Math.max(boxesPerPallet - partialBoxes, 0);
  const nextPalletNumber = completedPallets + 1;
  const palletsProgressText = activeItem ? `${completedPallets}/${activeItem.palletsTarget}` : "0/0";

  const createAudit = (text) => {
    setAuditLog((prev) => [{ id: makeId(), text, createdAt: nowText() }, ...prev]);
  };

  const renumberItemPallets = (itemId, palletList) => {
    const sameItem = palletList
      .filter((p) => p.itemId === itemId)
      .sort((a, b) => a.palletNumber - b.palletNumber)
      .map((p, index) => ({ ...p, palletNumber: index + 1 }));
    const others = palletList.filter((p) => p.itemId !== itemId);
    return [...others, ...sameItem];
  };

  const validateShiftInput = () => {
    const parsed = parseWholeNumber(partialInput);
    if (parsed === null) return "Egész számot adj meg.";
    if (parsed < 0) return "Negatív szám nem adható meg.";
    if (parsed > remainingBoxes) return `Túl sok doboz. Ehhez a raklaphoz már csak ${remainingBoxes} doboz adható.`;
    return null;
  };

  const loginShift = (shiftLabel) => {
    if (!activeItemId) {
      setErrorMessage("Válassz tételt a belépéshez.");
      return;
    }
    resetMessages();
    setLoggedInShift(shiftLabel);
    setActiveTab("packing");
    setPartialInput("");
  };

  const closeCurrentPallet = () => {
    if (!activeItem) return;
    if (partialPallet) {
      setErrorMessage("Van félkész raklap. Előbb azt kell befejezni vagy javítani.");
      return;
    }
    if (completedPallets >= activeItem.palletsTarget) {
      setErrorMessage("A tétel elérte a megadott raklapszámot.");
      return;
    }
    resetMessages();
    const newPallet = {
      id: makeId(),
      itemId: activeItem.id,
      palletNumber: nextPalletNumber,
      status: "done",
      boxes: boxesPerPallet,
      machine: loggedInMachine,
      createdAt: nowText(),
    };
    setPallets((prev) => [...prev, newPallet]);
    setSuccessMessage(`${nextPalletNumber}. raklap készre zárva.`);
  };

  const finishPartialPallet = () => {
    if (!activeItem || !partialPallet) return;
    const error = validateShiftInput();
    if (error) {
      setErrorMessage(error);
      return;
    }
    const parsed = parseWholeNumber(partialInput) ?? 0;
    if (partialBoxes + parsed !== boxesPerPallet) {
      setErrorMessage(`A raklap csak akkor zárható, ha pontosan ${boxesPerPallet} doboz jön ki.`);
      return;
    }
    resetMessages();
    setPallets((prev) =>
      prev.map((p) =>
        p.id === partialPallet.id ? { ...p, status: "done", boxes: boxesPerPallet, machine: loggedInMachine, createdAt: nowText() } : p
      )
    );
    setPartialInput("");
    setSuccessMessage(`${partialPallet.palletNumber}. raklap befejezve.`);
  };

  const endShift = () => {
    if (!activeItem) return;
    const error = validateShiftInput();
    if (error) {
      setErrorMessage(error);
      return;
    }
    const parsed = parseWholeNumber(partialInput) ?? 0;
    resetMessages();

    if (parsed === 0) {
      setLoggedInShift("");
      setOperatorName("");
      setSuccessMessage("Műszak lezárva.");
      return;
    }

    if (partialPallet) {
      const nextBoxes = partialPallet.boxes + parsed;
      if (nextBoxes === boxesPerPallet) {
        setPallets((prev) =>
          prev.map((p) => p.id === partialPallet.id ? { ...p, status: "done", boxes: boxesPerPallet, machine: loggedInMachine, createdAt: nowText() } : p)
        );
      } else {
        setPallets((prev) =>
          prev.map((p) => p.id === partialPallet.id ? { ...p, boxes: nextBoxes, machine: loggedInMachine, createdAt: nowText() } : p)
        );
      }
    } else {
      const newPallet = {
        id: makeId(),
        itemId: activeItem.id,
        palletNumber: nextPalletNumber,
        status: parsed === boxesPerPallet ? "done" : "partial",
        boxes: parsed,
        machine: loggedInMachine,
        createdAt: nowText(),
      };
      setPallets((prev) => [...prev, newPallet]);
    }

    setLoggedInShift("");
    setOperatorName("");
    setPartialInput("");
    setSuccessMessage("Műszak lezárva és mentve.");
  };

  const createItem = () => {
    if (!newItem.product.trim() || !newItem.lot.trim() || !newItem.po.trim()) {
      setErrorMessage("A termék, LOT és PO mező kötelező.");
      return;
    }
    resetMessages();
    const created = {
      id: makeId(),
      product: newItem.product.trim(),
      lot: newItem.lot.trim(),
      po: newItem.po.trim(),
      palletsTarget: Math.max(Number(newItem.palletsTarget) || 1, 1),
      machineLogs: [],
      closed: false,
    };
    setItems((prev) => [created, ...prev]);
    setActiveItemId(created.id);
    setSelectedCorrectionItemId(created.id);
    setNewItem({ product: "", lot: "", po: "", palletsTarget: 76 });
    setSuccessMessage("Új tétel létrehozva.");
  };

  const applyCorrection = () => {
    if (!correctionItem || !selectedCorrectionPallet) {
      setErrorMessage("Válassz tételt és raklapot a módosításhoz.");
      return;
    }

    if (correctionMode === "delete") {
      resetMessages();
      setPallets((prev) => {
        const filtered = prev.filter((p) => p.id !== selectedCorrectionPallet.id);
        return renumberItemPallets(correctionItem.id, filtered);
      });
      createAudit(`${correctionItem.product} - ${selectedCorrectionPallet.palletNumber}. raklap törölve. ${correctionNote || "Nincs megjegyzés."}`);
      setSelectedCorrectionPalletId("");
      setCorrectionBoxes("");
      setCorrectionNote("");
      setSuccessMessage("Raklap törölve. A sorszámok automatikusan újraszámolva.");
      return;
    }

    const parsedBoxes = parseWholeNumber(correctionBoxes);
    if (parsedBoxes === null || parsedBoxes < 0 || parsedBoxes >= boxesPerPallet) {
      setErrorMessage(`A félkész dobozszám 0 és ${boxesPerPallet - 1} között lehet.`);
      return;
    }

    resetMessages();
    setPallets((prev) =>
      prev.map((p) =>
        p.id === selectedCorrectionPallet.id
          ? { ...p, status: parsedBoxes === 0 ? "done" : "partial", boxes: parsedBoxes === 0 ? boxesPerPallet : parsedBoxes, machine: loggedInMachine, createdAt: nowText() }
          : p
      )
    );
    createAudit(
      `${correctionItem.product} - ${selectedCorrectionPallet.palletNumber}. raklap módosítva. Új állapot: ${
        parsedBoxes === 0 ? "kész" : `félkész (${parsedBoxes} doboz)`
      }. ${correctionNote || "Nincs megjegyzés."}`
    );
    setCorrectionNote("");
    setCorrectionBoxes("");
    setSuccessMessage("Raklap módosítva.");
  };

  const tabButton = (key, label, Icon) => {
    const active = activeTab === key;
    return (
      <button
        key={key}
        onClick={() => setActiveTab(key)}
        className={`rounded-xl py-3 text-base font-semibold ${active ? "bg-slate-900 text-white" : "text-slate-700"}`}
      >
        <span className="inline-flex items-center justify-center gap-2">
          <Icon className="h-4 w-4" /> {label}
        </span>
      </button>
    );
  };

  if (!loggedInShift) {
    return (
      <div className="min-h-screen bg-slate-100 p-3 md:p-4">
        <div className="mx-auto max-w-6xl space-y-3">
          {errorMessage && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700">Hiba: {errorMessage}</div>}
          {successMessage && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-semibold text-emerald-700">{successMessage}</div>}
          <Panel className="p-4 md:p-6">
            <div className="grid gap-4 md:grid-cols-[1.1fr_1fr]">
              <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
                <div className="text-3xl font-black tracking-tight text-slate-900">Profilter Technology</div>
                <div className="mt-1 text-sm text-slate-500">Raklap és dobozkövető rendszer</div>
                <div className="mt-5 space-y-3">
                  <div>
                    <FieldLabel>Melyik gépről lépsz be</FieldLabel>
                    <select value={loggedInMachine} onChange={(e) => setLoggedInMachine(e.target.value)} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4 text-base outline-none focus:border-slate-500">
                      {MACHINE_OPTIONS.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                    </select>
                    <div className="mt-1 text-xs text-slate-500">Ez csak naplózásra szolgál, nem géphez kötött tétel.</div>
                  </div>
                  <div>
                    <FieldLabel>Név megadása opcionális</FieldLabel>
                    <input value={operatorName} onChange={(e) => setOperatorName(e.target.value)} placeholder="pl. Zoli" className="mt-2 h-12 w-full rounded-2xl border border-slate-300 px-4 text-base outline-none focus:border-slate-500" />
                  </div>
                  <div>
                    <FieldLabel>Melyik tételen indulsz</FieldLabel>
                    <select value={activeItemId} onChange={(e) => setActiveItemId(e.target.value)} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4 text-base outline-none focus:border-slate-500">
                      {openItems.map((item) => <option key={item.id} value={item.id}>{item.product} | {item.lot} | PO {item.po}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kiválasztott tétel</div>
                  <div className="mt-2 text-xl font-black text-slate-900">{activeItem?.product || "Nincs kiválasztva"}</div>
                  <div className="mt-2 text-sm text-slate-600">LOT: {activeItem?.lot || "-"}</div>
                  <div className="text-sm text-slate-600">PO: {activeItem?.po || "-"}</div>
                  <div className="text-sm text-slate-600">Kész raklap: {completedPallets}</div>
                  <div className="text-sm font-semibold text-slate-700">Következő raklap: {nextPalletNumber}</div>
                </div>
              </div>
              <div className="rounded-3xl bg-slate-900 p-5 text-white">
                <div className="mb-4 flex items-center gap-2 text-2xl font-black"><LogIn className="h-7 w-7" /> Műszak belépés</div>
                <div className="mb-4 rounded-2xl bg-white/10 p-4 text-base font-semibold">Belépési log gép: {loggedInMachine}</div>
                <div className="grid gap-3">
                  {SHIFT_OPTIONS.map((shift) => {
                    const Icon = shift.icon;
                    return <button key={shift.id} onClick={() => loginShift(shift.label)} className="flex h-20 items-center justify-start gap-4 rounded-3xl bg-white/10 px-5 text-2xl font-black transition hover:bg-white/20"><Icon className="h-8 w-8" />{shift.label}</button>;
                  })}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-2 md:p-3">
      <div className="mx-auto max-w-7xl space-y-3">
        {errorMessage && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700">Hiba: {errorMessage}</div>}
        {successMessage && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-semibold text-emerald-700">{successMessage}</div>}

        <div className="grid grid-cols-3 rounded-2xl bg-white p-2 shadow-sm">
          {tabButton("packing", "Csomagoló oldal", Boxes)}
          {tabButton("reports", "Riportok", ClipboardList)}
          {tabButton("settings", "Beállító oldal", Settings)}
        </div>

        {activeTab === "packing" && (
          <div className="grid gap-3 xl:grid-cols-[1fr_1.1fr_0.95fr]">
            <Panel className="p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bejelentkezve</div>
                    <div className="text-xl font-black text-slate-900">{loggedInShift}</div>
                  </div>
                  <span className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">{operatorName || "Név nélkül"}</span>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Belépési log gép</div>
                  <div className="text-lg font-black text-slate-900">{loggedInMachine}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-500">Mit gyártunk</div><div className="text-lg font-black text-slate-900">{activeItem?.product || "-"}</div></div>
                  <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-500">Következő raklap</div><div className="text-lg font-black text-slate-900">{nextPalletNumber}</div></div>
                  <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-500">LOT</div><div className="text-lg font-black text-slate-900">{activeItem?.lot || "-"}</div></div>
                  <div className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-500">PO</div><div className="text-lg font-black text-slate-900">{activeItem?.po || "-"}</div></div>
                </div>
              </div>
            </Panel>

            <Panel className="p-4 text-center">
              <div className="space-y-3">
                <div className="rounded-3xl bg-slate-900 p-6 text-white">
                  <div className="text-sm font-semibold uppercase tracking-wide text-slate-300">Aktuális raklap</div>
                  <div className="mt-2 text-7xl font-black leading-none">{nextPalletNumber}</div>
                  <div className="mt-3 text-xl font-semibold">{palletsProgressText} kész raklap</div>
                </div>

                {partialPallet ? (
                  <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
                    <div className="flex items-center justify-center gap-2 text-amber-800"><AlertTriangle className="h-6 w-6" /><span className="text-2xl font-black">Félkész raklap</span></div>
                    <div className="mt-3 text-lg text-slate-700">Jelenleg a {partialPallet.palletNumber}. raklapon:</div>
                    <div className="mt-1 text-4xl font-black text-slate-900">{partialBoxes} doboz</div>
                    <div className="mt-2 text-lg text-slate-700">Neked még kell: <span className="font-black">{remainingBoxes} doboz</span></div>
                    <div className="mt-4">
                      <FieldLabel>Most hány dobozt csináltál?</FieldLabel>
                      <input value={partialInput} onChange={(e) => { setPartialInput(e.target.value); setErrorMessage(""); }} placeholder="0" className="mt-2 h-20 w-full rounded-3xl border border-slate-300 bg-white px-4 text-center text-4xl font-black outline-none focus:border-slate-500" />
                    </div>
                    <button onClick={finishPartialPallet} className="mt-4 flex h-24 w-full items-center justify-center gap-2 rounded-3xl bg-slate-900 text-3xl font-black text-white"><CheckCircle2 className="h-7 w-7" /> {partialPallet.palletNumber}. raklap kész</button>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
                    <div className="text-2xl font-black text-emerald-800">Teljes raklapos mód</div>
                    <div className="mt-2 text-lg text-slate-700">Itt csak akkor kell nyomni, ha egy teljes raklap elkészült.</div>
                    <button onClick={closeCurrentPallet} className="mt-5 flex h-28 w-full items-center justify-center gap-3 rounded-3xl bg-slate-900 text-4xl font-black text-white"><PackageCheck className="h-8 w-8" /> {nextPalletNumber}. raklap kész</button>
                  </div>
                )}
              </div>
            </Panel>

            <Panel className="p-4">
              <div className="space-y-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-slate-600">Műszak lezárás</div>
                  <div className="mt-2 text-sm text-slate-500">Ha nem egész raklapnál álltok meg, ide írd be, hogy ebben a műszakban hány dobozt csináltatok.</div>
                  <div className="mt-3">
                    <FieldLabel>Doboz ebben a műszakban</FieldLabel>
                    <input value={partialInput} onChange={(e) => { setPartialInput(e.target.value); setErrorMessage(""); }} placeholder="0" className="mt-2 h-20 w-full rounded-3xl border border-slate-300 bg-white px-4 text-center text-4xl font-black outline-none focus:border-slate-500" />
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-sm text-slate-500">Mai dátum</div><div className="mt-1 text-lg font-black text-slate-900">{todayText()}</div></div>
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-sm text-slate-500">Állapot</div><div className="mt-1 text-2xl font-black text-slate-900">{palletsProgressText} raklap</div><div className="text-base text-slate-600">Következő: {nextPalletNumber}. raklap</div></div>
                <button onClick={endShift} className="mt-2 h-20 w-full rounded-3xl bg-slate-900 text-3xl font-black text-white">Műszak vége</button>
              </div>
            </Panel>
          </div>
        )}

        {activeTab === "reports" && (
          <Panel className="p-4">
            <div className="space-y-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="text-2xl font-black text-slate-900">Raklap riportok</div>
                <select value={reportMachineFilter} onChange={(e) => setReportMachineFilter(e.target.value)} className="h-12 rounded-2xl border border-slate-300 bg-white px-4">
                  <option value="all">Minden gép</option>
                  {MACHINE_OPTIONS.map((machine) => <option key={machine} value={machine}>{machine}</option>)}
                </select>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {visibleReports.sort((a, b) => a.itemId.localeCompare(b.itemId) || a.palletNumber - b.palletNumber).map((pallet) => {
                  const item = items.find((i) => i.id === pallet.itemId);
                  return (
                    <div key={pallet.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="text-sm font-semibold text-slate-500">{pallet.createdAt}</div>
                      <div className="mt-2 text-lg font-black text-slate-900">{item?.product}</div>
                      <div className="text-sm text-slate-600">Raklap: {pallet.palletNumber}</div>
                      <div className="text-sm text-slate-600">Állapot: {pallet.status === "done" ? "Kész" : "Félkész"}</div>
                      <div className="text-sm text-slate-600">Doboz: {pallet.boxes}</div>
                      <div className="text-sm text-slate-600">Gép log: {pallet.machine}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Panel>
        )}

        {activeTab === "settings" && (
          <div className="grid gap-3 xl:grid-cols-[0.95fr_1.05fr_1fr]">
            <Panel className="p-6">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xl font-black text-slate-900"><Factory className="h-5 w-5" /> Új tétel létrehozása</div>
                <div><FieldLabel>Mit gyártunk</FieldLabel><input value={newItem.product} onChange={(e) => setNewItem({ ...newItem, product: e.target.value })} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 px-4" /></div>
                <div><FieldLabel>LOT szám</FieldLabel><input value={newItem.lot} onChange={(e) => setNewItem({ ...newItem, lot: e.target.value })} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 px-4" /></div>
                <div><FieldLabel>PO szám</FieldLabel><input value={newItem.po} onChange={(e) => setNewItem({ ...newItem, po: e.target.value })} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 px-4" /></div>
                <div><FieldLabel>Raklap / rendelés</FieldLabel><input type="number" value={newItem.palletsTarget} onChange={(e) => setNewItem({ ...newItem, palletsTarget: Number(e.target.value) || 0 })} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 px-4" /></div>
                <div><FieldLabel>Doboz / raklap</FieldLabel><input type="number" value={boxesPerPallet} onChange={(e) => setBoxesPerPallet(Math.max(Number(e.target.value) || 1, 1))} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 px-4" /></div>
                <button onClick={createItem} className="h-14 w-full rounded-2xl bg-slate-900 text-lg font-bold text-white">Tétel mentése</button>
              </div>
            </Panel>

            <Panel className="p-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xl font-black text-slate-900"><Pencil className="h-5 w-5" /> Raklap korrekció</div>
                <div>
                  <FieldLabel>Melyik futó tételt akarod módosítani</FieldLabel>
                  <select value={selectedCorrectionItemId} onChange={(e) => { setSelectedCorrectionItemId(e.target.value); setSelectedCorrectionPalletId(""); setCorrectionBoxes(""); resetMessages(); }} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4">
                    {openItems.map((item) => <option key={item.id} value={item.id}>{item.product} | {item.lot} | PO {item.po}</option>)}
                  </select>
                </div>
                <div>
                  <FieldLabel>Melyik raklapot akarod módosítani</FieldLabel>
                  <select value={selectedCorrectionPalletId} onChange={(e) => { setSelectedCorrectionPalletId(e.target.value); const found = correctionPallets.find((p) => p.id === e.target.value); setCorrectionBoxes(found && found.status === "partial" ? String(found.boxes) : ""); resetMessages(); }} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4">
                    <option value="">Válassz raklapot</option>
                    {correctionPallets.map((pallet) => <option key={pallet.id} value={pallet.id}>{pallet.palletNumber}. raklap | {pallet.status === "done" ? "Kész" : `Félkész (${pallet.boxes} doboz)`}</option>)}
                  </select>
                </div>
                <div>
                  <FieldLabel>Mit akarsz csinálni</FieldLabel>
                  <select value={correctionMode} onChange={(e) => setCorrectionMode(e.target.value)} className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4">
                    <option value="delete">Raklap törlése - nem készült el</option>
                    <option value="partial">Raklap módosítása félkészre</option>
                  </select>
                </div>
                {correctionMode === "partial" && (
                  <div>
                    <FieldLabel>Hány doboz van rajta valójában</FieldLabel>
                    <input value={correctionBoxes} onChange={(e) => setCorrectionBoxes(e.target.value)} placeholder="pl. 8" className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4" />
                  </div>
                )}
                <div>
                  <FieldLabel>Megjegyzés</FieldLabel>
                  <input value={correctionNote} onChange={(e) => setCorrectionNote(e.target.value)} placeholder="miért történt a javítás" className="mt-2 h-12 w-full rounded-2xl border border-slate-300 bg-white px-4" />
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  {selectedCorrectionPallet ? `Kiválasztott raklap: ${selectedCorrectionPallet.palletNumber}. | állapot: ${selectedCorrectionPallet.status === "done" ? "kész" : `félkész (${selectedCorrectionPallet.boxes} doboz)`}` : "Válassz raklapot a módosításhoz."}
                </div>
                <button onClick={applyCorrection} className="h-12 w-full rounded-2xl bg-slate-900 text-base font-bold text-white">Módosítás mentése</button>
                <div className="text-xs text-slate-500">Ha törlöd például a 29. raklapot, a rendszer automatikusan újraszámolja a raklapszámokat, így a csomagoló oldalon a következő raklap is visszaugrik helyesen.</div>
              </div>
            </Panel>

            <Panel className="p-6">
              <div className="space-y-3">
                <div className="text-xl font-black text-slate-900">Eseménynapló</div>
                <div className="space-y-2 max-h-[520px] overflow-auto pr-1">
                  {auditLog.length === 0 ? <div className="rounded-2xl bg-slate-50 p-4 text-slate-500">Még nincs korrekciós esemény.</div> : auditLog.map((log) => <div key={log.id} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xs text-slate-500">{log.createdAt}</div><div className="mt-1 text-sm font-semibold text-slate-800">{log.text}</div></div>)}
                </div>
              </div>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
