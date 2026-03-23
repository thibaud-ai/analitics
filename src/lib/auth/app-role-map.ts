import type { AppRole as PrismaAppRole } from "@prisma/client";
import type { AppRole } from "./app-role";

export function prismaRoleToApp(pr: PrismaAppRole): AppRole {
  switch (pr) {
    case "SUPER_ADMIN":
      return "super_admin";
    case "CHARGE_AFFAIRES":
      return "charge_affaires";
    case "COMPTABLE":
      return "comptable";
    default:
      return "charge_affaires";
  }
}

export function appToPrismaRole(r: AppRole): PrismaAppRole {
  switch (r) {
    case "super_admin":
      return "SUPER_ADMIN";
    case "charge_affaires":
      return "CHARGE_AFFAIRES";
    case "comptable":
      return "COMPTABLE";
  }
}
