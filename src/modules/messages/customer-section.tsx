"use client";

import { cn } from "cn";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { field } from "@/lib/field";
import type { OrderStatus } from "@/modules/orders/status";
import { TemplatePicker } from "@/modules/templates/template-picker";
import type { FormResult } from "@/modules/work-logs/actions";
import { addCustomerMessage, publishCustomerMessage, withdrawCustomerMessage } from "./actions";
import {
  liveMessages,
  MESSAGE_MAX,
  messageState,
  publishedMessages,
  STATUS_TEXTS,
  type CustomerMessage,
} from "./messages";

const NETWORK_ERROR = "Nie udało się zapisać. Spróbuj ponownie.";

/**
 * Sekcja „Dla klienta”: szkice, publikacja, poprawki i wycofanie komunikatów oraz podgląd tego, co
 * klient może dostać na wydruku. Klucz żądania należy do treści, więc ponowienie nie dubluje zapisu.
 */
export function CustomerSection({
  orderId,
  status,
  messages,
  closed,
}: {
  orderId: string;
  status: OrderStatus;
  messages: CustomerMessage[];
  closed: boolean;
}) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [confirming, setConfirming] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const newText = useRef<HTMLTextAreaElement>(null);
  const editText = useRef<HTMLTextAreaElement>(null);
  const keys = useRef(new Map<string, string>());
  const live = liveMessages(messages);
  const published = publishedMessages(messages);

  function keyFor(body: string, corrects: string | null): string {
    const id = `${corrects ?? ""}\n${body}`;
    let key = keys.current.get(id);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(id, key);
    }
    return key;
  }

  function run(action: () => Promise<FormResult>, done?: () => void) {
    setError("");
    start(async () => {
      let message = "";
      try {
        message = (await action()).error ?? "";
      } catch {
        message = NETWORK_ERROR;
      }
      if (message) setError(message);
      else done?.();
    });
  }

  function save(body: string, corrects: string | null, done: () => void) {
    const trimmed = body.trim();
    if (!trimmed) {
      setError("Wpisz treść komunikatu.");
      return;
    }
    const key = keyFor(trimmed, corrects);
    run(
      () => addCustomerMessage(orderId, trimmed, corrects, key),
      () => {
        keys.current.delete(`${corrects ?? ""}\n${trimmed}`);
        done();
      },
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">
        Klient dostaje tylko opublikowane komunikaty wybrane na wydruku wydania lub zwrotu. Nie
        wpisuj tu wewnętrznych uwag.
      </p>
      <p>
        <span className="text-muted-foreground">Komunikat statusu: </span>
        {STATUS_TEXTS[status]}
      </p>
      {!closed && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => save(STATUS_TEXTS[status], null, () => undefined)}
        >
          Użyj jako komunikatu
        </Button>
      )}

      {live.length === 0 ? (
        <p className="text-muted-foreground">Brak komunikatów dla klienta.</p>
      ) : (
        <ul className="space-y-2" aria-label="Komunikaty dla klienta">
          {live.map((message) => {
            const state = messageState(message);
            const label =
              state === "published"
                ? "Opublikowany"
                : message.corrects_id
                  ? "Poprawka (szkic)"
                  : "Szkic";
            return (
              <li key={message.id} className="space-y-1 rounded-md border p-2">
                <p className="text-muted-foreground text-[12.5px]">{label}</p>
                {editing?.id === message.id ? (
                  <div className="space-y-2">
                    <textarea
                      ref={editText}
                      className={cn(field, "py-2")}
                      aria-label="Treść poprawki"
                      rows={3}
                      maxLength={MESSAGE_MAX}
                      value={editing.text}
                      onChange={(event) => setEditing({ id: message.id, text: event.target.value })}
                    />
                    <TemplatePicker target={editText} publicOnly />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        className="min-h-11"
                        disabled={pending}
                        onClick={() => save(editing.text, message.id, () => setEditing(null))}
                      >
                        Zapisz poprawkę
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setEditing(null)}
                      >
                        Anuluj
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="break-words whitespace-pre-wrap">{message.body}</p>
                )}
                {!closed && editing?.id !== message.id && (
                  <div className="flex flex-wrap gap-2">
                    {state === "draft" && (
                      <Button
                        type="button"
                        className="min-h-11"
                        disabled={pending}
                        onClick={() => run(() => publishCustomerMessage(orderId, message.id))}
                      >
                        Publikuj
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      disabled={pending}
                      onClick={() => setEditing({ id: message.id, text: message.body })}
                    >
                      Popraw
                    </Button>
                    {confirming === message.id ? (
                      <>
                        <Button
                          type="button"
                          variant="destructive"
                          className="min-h-11"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => withdrawCustomerMessage(orderId, message.id),
                              () => setConfirming(""),
                            )
                          }
                        >
                          Tak, {state === "draft" ? "odrzuć" : "wycofaj"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11"
                          onClick={() => setConfirming("")}
                        >
                          Nie
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11"
                        onClick={() => setConfirming(message.id)}
                      >
                        {state === "draft" ? "Odrzuć" : "Wycofaj"}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!closed && (
        <div className="space-y-2">
          <label className="block font-medium">
            Nowy komunikat dla klienta
            <textarea
              ref={newText}
              className={cn(field, "py-2")}
              rows={3}
              maxLength={MESSAGE_MAX}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <TemplatePicker target={newText} publicOnly />
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => save(text, null, () => setText(""))}
          >
            Zapisz szkic
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}

      <div role="group" aria-label="Podgląd dla klienta" className="rounded-md border p-2">
        <p className="font-medium">Podgląd dla klienta</p>
        {published.length === 0 ? (
          <p className="text-muted-foreground">Brak opublikowanych komunikatów.</p>
        ) : (
          published.map((message) => (
            <p key={message.id} className="break-words whitespace-pre-wrap">
              • {message.body}
            </p>
          ))
        )}
      </div>
    </div>
  );
}
