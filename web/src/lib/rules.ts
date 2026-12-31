export type VoteValue = "yes" | "no";

export function sectionApproved(yesCount: number, participantCount: number) {
  return participantCount > 0 && yesCount === participantCount;
}

export function sectionRejected(voteCount: number, yesCount: number, participantCount: number) {
  return participantCount > 0 && voteCount >= participantCount && yesCount < participantCount;
}

export function agreementApproved(sectionFlags: Array<boolean | null>) {
  return sectionFlags.length > 0 && sectionFlags.every((flag) => flag === true);
}

export function validateVote(input: {
  status: string;
  deadline: Date;
  isParticipant: boolean;
  alreadyVoted: boolean;
  vote: VoteValue;
  comment?: string | null;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  if (input.status !== "awaiting") return "Голосование недоступно";
  if (input.deadline.getTime() <= now.getTime()) return "Дедлайн истёк";
  if (!input.isParticipant) return "Вы не участник этого раздела";
  if (input.alreadyVoted) return "Голос уже зафиксирован";
  if (input.vote === "no" && !input.comment?.trim()) return "Укажите причину отказа";
  if (input.comment && input.comment.length > 500) return "Комментарий не длиннее 500 символов";
  return null;
}

export const STATUS_LABELS: Record<string, string> = {
  draft: "Черновик",
  awaiting: "Ждет согласования",
  completed: "Завершено",
  expired: "Просрочено",
  archived: "Архив",
  deleted: "Корзина",
};
