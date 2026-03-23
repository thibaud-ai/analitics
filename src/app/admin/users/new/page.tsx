import { redirect } from "next/navigation";

/** Ancienne URL : tout est sur /admin/users */
export default function AdminUsersNewRedirectPage() {
  redirect("/admin/users");
}
