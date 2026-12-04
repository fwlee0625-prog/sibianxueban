export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) { super(message); this.name = "ApiError"; }
}
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload as { error?: { message?: string; code?: string } } | null;
    throw new ApiError(error?.error?.message ?? "请求失败，请稍后重试", error?.error?.code ?? "REQUEST_FAILED", response.status);
  }
  return payload as T;
}
