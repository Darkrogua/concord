import { isPublicMailboxAllowed } from "@/lib/mail";
import MailboxClient from "./MailboxClient";

export const dynamic = "force-dynamic";

export default function MailboxPage() {
  if (!isPublicMailboxAllowed()) {
    return (
      <div className="page stack">
        <h1>Почтовый ящик недоступен</h1>
        <p className="muted">
          В этом окружении письма отправляются через SMTP. Проверяйте почтовый ящик получателя.
        </p>
      </div>
    );
  }

  return <MailboxClient />;
}