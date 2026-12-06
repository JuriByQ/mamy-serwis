import { beforeAll, describe, expect, it } from "vitest";
import { signedIn, users } from "./helpers";

const PROFILE = "Pracownik testowy (role)";

type Client = Awaited<ReturnType<typeof signedIn>>;
let admin: Client;
let employee: Client;
let profileId: string;

beforeAll(async () => {
  admin = await signedIn(users.admin);
  const existing = await admin.from("employees").select("id").eq("name", PROFILE).maybeSingle();
  if (existing.error) throw existing.error;
  profileId = existing.data?.id;
  if (!profileId) {
    const created = await admin.from("employees").insert({ name: PROFILE }).select("id").single();
    if (created.error) throw created.error;
    profileId = created.data.id;
  }
  const linked = await admin.rpc("link_employee_account", {
    p_employee_id: profileId,
    p_email: users.employee.email,
  });
  if (linked.error) throw linked.error;
  employee = await signedIn(users.employee);
});

describe("role pracownika w Data API", () => {
  it("pracownik czyta kartoteki i zlecenia", async () => {
    for (const table of ["customers", "employees", "service_catalog", "service_orders"]) {
      const { error } = await employee.from(table).select("id").limit(1);
      expect(error, table).toBeNull();
    }
  });

  it("pracownik nie czyta pełnego audytu ani historii danych klienta", async () => {
    for (const table of ["audit_logs", "customer_history"]) {
      const { data, error } = await employee.from(table).select("*").limit(5);
      expect(error, table).toBeNull();
      expect(data, table).toEqual([]);
    }
  });

  it("pracownik nie zapisuje pracowników ani katalogu usług", async () => {
    const insertEmployee = await employee.from("employees").insert({ name: "Obcy pracownik" });
    expect(insertEmployee.error?.code).toBe("42501");
    const insertService = await employee.from("service_catalog").insert({ code: "x", name: "x" });
    expect(insertService.error?.code).toBe("42501");
    const rename = await employee
      .from("employees")
      .update({ is_active: false })
      .eq("id", profileId)
      .select("id");
    expect(rename.data).toEqual([]);
  });

  it("pracownik nie wiąże kont", async () => {
    const { error } = await employee.rpc("link_employee_account", {
      p_employee_id: profileId,
      p_email: users.employeeNoProfile.email,
    });
    expect(error?.code).toBe("42501");
  });

  it("zapis jako cudzy profil jest odrzucony, jako własny przechodzi do reguł zlecenia", async () => {
    const someoneElse = await admin
      .from("employees")
      .select("id")
      .neq("id", profileId)
      .eq("is_active", true)
      .limit(1)
      .single();
    expect(someoneElse.error).toBeNull();
    const foreign = await employee.rpc("record_work_log", {
      p_order_id: "00000000-0000-0000-0000-000000000000",
      p_payload: { employee_id: someoneElse.data!.id, activity: "repair", description: "x" },
    });
    expect(foreign.error?.code).toBe("42501");
    const own = await employee.rpc("record_work_log", {
      p_order_id: "00000000-0000-0000-0000-000000000000",
      p_payload: { employee_id: profileId, activity: "repair", description: "x" },
    });
    // Własny profil przechodzi kontrolę wykonawcy; dalej zatrzymuje go brak zlecenia (SD002).
    expect(own.error?.code).toBe("SD002");
  });

  it("konto bez roli nie widzi danych i nie wykonuje funkcji", async () => {
    const outsider = await signedIn(users.noRole);
    const { data } = await outsider.from("customers").select("id").limit(1);
    expect(data).toEqual([]);
    const { error } = await outsider.rpc("assign_technician", {
      p_order_id: "00000000-0000-0000-0000-000000000000",
      p_employee_id: null,
    });
    expect(error?.code).toBe("42501");
  });
});
