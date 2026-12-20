import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { createAgreement, listAgreements } from "@/lib/agreements";
import { AppError } from "@/lib/errors";

export async function GET(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const data = await listAgreements(user.id, new URL(request.url).searchParams);
    return Response.json({ data });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    if (!body.title || !body.deadline) throw new AppError("Укажите название и дедлайн");
    const data = await createAgreement(user.id, body);
    return Response.json({ data }, { status: 201 });
  });
}
