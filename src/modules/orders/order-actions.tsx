"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AddEntry } from "./add-entry";
import { DeleteDialog } from "./delete-dialog";
import { menuItem, menuPopup } from "./menu-styles";
import { orderActions, type OrderAction, type Report } from "./stage";
import { CLOSED, type OrderStatus } from "./status";
import { StatusDialog } from "./status-dialog";

type Move = { to: OrderStatus; label: string; expected: OrderStatus };

/** Jeden główny przycisk i reszta działań pod „•••”. Na telefonie to pasek na dole ekranu. */
export function OrderActions({
  orderId,
  status,
  report,
  released,
  releaseDocumentId,
  isAdmin = false,
}: {
  orderId: string;
  status: OrderStatus;
  report: Report;
  released: boolean;
  releaseDocumentId?: string;
  /** D38: usuwa tylko admin. */
  isAdmin?: boolean;
}) {
  const { primary, menu } = orderActions({ status, report, released });
  const [move, setMove] = useState<Move | null>(null);
  const [deleting, setDeleting] = useState(false);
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
    <div
      data-testid="order-actions"
      className="max-md:bg-card flex flex-wrap items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:border-t max-md:px-3 max-md:pt-2 max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))] print:hidden"
    >
      {primary.kind === "status" ? (
        <Button
          ref={button}
          className="min-h-11 max-md:w-full"
          onClick={() => open(primary, button.current)}
        >
          {primary.label}
        </Button>
      ) : (
        <Link
          href={href(primary)}
          className={buttonVariants({ className: "min-h-11 max-md:w-full" })}
        >
          {primary.label}
        </Link>
      )}
      {!CLOSED.includes(status) && (
        <div className="flex gap-2 max-md:flex-1 max-md:*:flex-1">
          <AddEntry orderId={orderId} />
          <a
            href="#stoper"
            className={buttonVariants({ variant: "outline", className: "min-h-11 md:hidden" })}
          >
            Stoper
          </a>
        </div>
      )}
      {(menu.length > 0 || isAdmin) && (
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
                {isAdmin && (
                  <Menu.Item
                    className={menuItem}
                    onClick={() => {
                      opener.current = more.current;
                      setDeleting(true);
                    }}
                  >
                    Usuń zlecenie
                  </Menu.Item>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
      {deleting && (
        <DeleteDialog
          orderId={orderId}
          onClose={() => {
            setDeleting(false);
            requestAnimationFrame(() => opener.current?.focus());
          }}
          returnFocus={opener}
        />
      )}
      {move && <StatusDialog orderId={orderId} {...move} onClose={close} returnFocus={opener} />}
    </div>
  );
}
