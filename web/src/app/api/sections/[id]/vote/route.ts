import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { submitVote } from "@/lib/agreements";
import { AppError } from "@/lib/errors";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    if (body.vote !== "yes" && body.vote !== "no") throw new AppError("Выберите Да или Нет");
    return Response.json({ data: await submitVote(id, user.id, body.vote, body.comment) });
  });
}
