export interface PasswordRuleStatus {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  allValid: boolean;
}

export function evaluatePasswordRules(password: string): PasswordRuleStatus {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);
  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    allValid: minLength && hasUpper && hasLower && hasNumber && hasSpecial,
  };
}

export function isValidDisplayName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) return false;
  // Deve conter pelo menos 2 letras reais (evita nomes só com números/símbolos)
  const letters = trimmed.match(/\p{L}/gu);
  return (letters?.length ?? 0) >= 2;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
