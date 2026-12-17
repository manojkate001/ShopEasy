export function apiErrorMessage(err: any): string {
  if (err?.status === 0) return 'Cannot reach the server. Please try again.';
  return err?.error?.message ?? 'Something went wrong. Please try again.';
}

export function apiFieldErrors(err: any): string[] {
  const fe = err?.error?.fieldErrors;
  return fe ? Object.values(fe) as string[] : [];
}