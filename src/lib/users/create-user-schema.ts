import { z } from "zod";

export const createUserSchema = z.object({
  email: z.string().trim().email("Email invalide."),
  firstName: z.string().trim().min(1, "Le prénom est requis.").max(120),
  lastName: z.string().trim().min(1, "Le nom est requis.").max(120),
  imageUrl: z.string().trim().optional(),
  appRole: z.enum(["super_admin", "charge_affaires", "comptable"]),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
