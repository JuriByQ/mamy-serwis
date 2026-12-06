"use client";

import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import { TemplatePicker } from "@/modules/templates/template-picker";
import { ACTIVITIES, type Activity } from "@/modules/work-logs/activities";
import { addNotePoint, withdrawNotePoint } from "./actions";
import { activePoints, NOTE_MAX, type NotePoint } from "./points";

const WIDE = "(min-width: 768px)";
const watchWidth = (notify: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

const NETWORK_ERROR = "Nie udało się zapisać. Spróbuj ponownie.";

/**
 * Notatka do czynności wybranej w stoperze (U4). Enter dodaje punkt. Klucz żądania należy do treści:
 * po błędzie ta sama treść wysyła ten sam klucz, więc ponowienie nie dubluje punktu.
 */
export function NoteBox({
  orderId,
  activity,
  points,
}: {
  orderId: string;
  activity: Activity;
  points: NotePoint[];
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState<{ key: string; body: string }[]>([]);
  const [confirming, setConfirming] = useState("");
  // Na wąskim ekranie notatka jest zwinięta do jednego wiersza, dopóki jej nie otworzysz.
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? wide;
  const input = useRef<HTMLInputElement>(null);
  const keys = useRef(new Map<string, string>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const name = ACTIVITIES[activity];
  const list = activePoints(points, activity);

  function keyFor(body: string): string {
    let key = keys.current.get(`${activity}\n${body}`);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(`${activity}\n${body}`, key);
    }
    return key;
  }

  function add() {
    const body = text.trim();
    if (!body) return;
    const step = activity;
    const key = keyFor(body);
    setText("");
    setError("");
    setWaiting((current) => [...current, { key, body }]);
    // Wysyłki idą kolejno, żeby punkty zachowały kolejność wpisywania.
    queue.current = queue.current.then(async () => {
      let message = "";
      try {
        const result = await addNotePoint(orderId, step, body, key);
        message = result.error ?? "";
      } catch {
        message = NETWORK_ERROR;
      }
      if (!message) keys.current.delete(`${step}\n${body}`);
      setWaiting((current) => current.filter((item) => item.key !== key));
      if (message) {
        setError(message);
        // Tekst wraca do pola, o ile nic w nim jeszcze nie ma.
        setText((current) => current || body);
      }
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (event.nativeEvent.isComposing) return;
    add();
  }

  async function withdraw(id: string) {
    setConfirming("");
    setError("");
    try {
      const result = await withdrawNotePoint(orderId, id);
      if (result.error) setError(result.error);
    } catch {
      setError(NETWORK_ERROR);
    }
  }

  return (
    <details
      open={open}
      onToggle={(event) => setManual(event.currentTarget.open)}
      className="border-t pt-3"
    >
      <summary className="cursor-pointer text-sm font-medium md:cursor-default">
        Notatka: {name} ({list.length})
      </summary>
      <div className="mt-2 space-y-2">
        <ul className="space-y-1 text-sm" aria-label={`Punkty notatki: ${name}`}>
          {list.map((point) => (
            <li key={point.id} className="flex items-start gap-2">
              <span className="flex-1 break-words">• {point.body}</span>
              {confirming === point.id ? (
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="destructive"
                    className="min-h-11"
                    onClick={() => withdraw(point.id)}
                  >
                    Tak, wycofaj
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => setConfirming("")}
                  >
                    Nie
                  </Button>
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={`Wycofaj punkt: ${point.body}`}
                  className="text-muted-foreground min-h-11 min-w-11"
                  onClick={() => setConfirming(point.id)}
                >
                  ✕
                </button>
              )}
            </li>
          ))}
          {waiting.map((item) => (
            <li key={item.key} className="text-muted-foreground flex gap-2 break-words">
              • {item.body} <span>(zapisywanie…)</span>
            </li>
          ))}
        </ul>
        <label className="block text-sm font-medium">
          Dodaj punkt do notatki
          <input
            ref={input}
            className={field}
            value={text}
            maxLength={NOTE_MAX}
            placeholder="Napisz i naciśnij Enter"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </label>
        <TemplatePicker
          target={input}
          categories={["service_actions", "internal_notes", "recommendations"]}
        />
        <p className="text-muted-foreground text-sm">
          Nie wpisuj haseł, PIN-ów ani kodów. Wewnętrzna. Na wydruk trafia tylko to, co zaznaczysz.
        </p>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
