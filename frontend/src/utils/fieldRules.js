// Limpian lo que se escribe
export const onlyGrade = (v) => v.replace(/\D/g, '').slice(0, 2);
export const onlySection = (v) => v.replace(/[^a-zñ]/gi, '').slice(0, 1).toUpperCase();
export const onlyName = (v) => v.replace(/[^\p{L}\s'-]/gu, '');
export const onlyNationalId = (v) => {
  let letters = 0;
  return v.toUpperCase()
    .replace(/[^0-9AEINPV-]/g, '')
    .replace(/[A-Z]/g, (letter) => (++letters <= 2 ? letter : ''));
};

// Validan al guardar
export const GRADE = /^[1-9]\d?$/;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const NATIONAL_ID = /^(\d{1,2}|PE|E|N|\d{1,2}(AV|PI))-\d{1,4}-\d{1,6}$/;

export function randomPassword(length = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const numbers = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(numbers, (n) => chars[n % chars.length]).join('');
}