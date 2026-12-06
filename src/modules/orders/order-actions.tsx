"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { menuItem, menuPopup } from "./menu-styles";
import { orderActions, type OrderAction, type Report } from "./stage";
import type { OrderStatus } from "./status";
import { StatusDialog } from "./status-dialog";

type Move = { to: OrderStatus; label: string; expected: OrderStatus };

/** Jeden główny przycisk i reszta działań pod „•••”. */
export function OrderActions({
  orderId,
  status,
  report,
  released,
  releaseDocumentId,
}: {
  orderId: string;
  status: OrderStatus;
  report: Report;
  released: boolean;
  releaseDocumentId?: string;
}) {
  const { primary, menu } = orderActions({ status, report, released });
  const [move, setMove] = useState<Move | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const open = (action: { to: OrderStatus; label: string }, from: HTMLElement | null) => {
    opener.current = from;
    // Okno pamięta status, który widział użytkownik.
    setMove({ to: action.to, label: action.label, expected: status });
  };
  const close = () => {
    setMove(null);
    requestAnimationFrame(() => opener.current?.focus());
  };
  const href = (action: Exclude<OrderAction, { kind: "status" }>) => {
    if (action.kind === "form") return `/zlecenia/${orderId}?formularz=${action.form}#formularz`;
    return releaseDocumentId ? `/dokumenty/${releaseDocumentId}` : `/zlecenia/${orderId}#dokumenty`;
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {primary.kind === "status" ? (
        <Button ref={button} className="min-h-11" onClick={() => open(primary, button.current)}>
          {primary.label}
        </Button>
      ) : (
        <Link href={href(primary)} className={buttonVariants({ className: "min-h-11" })}>
          {primary.label}
        </Link>
      )}
      {menu.length > 0 && (
        <Menu.Root>
          <Menu.Trigger
            ref={more}
            aria-label="Więcej działań"
            className={buttonVariants({ variant: "outline", className: "min-h-11 min-w-11" })}
          >
            •••
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6} align="start" className="z-50">
              <Menu.Popup className={menuPopup}>
                {menu.map((action) =>
                  action.kind === "status" ? (
                    <Menu.Item
                      key={action.label}
                      className={menuItem}
                      onClick={() => open(action, more.current)}
                    >
                      {action.label}
                    </Menu.Item>
                  ) : (
                    <Menu.LinkItem
                      key={action.label}
                      closeOnClick
                      className={menuItem}
                      render={<Link href={href(action)} />}
                    >
                      {action.label}
                    </Menu.LinkItem>
                  ),
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
      {move && <StatusDialog orderId={orderId} {...move} onClose={close} returnFocus={opener} />}
    </div>
  );
}
