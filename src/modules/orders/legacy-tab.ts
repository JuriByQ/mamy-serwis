const TABS: Record<string, string> = {
  diagnostyka: "?filtr=diagnozy",
  dziennik: "?filtr=prace",
  historia: "",
  urzadzenie: "#urzadzenie",
  dokumenty: "#dokumenty",
};

/** Dalszy ciąg adresu dla dawnej zakładki zlecenia (`?zakladka=`). */
export const legacyTab = (tab: unknown): string | undefined =>
  typeof tab === "string" && Object.hasOwn(TABS, tab) ? TABS[tab] : undefined;
