import { z } from "zod";
import { deviceSchema } from "@/modules/devices/schema";
import { partSchema } from "./parts";

export const PC_BUILD = "pc_build";

const serviceSchema = z.object({
  code: z.string().min(1),
  description: z
    .string()
    .trim()
    .min(1, "Opisz każdą wybraną usługę.")
    .max(1000, "Maksymalnie 1000 znaków."),
});

export const intakeSchema = z
  .object({
    device: deviceSchema,
    services: z.array(serviceSchema).min(1, "Wybierz co najmniej jedną usługę."),
    parts: z.array(partSchema).max(100, "Maksymalnie 100 części."),
  })
  .superRefine(({ device, services, parts }, context) => {
    const codes = services.map((service) => service.code);
    const fail = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    if (new Set(codes).size !== codes.length) fail("services", "Usługa wybrana dwa razy.");
    const building = codes.includes(PC_BUILD);
    if (building && device.type !== "desktop") {
      fail("services", "Składanie komputera dotyczy tylko komputera stacjonarnego.");
    }
    if (!building && parts.length > 0) {
      fail("parts", "Lista części należy do usługi „Składanie komputera”.");
    }
  });
