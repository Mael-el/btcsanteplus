/** These professions do not inherit physician or hospital permissions. */
export const limitedProfessionalRoles = ["nurse", "pharmacist", "midwife"] as const;
export function isLimitedProfessional(role: string): boolean {
  return (limitedProfessionalRoles as readonly string[]).includes(role);
}
export const professionalRoleLabels: Record<string, string> = {
  doctor: "Médecin", hospital: "Établissement de santé", nurse: "Infirmier / infirmière", pharmacist: "Pharmacien / pharmacienne", midwife: "Sage-femme", secretary: "Secrétariat médical",
};
