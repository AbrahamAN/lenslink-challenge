/** Shows only the last 4 digits (ASSUMPTIONS C2). */
export const maskPhone = (phone: string) => `•••• ${phone.replace(/\D/g, "").slice(-4)}`;
