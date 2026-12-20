import { describe, expect, it } from "vitest";
import { agreementApproved, sectionApproved, validateVote } from "./rules";

describe("правила согласования", () => {
  it("раздел согласован только при единогласном Да", () => {
    expect(sectionApproved(2, 2)).toBe(true);
    expect(sectionApproved(1, 2)).toBe(false);
  });

  it("согласование завершено только если все разделы согласованы", () => {
    expect(agreementApproved([true, true])).toBe(true);
    expect(agreementApproved([true, false])).toBe(false);
  });

  it("отказ требует комментарий и голос нельзя менять", () => {
    expect(
      validateVote({
        status: "awaiting",
        deadline: new Date(Date.now() + 10000),
        isParticipant: true,
        alreadyVoted: false,
        vote: "no",
        comment: "",
      }),
    ).toBe("Укажите причину отказа");

    expect(
      validateVote({
        status: "awaiting",
        deadline: new Date(Date.now() + 10000),
        isParticipant: true,
        alreadyVoted: true,
        vote: "yes",
      }),
    ).toBe("Голос уже зафиксирован");
  });
});
