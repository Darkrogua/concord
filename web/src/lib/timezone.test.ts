import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromZonedInput, toZonedInput, isValidTimezone, PUBLICATION_ORDER_ERROR } from "./timezone";

const db = vi.hoisted(() => ({
  agreement: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  section: { create: vi.fn() },
}));

vi.mock("./prisma", () => ({ prisma: db }));
vi.mock("./auth", () => ({ activeSignature: vi.fn(async () => ({ id: "signature" })) }));
vi.mock("./activity", () => ({ logActivity: vi.fn() }));
vi.mock("./notify", () => ({ notifyAgreementPublished: vi.fn(), notifySectionReset: vi.fn() }));

import { createAgreement, updateAgreement } from "./agreements";
import { buildDeadlineReminderEmail } from "./email/builders";

const deadline = "2027-01-11T22:01:00.000Z";
const later = "2027-01-11T22:02:00.000Z";

beforeEach(() => {
  vi.resetAllMocks();
  db.agreement.create.mockImplementation(async ({ data }) => ({ id: "a", ...data }));
  db.section.create.mockResolvedValue({});
  db.agreement.update.mockResolvedValue({});
  db.agreement.findUnique.mockResolvedValue({
    id: "a", authorId: "u", status: "draft",
    deadline: new Date(deadline), publishDate: new Date(deadline),
    sections: [], author: { id: "u" }, signature: { photo: null }, favorites: [],
  });
});

describe("часовой пояс и отложенная публикация", () => {
  it("сохраняет время Саратова в UTC и отображает обратно", () => {
    const iso = fromZonedInput("2027-01-12T02:01", "Europe/Saratov");
    expect(iso).toBe(deadline);
    expect(toZonedInput(iso, "Europe/Saratov")).toBe("2027-01-12T02:01");
    expect(toZonedInput(iso, "Europe/Moscow")).toBe("2027-01-12T01:01");
    expect(isValidTimezone("Europe/Saratov")).toBe(true);
    expect(isValidTimezone("Invalid/Zone")).toBe(false);
  });

  it("отклоняет создание, если публикация позже дедлайна", async () => {
    await expect(createAgreement("u", { title: "Test", deadline, publishDate: later }))
      .rejects.toMatchObject({ message: PUBLICATION_ORDER_ERROR, status: 400 });
    expect(db.agreement.create).not.toHaveBeenCalled();
  });

  it("разрешает публикацию одновременно с дедлайном", async () => {
    await createAgreement("u", { title: "Test", deadline, publishDate: deadline });
    expect(db.agreement.create).toHaveBeenCalledOnce();
  });

  it("отклоняет некорректное обновление каждой из дат", async () => {
    await expect(updateAgreement("a", "u", { publishDate: later }))
      .rejects.toMatchObject({ message: PUBLICATION_ORDER_ERROR, status: 400 });
    await expect(updateAgreement("a", "u", { deadline: "2027-01-11T22:00:00.000Z" }))
      .rejects.toMatchObject({ message: PUBLICATION_ORDER_ERROR, status: 400 });
    expect(db.agreement.update).not.toHaveBeenCalled();
    await updateAgreement("a", "u", { publishDate: null });
    expect(db.agreement.update).toHaveBeenCalledOnce();
  });

  it("формирует дату письма в часовом поясе получателя", () => {
    const input = { recipientName: "User", agreementTitle: "Test", deadline: new Date(deadline), agreementUrl: "https://example.com" };
    expect(buildDeadlineReminderEmail(input).text).toContain("02:01");
    expect(buildDeadlineReminderEmail({ ...input, timezone: "Europe/Moscow" }).text).toContain("01:01");
  });
});
