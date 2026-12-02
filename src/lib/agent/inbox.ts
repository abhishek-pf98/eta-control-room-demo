import "server-only";
import { getAttachment, sendReply, type OutgoingFile, type ParsedMessage } from "../gmail";

/** What the agent needs from a mailbox. Real Gmail in production; a simulator for the test inbox. */
export interface Inbox {
  readonly simulated: boolean;
  attachment(m: ParsedMessage, attachmentId: string): Promise<Buffer>;
  reply(m: ParsedMessage, body: string, files?: OutgoingFile[]): Promise<void>;
}

export function gmailInbox(token: string): Inbox {
  return {
    simulated: false,
    attachment: (m, id) => getAttachment(token, m.id, id),
    reply: async (m, body, files = []) => {
      await sendReply(token, m, body, files);
    },
  };
}

export interface SimulatedReply {
  to: string;
  subject: string;
  body: string;
  files: OutgoingFile[];
}

/** Test inbox: attachments come from memory; replies are captured instead of sent. */
export function simulatedInbox(files: Record<string, Buffer>): Inbox & { sent: SimulatedReply[] } {
  const sent: SimulatedReply[] = [];
  return {
    simulated: true,
    sent,
    attachment: async (_m, id) => {
      const f = files[id];
      if (!f) throw new Error("missing test attachment");
      return f;
    },
    reply: async (m, body, out = []) => {
      sent.push({ to: m.fromAddress, subject: /^re:/i.test(m.subject) ? m.subject : `Re: ${m.subject}`, body, files: out });
    },
  };
}
