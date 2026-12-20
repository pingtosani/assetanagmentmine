export const PASSWORD_RULES = [
  {
    id: "length",
    label: "At least 8 characters",
    test: (password: string) => password.length >= 8,
  },
  {
    id: "uppercase",
    label: "At least 1 uppercase letter (A–Z)",
    test: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    label: "At least 1 lowercase letter (a–z)",
    test: (password: string) => /[a-z]/.test(password),
  },
  {
    id: "number",
    label: "At least 1 number (0–9)",
    test: (password: string) => /[0-9]/.test(password),
  },
  {
    id: "special",
    label: "At least 1 special character (for example !@#$%^&*)",
    test: (password: string) => /[^A-Za-z0-9\s]/.test(password),
  },
] as const;

export function passwordRuleStatus(password: string) {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(password),
  }));
}

export function passwordMeetsRules(password: string) {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}
