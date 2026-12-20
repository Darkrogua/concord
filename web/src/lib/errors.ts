export class AppError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function jsonError(error: unknown) {
  if (error instanceof AppError) {
    return Response.json({ message: error.message }, { status: error.status });
  }
  console.error(error);
  return Response.json({ message: "Внутренняя ошибка сервера" }, { status: 500 });
}
