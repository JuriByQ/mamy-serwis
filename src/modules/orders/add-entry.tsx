"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { menuItem, menuPopup } from "./menu-styles";

const KINDS = [
  ["praca", "Praca"],
  ["diagnoza", "Diagnoza"],
] as const;

export function AddEntry({ orderId, label = "+ Dodaj wpis" }: { orderId: string; label?: string }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
        {label}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="start" className="z-50">
          <Menu.Popup className={menuPopup}>
            {KINDS.map(([form, text]) => (
              <Menu.LinkItem
                key={form}
                closeOnClick
                className={menuItem}
                render={<Link href={`/zlecenia/${orderId}?formularz=${form}#formularz`} />}
              >
                {text}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
